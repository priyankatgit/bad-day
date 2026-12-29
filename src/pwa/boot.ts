import { band } from '../audio/band';
import { ear } from '../audio/ear';
import { BAD_DAY, movedTo } from '../brand';
import { premiere } from '../tour/premiere';
import { loadSettings } from '../ui/settings';
import { askFresh, isNewer, toFetch } from './fresh';
import { createLoader } from './loader';
import { phone } from './phone';
import { activeRelease, dropOldVersions, install, looksLike, type Release, type World } from './store';

/** Runs before the game. The first time it brings every file here; after that it starts from here and only asks whether something newer exists. */
const w: World = { base: new URL('./', location.href).href, caches: globalThis.caches, get: (u, o) => fetch(u, o), wait: ms => new Promise(r => setTimeout(r, ms)) };
/** Space is the front page. The monster game has an address of its own. */
const tour = location.hash !== BAD_DAY, loader = createLoader(document.getElementById('load')!, tour), version = document.querySelector<HTMLMetaElement>('meta[name=version]')?.content ?? 'dev', touch = matchMedia('(pointer: coarse)').matches;
if (tour && loadSettings().volume > 0) ear.wait(); const AGAIN = 10 * 60e3, /** So long the start may wait to hear whether something newer exists. */ PATIENCE = 1100; let using: Release | null = null, checking = false, checkedAt = 0;

/** The page has been drawn at least once, or nobody is looking. */
const painted = () => Promise.race([new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))), w.wait(300)]);
async function play(first = false, news: Promise<Release | null> | null = null): Promise<void> {
  loader.building(first); if (tour) band.call(); const began = performance.now(), since = () => performance.now() - began; await painted();
  // Before anything long begins: is there something newer? Whoever takes it does not wait for a rocket that is thrown away.
  if (news) { const r = await Promise.race([news, w.wait(PATIENCE).then(() => null)]); if (isNewer(r, using)) { checking = true; if (!await offer(r, since)) return; checking = false; } void check(news); }
  /* A film fills the time in which the rocket is fuelled. */ const film = tour && !document.hidden ? premiere.begin(Math.max(1.6, 3.3 - since() / 1000)) : null; if (film) await Promise.race([premiere.made, w.wait(3000)]);
  try { await (tour ? import('../tour/main') : import('../main')); await painted(); /* The sunrise is seen to its end. The rocket is made ready behind it, so nobody waits for it. */ if (!(await film) && tour && !document.hidden) await w.wait(Math.max(0, began + 3600 - performance.now())); loader.done(); }
  catch (e) { console.error(e); loader.trouble('Something is missing', 'The game could not start.', [['Try again', () => location.reload()]]); }
}
const newest = async (): Promise<Release | null> => { try { const r = await fetch(new URL('version.json', w.base), { cache: 'no-store', signal: AbortSignal.timeout(10_000) }); return r.ok ? looksLike(await r.json()) : null; } catch { return null; } };
/** The files on this device are used from now on, also in this visit. */
const controlled = () => navigator.serviceWorker.controller ? Promise.resolve() : Promise.race([new Promise<void>(r => navigator.serviceWorker.addEventListener('controllerchange', () => r(), { once: true })), w.wait(4000)]);

/** Once the Sun is up: take the new version now, or carry on? True to carry on. It then comes in quietly, for the next start. */
async function offer(r: Release, since: () => number): Promise<boolean> {
  const need = toFetch(r, using); phone.set({ next: r.version, news: r.news ?? '', ask: false }); await w.wait(Math.max(0, 2400 - since())); if (await askFresh(document.body, { version: r.version, news: r.news, bytes: need }) === 'close') return true;
  for (;;) {
    loader.renew(); try { await install(r, using, w, (got, all) => (need ? loader.progress(Math.max(0, got - all + need), need) : loader.progress(got, all))); await loader.full(); location.reload(); return false; }
    catch (e) { console.warn(e); if (!await new Promise<boolean>(ok => loader.trouble('The signal dropped', 'What has arrived is kept.', [['Try again', () => ok(true)], ['Carry on without it', () => ok(false)]]))) { loader.building(false); return true; } }
  }
}

/** Brings a newer version in quietly while the game runs. It is used from the next start. */
async function check(known: Promise<Release | null> | null = null): Promise<void> {
  if (checking || !using) return; checking = true; checkedAt = Date.now();
  try { const r = await (known ?? newest()); if (r) await dropOldVersions([using.version, r.version, version], w); if (r && r.version !== using.version) { await install(r, using, w, () => {}); using = r; phone.set({ update: true, news: r.news ?? '', /* Whoever has said no to it at the start is left in peace. */ ask: phone.state.next !== r.version, next: r.version }); } } catch (e) { console.warn('The new version will be tried again later.', e); } finally { checking = false; }
}

/** Asks again when the internet is back, and when somebody comes back to the page after a while. */
const watch = () => { addEventListener('online', () => void check()); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - checkedAt > AGAIN) void check(); }); };

async function firstTime(): Promise<void> {
  const r = await newest(); if (!r) return play();
  loader.first(); const lost = new Set(['QuotaExceededError', 'SecurityError', 'InvalidStateError', 'NotAllowedError']);
  for (;;) {
    try { await install(r, null, w, loader.progress); break; }
    catch (e) {
      console.warn(e); if (lost.has((e as Error).name)) return play();
      const again = await new Promise<boolean>(ok => { const back = () => { loader.calm(); ok(true); }; addEventListener('online', back, { once: true }); const pick = (v: boolean) => () => { removeEventListener('online', back); ok(v); }; loader.trouble('The signal dropped', 'What has arrived is kept. It carries on from here.', [['Try again', pick(true)], ['Play now, download later', pick(false)]]); });
      if (!again) return play();
    }
  }
  await loader.full(); await controlled(); using = r; if (touch) void navigator.storage?.persist?.();
  // A page left over from an older version would ask for files that no longer exist.
  if (r.version !== version && navigator.serviceWorker.controller) { location.reload(); return; }
  phone.set({ offline: true }); checkedAt = Date.now(); watch(); await play(true);
}

/** An old address sends you on, but only when the new one answers. Without internet, and as an app on the home screen, it plays from here. */
async function moved(): Promise<boolean> {
  const to = movedTo(location); if (!to || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone) return false;
  try { const r = await fetch(new URL('version.json', to), { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(4000) }); if (!r.ok && r.type !== 'opaque') return false; } catch { return false; }
  location.replace(to); return true;
}

async function start(): Promise<void> {
  if (await moved()) return;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true;
  phone.set({ version: version.split('-')[0], apple, installed });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); phone.offer(() => { phone.offer(null); void (e as Event & { prompt(): Promise<void> }).prompt(); }); }); addEventListener('appinstalled', () => { phone.offer(null); phone.set({ installed: true }); });
  if (import.meta.env.DEV || !('serviceWorker' in navigator) || !globalThis.caches || !globalThis.crypto?.subtle) return play();
  const helper = navigator.serviceWorker.register('sw.js').then(() => true, e => { console.warn('No offline play here.', e); return false; });
  try { using = await activeRelease(w); } catch { return play(); }
  // Without its helper the browser could not use what was downloaded, so it plays straight from the internet.
  if (!using) return await helper ? firstTime() : play();
  const news = navigator.onLine === false ? null : newest(); phone.set({ offline: true });  void play(false, news); watch();
}
void start();
