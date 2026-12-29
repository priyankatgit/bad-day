import { furnish } from './quarters';
self.onmessage = (e: MessageEvent<boolean>) => { const g = furnish(e.data); for (;;) { const x = g.next(); if (x.done) { const w = x.value; (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage(w, Object.values(w).map(a => a.buffer)); return; } } };
