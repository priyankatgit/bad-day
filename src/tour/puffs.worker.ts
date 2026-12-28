import { puffs } from './puffs';
self.onmessage = (e: MessageEvent<number>) => { const d = puffs(e.data); (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage(d, [d.buffer]); };
