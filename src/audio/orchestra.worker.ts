import { ORDER, take, ZONES } from './orchestra';
/** Builds the orchestra off the main thread, while the menu is on screen. */
const post = self.postMessage.bind(self) as (m: unknown, t?: Transferable[]) => void;
for (const v of ORDER[self.name === 'space' ? 'space' : 'city']) for (const n of ZONES[v]) { const t = take(v, n); post({ voice: v, pitch: n, ...t }, [t.left.buffer, t.right.buffer]); }
self.close();
