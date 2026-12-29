/** Every file of one version of the game, as the build wrote it down. */
export interface Release { version: string; /** In a few words: what is new. */ news?: string; files: { url: string; size: number; hash: string }[] }
export interface World { base: string; caches: CacheStorage; get: typeof fetch; wait(ms: number): Promise<void> }

export const PREFIX = 'bad-day-files-';
/** Holds one note: which version is whole and in use. */
export const NOTE = 'bad-day-active';
const AT_ONCE = 4, TRIES = 3;

export const fileKey = (base: string, url: string): string => new URL(url, base).href;
export const fingerprint = async (b: ArrayBuffer): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 8).map(n => n.toString(16).padStart(2, '0')).join('');

/** Reads a list from the server. Anything odd, such as a login page or a path that leaves the game's folder, is refused. */
export function looksLike(v: unknown): Release | null {
  const r = v as Partial<Release> | null; if (!r || typeof r !== 'object' || typeof r.version !== 'string' || !r.version || !Array.isArray(r.files) || !r.files.length) return null;
  const files = r.files.map(f => ({ url: f?.url, size: f?.size, hash: f?.hash }));
  return files.every(f => typeof f.url === 'string' && typeof f.hash === 'string' && Number.isFinite(f.size) && /^(\.\/|[\w-][\w./-]*)$/.test(f.url) && !f.url.includes('..')) ? { version: r.version, files, ...(typeof r.news === 'string' && r.news.trim() ? { news: r.news.replace(/\s+/g, ' ').trim().slice(0, 90) } : {}) } : null;
}

const noteKey = (w: World) => fileKey(w.base, 'active-version');
export async function activeRelease(w: World): Promise<Release | null> { const r = await (await w.caches.open(NOTE)).match(noteKey(w)); try { return r ? looksLike(await r.json()) : null; } catch { return null; } }

export async function missingFiles(r: Release, w: World): Promise<Release['files']> {
  const box = await w.caches.open(PREFIX + r.version), there = await Promise.all(r.files.map(f => box.match(fileKey(w.base, f.url)))); return r.files.filter((_, i) => !there[i]);
}

/** Brings in whatever is missing of a version, then switches to it in one step. What arrived stays, so a second call carries on. */
export async function install(r: Release, before: Release | null, w: World, progress: (got: number, all: number) => void): Promise<void> {
  const box = await w.caches.open(PREFIX + r.version), old = before && before.version !== r.version ? await w.caches.open(PREFIX + before.version) : null, all = r.files.reduce((n, f) => n + f.size, 0), missing = await missingFiles(r, w);
  const got = new Map(r.files.map(f => [f.url, missing.includes(f) ? 0 : f.size])); let shown = 0;
  // Never backwards: a file that has to be asked for again must not pull the bar down.
  const count = (f: Release['files'][number], n: number) => { got.set(f.url, Math.min(f.size, n)); let sum = 0; for (const v of got.values()) sum += v; if (sum > shown) progress(shown = sum, all); };
  const one = async (f: Release['files'][number]) => {
    const key = fileKey(w.base, f.url), same = old && before!.files.some(o => o.url === f.url && o.hash === f.hash) ? await old.match(key) : undefined;
    if (same) { await box.put(key, same); count(f, f.size); return; }
    for (let t = 1; ; t++) {
      try {
        const answer = await w.get(`${key}?fresh=${f.hash}${t > 1 ? `-${t}` : ''}`); if (!answer.ok) throw new Error(`${f.url}: ${answer.status}`);
        const parts: Uint8Array<ArrayBuffer>[] = []; let n = 0; if (answer.body) { const pipe = answer.body.getReader(); for (;;) { const { done, value } = await pipe.read(); if (done) break; parts.push(value as Uint8Array<ArrayBuffer>); n += value.length; count(f, n); } } else parts.push(new Uint8Array(await answer.arrayBuffer()));
        const body = await new Blob(parts).arrayBuffer(), whole = await fingerprint(body) === f.hash || (f.url === './' && new TextDecoder().decode(body).includes(`content="${r.version}"`)); if (!whole) throw new Error(`${f.url}: damaged on the way`);
        await box.put(key, new Response(body, { headers: { 'content-type': answer.headers.get('content-type') ?? 'application/octet-stream' } })); count(f, f.size); return;
      } catch (e) { if (t >= TRIES || (e as Error).name === 'QuotaExceededError') throw e; await w.wait(400 * 3 ** t); }
    }
  };
  if (shown === 0) { let have = 0; for (const v of got.values()) have += v; if (have) progress(shown = have, all); }
  let next = 0, failed: unknown = null; await Promise.all(Array.from({ length: Math.min(AT_ONCE, missing.length) }, async () => { while (next < missing.length && !failed) { const f = missing[next++]; try { await one(f); } catch (e) { failed ??= e; } } })); if (failed) throw failed;
  await (await w.caches.open(NOTE)).put(noteKey(w), new Response(JSON.stringify(r), { headers: { 'content-type': 'application/json' } })); progress(all, all);
}

export async function dropOldVersions(keep: string[], w: World): Promise<void> { for (const k of await w.caches.keys()) if (k.startsWith(PREFIX) && !keep.includes(k.slice(PREFIX.length))) await w.caches.delete(k); }
