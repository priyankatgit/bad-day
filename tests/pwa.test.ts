import { createHash } from 'node:crypto';
import { beforeEach, expect, test } from 'vitest';
import { activeRelease, dropOldVersions, fileKey, fingerprint, install, looksLike, missingFiles, PREFIX, type Release } from '../src/pwa/store';

const BASE = 'https://game.test/play/';
const hash = (s: string | Uint8Array) => createHash('sha256').update(s).digest('hex').slice(0, 16);
/** A browser's storage and a small server, in memory. */
class Box { m = new Map<string, Response>(); async match(k: string) { return this.m.get(k)?.clone(); } async put(k: string, r: Response) { this.m.set(k, r); } }
class Boxes { all = new Map<string, Box>(); async open(n: string) { if (!this.all.has(n)) this.all.set(n, new Box()); return this.all.get(n)!; } async has(n: string) { return this.all.has(n); } async delete(n: string) { return this.all.delete(n); } async keys() { return [...this.all.keys()]; } }
let boxes: Boxes, server: Map<string, string>, asked: string[], broken: Set<string>;
const release = (version: string, files: Record<string, string>): Release => ({ version, files: Object.entries(files).map(([url, body]) => ({ url, size: body.length, hash: hash(body) })) });
const publish = (r: Record<string, string>) => { server = new Map(Object.entries(r)); };
const get = async (u: string) => { const url = new URL(u), name = url.pathname.replace('/play/', '') || './'; asked.push(name); if (broken.has(name)) throw new TypeError('offline'); const b = server.get(name); return b === undefined ? new Response('no', { status: 404 }) : new Response(b, { headers: { 'content-type': 'text/x-test' } }); };
const world = () => ({ base: BASE, caches: boxes as unknown as CacheStorage, get: get as unknown as typeof fetch, wait: async () => {} });
const read = async (r: Release, url: string) => (await (await boxes.open(PREFIX + r.version)).match(fileKey(BASE, url)))?.text();
beforeEach(() => { boxes = new Boxes(); asked = []; broken = new Set(); });

const V1 = { './': '<html v1>', 'a.js': 'aaaa', 'gun.wav': 'bang' }, V2 = { './': '<html v2>', 'b.js': 'bbbbbb', 'gun.wav': 'bang' };

test('a first download stores every file and counts real bytes up to the full size', async () => {
  publish(V1); const r = release('1', V1), seen: number[] = [];
  await install(r, null, world(), (got, all) => seen.push(got / all));
  expect(await read(r, 'a.js')).toBe('aaaa'); expect(await read(r, './')).toBe('<html v1>');
  expect(await activeRelease(world())).toEqual(r); expect(seen.at(-1)).toBe(1); expect([...seen].sort((a, b) => a - b)).toEqual(seen);
});

test('an update fetches only what changed and keeps the old version until the new one is whole', async () => {
  publish(V1); const one = release('1', V1), two = release('2', V2); await install(one, null, world(), () => {});
  publish(V2); asked = []; broken.add('b.js');
  await expect(install(two, one, world(), () => {})).rejects.toThrow(); expect(await activeRelease(world())).toEqual(one);
  broken.clear(); await install(two, one, world(), () => {});
  expect(asked).not.toContain('gun.wav'); expect(await activeRelease(world())).toEqual(two); expect(await read(two, 'gun.wav')).toBe('bang');
});

test('a dropped download carries on where it stopped', async () => {
  publish(V1); const r = release('1', V1); broken.add('gun.wav');
  await expect(install(r, null, world(), () => {})).rejects.toThrow();
  broken.clear(); asked = []; expect(await missingFiles(r, world())).toHaveLength(1);
  const seen: number[] = []; await install(r, null, world(), (got, all) => seen.push(got / all));
  expect(asked).toEqual(['gun.wav']); expect(seen[0]).toBeGreaterThan(0.5); expect(await activeRelease(world())).toEqual(r);
});

test('a file that arrives damaged is asked for again, and never stored damaged', async () => {
  publish(V1); const r = release('1', V1); server.set('a.js', 'aaXa');
  await expect(install(r, null, world(), () => {})).rejects.toThrow(/a\.js/);
  expect(asked.filter(a => a === 'a.js').length).toBeGreaterThan(1); expect(await read(r, 'a.js')).toBeUndefined(); expect(await activeRelease(world())).toBeNull();
});

test('a page the host has added a line to is still accepted when it is the right version', async () => {
  const r = release('9.9.9-abc', { './': '<meta name="version" content="9.9.9-abc">' }); publish({ './': '<meta name="version" content="9.9.9-abc"><script>host</script>' });
  await install(r, null, world(), () => {}); expect(await activeRelease(world())).toEqual(r);
  const next = release('9.9.9-def', { './': '<meta name="version" content="9.9.9-def">' }); await expect(install(next, r, world(), () => {})).rejects.toThrow();
});

test('old versions go, the one in use and unrelated storage stay', async () => {
  publish(V1); const one = release('1', V1), two = release('2', V2); await install(one, null, world(), () => {}); publish(V2); await install(two, one, world(), () => {}); await boxes.open('somebody-else');
  await dropOldVersions(['2'], world()); const left = await boxes.keys(); expect(left).toContain(PREFIX + '2'); expect(left).toContain('somebody-else'); expect(left).not.toContain(PREFIX + '1'); expect(await activeRelease(world())).toEqual(two);
});

test('a list that is not a list of files is refused', () => {
  expect(looksLike(null)).toBeNull(); expect(looksLike('<html>')).toBeNull(); expect(looksLike({ version: '1', files: [] })).toBeNull(); expect(looksLike({ version: '1', files: [{ url: 'https://evil.test/x.js', size: 1, hash: 'a' }] })).toBeNull(); expect(looksLike({ version: '1', files: [{ url: '../up.js', size: 1, hash: 'a' }] })).toBeNull();
  expect(looksLike(release('1', V1))).toEqual(release('1', V1));
});

test('fingerprints match the ones the build writes', async () => { expect(await fingerprint(new TextEncoder().encode('bang').buffer as ArrayBuffer)).toBe(hash('bang')); });
