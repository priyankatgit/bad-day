import { alienBody, alienFar, alienHead, alienShell, heroCloth, heroCoat, heroGear, heroHood, heroMask, sculpt, type Skin } from './sculpt';
/** Everything sculpted for the film. */
export interface Clay { body: Skin; head: Skin; chief: Skin; shell: Skin; far: Skin; cloth: Skin; hood: Skin; coat: Skin; gear: Skin; mask: Skin }
const clay: Clay = {
  body: sculpt(alienBody, [-0.72, -0.03, -0.72], [0.72, 1.98, 1.14], 0.0225), head: sculpt(alienHead(false), [-0.2, -0.26, -0.36], [0.2, 0.36, 0.6], 0.0098), shell: sculpt(alienShell, [-0.72, 0.9, -0.34], [0.72, 2.08, 0.24], 0.0145), chief: sculpt(alienHead(true), [-0.27, -0.26, -0.36], [0.27, 0.4, 0.6], 0.0066), far: sculpt(alienFar(), [-0.72, -0.03, -0.86], [0.72, 2.12, 1.14], 0.031),
  cloth: sculpt(heroCloth, [-0.46, -0.04, -0.52], [0.46, 1.58, 0.2], 0.0115), hood: sculpt(heroHood, [-0.29, 1.4, -0.2], [0.29, 1.92, 0.3], 0.0085), coat: sculpt(heroCoat, [-0.56, 0.12, -0.5], [0.56, 1.14, 0.5], 0.0105), gear: sculpt(heroGear, [-0.42, -0.04, -0.54], [0.42, 1.6, 0.2], 0.0085), mask: sculpt(heroMask, [-0.12, 1.52, -0.18], [0.12, 1.8, 0.1], 0.0045),
};
(self.postMessage as (m: unknown, t: Transferable[]) => void)(clay, Object.values(clay).flatMap((s: Skin) => [s.position.buffer as ArrayBuffer, s.normal.buffer as ArrayBuffer, s.index.buffer as ArrayBuffer]));
