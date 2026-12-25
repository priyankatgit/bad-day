import { clockTick, take, ZONES, type Voice } from './orchestra';
/** Builds the orchestra off the main thread, while the menu is on screen. */
const post = self.postMessage.bind(self) as (m: unknown, t?: Transferable[]) => void;
for (let k = 0; k < 4; k++) { const data = clockTick(k); post({ tick: k, data }, [data.buffer]); }
for (const v of ['piano', 'strings', 'flute', 'choir', 'pedal', 'full'] as Voice[]) for (const n of ZONES[v]) { const t = take(v, n); post({ voice: v, pitch: n, ...t }, [t.left.buffer, t.right.buffer]); }
self.close();
