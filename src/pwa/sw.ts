import { activeRelease, fileKey, PREFIX, type World } from './store';

/** Stands between the game and the internet: whatever is on this phone is answered from this phone. */
interface Work extends Event { waitUntil(p: Promise<unknown>): void } interface Ask extends Work { request: Request; respondWith(r: Promise<Response>): void }
const me = self as unknown as { skipWaiting(): Promise<void>; clients: { claim(): Promise<void> }; registration: { scope: string }; addEventListener(type: string, f: (e: never) => void): void };

me.addEventListener('install', (e: Work) => e.waitUntil(me.skipWaiting()));
me.addEventListener('activate', (e: Work) => e.waitUntil(me.clients.claim()));
me.addEventListener('fetch', (e: Ask) => {
  const r = e.request, url = new URL(r.url), home = me.registration.scope;
  // The check for a new version, and the files of a new version, always come from the server.
  if (r.method !== 'GET' || !url.href.startsWith(home) || url.searchParams.has('fresh') || url.pathname.endsWith('/version.json')) return;
  const key = r.mode === 'navigate' ? home : fileKey(home, url.pathname), w = { base: home, caches } as World;
  e.respondWith((async () => { const now = await activeRelease(w), hit = (now && await (await caches.open(PREFIX + now.version)).match(key)) ?? await caches.match(key); return hit ?? fetch(r); })().catch(() => fetch(r)));
});
