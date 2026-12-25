import { alienBody, alienHead, sculpt } from './sculpt';
const body = sculpt(alienBody, [-0.72, -0.03, -0.72], [0.72, 1.98, 1.14], 0.019), head = sculpt(alienHead(false), [-0.2, -0.24, -0.4], [0.2, 0.32, 0.56], 0.0085), chief = sculpt(alienHead(true), [-0.36, -0.24, -0.4], [0.36, 0.58, 0.56], 0.0085);
(self.postMessage as (m: unknown, t: Transferable[]) => void)({ body, head, chief }, [body, head, chief].flatMap(s => [s.position.buffer as ArrayBuffer, s.normal.buffer as ArrayBuffer, s.index.buffer as ArrayBuffer]));
