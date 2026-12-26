import { sculptGiant } from './giantClay';
const clay = sculptGiant();
(self.postMessage as (m: unknown, t: Transferable[]) => void)(clay, Object.values(clay).flatMap(s => [s.position.buffer as ArrayBuffer, s.normal.buffer as ArrayBuffer, s.index.buffer as ArrayBuffer]));
