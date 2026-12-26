import { carve, egg, melt, rod, sculpt, type P, type Shape, type Skin } from '../cinema/sculpt';
import { EYES, eyeAt } from '../sim/boss';

/** The giant in clay, in metres. The head looks along +z and is as big as the rules say. */
const SOCKETS = EYES.map((e, i) => ({ at: eyeAt(i), r: e.r })).filter(s => s.at.x > 0);
const lump = (x: number, y: number, z: number) => Math.sin(x * 0.61 + Math.sin(y * 0.43) * 1.7) * Math.sin(y * 0.67 + Math.sin(z * 0.37) * 1.9) * Math.sin(z * 0.53 + Math.sin(x * 0.47) * 1.5);
const clamp = (x: number) => Math.max(0, Math.min(1, x));

const skull: [Shape, number][] = [
  [egg([0, 0.6, -3.5], [18, 12.6, 19.5]), 4], [egg([0, 9, -14], [12, 9, 15]), 6],
  // A heavy brow that steps down from the middle to the temples.
  [rod([0, 11.4, 15], [6.5, 10.6, 14.6], 2.1, 2.5), 2], [rod([6.5, 10.6, 14.6], [14.6, 7, 13.2], 2.5, 1.9), 2.2], [rod([14.6, 7, 13.2], [19, 1.5, 4], 1.9, 1.3), 2.4], [rod([0.6, 3.2, 19.4], [1.4, 9, 17], 1.3, 1.7), 2.2],
  // Cheekbones that hang over the jaw, and the upper lip.
  [rod([17.4, -1.6, 6], [10.4, -4.4, 16.4], 2.3, 1.9), 2.4], [rod([10.4, -4.4, 16.4], [7.4, -9.4, 16.6], 1.8, 1.1), 1.6], [rod([8, -5.2, 18.4], [0, -4.8, 21.4], 1.7, 1.9), 1.8], [rod([1.6, -1.4, 21.2], [0.5, -5, 21.8], 1, 1.2), 1.4],
];
export const giantHead: Shape = (x, y, z) => {
  const s = Math.abs(x); let d = 90; for (const [f, k] of skull) d = melt(d, f(s, y, z), k); if (d > 6) return d;
  // Every eye sits in a thick ring of flesh.
  for (const { at, r } of SOCKETS) { const q = Math.hypot(s - at.x, y - at.y, z - at.z); if (q > r + 5) continue; d = melt(d, Math.hypot(s - at.x, y - at.y, z - at.z + r * 0.62) - r * 1.36, 1.5); d = carve(d, q - r * 1.05, 0.5); }
  // The maw, and slits to smell with.
  d = carve(d, egg([0, -11, 17], [7.2, 5.6, 11])(s, y, z), 1.4); d = carve(d, rod([1.3, -1.2, 22.6], [2.5, 0.8, 21], 0.42, 0.3)(s, y, z), 0.5);
  const back = clamp((8 - z) / 14), low = clamp(1 - Math.abs(y + 3) / 7) * clamp((z - 6) / 8); return d + 0.42 * lump(x * 1.5, y * 1.5, z * 1.5) + 0.2 * lump(x * 4.1, y * 4.1, z * 4.1) + back * 0.7 * Math.sin(z * 0.9 + s * 0.25) + low * 0.22 * Math.sin(y * 3.3 + s * 1.2);
};
/** Hinged at the ears: moves on its own. */
export const HINGE: P = [0, -5, 0];
const jawParts: [Shape, number][] = [
  [rod([15, -5, 1], [12.6, -13.4, 8], 2.9, 2.6), 2], [rod([12.6, -13.4, 8], [6.6, -17.6, 18], 2.5, 2.1), 2], [rod([6.6, -17.6, 18], [0, -18.6, 21.6], 2.1, 2.2), 1.8], [rod([0, -18.2, 20], [0, -16, 6], 1.9, 3.4), 3], [rod([7, -16.4, 12], [0, -16.8, 10], 2.2, 2.4), 3], [rod([2.4, -19.6, 21], [3.4, -23.4, 24], 1.3, 0.2), 1.4], [rod([12, -14.4, 8], [16.4, -18.6, 6], 1.7, 0.2), 1.6],
];
export const giantJaw: Shape = (x, y, z) => { const s = Math.abs(x); let d = 90; for (const [f, k] of jawParts) d = melt(d, f(s, y, z), k); return d > 3 ? d : d + 0.34 * lump(x * 1.7, y * 1.7, z * 1.7) + 0.16 * lump(x * 4.3, y * 4.3, z * 4.3); };

/** Its body, middle at the root, 105 m up: a hunched back, ribs, a belly that sags. */
const trunk: [Shape, number][] = [
  [egg([0, 6, -6], [58, 34, 36]), 14], [egg([0, 24, -14], [36, 26, 26]), 16], [egg([0, -14, -4], [38, 24, 26]), 14], [rod([0, 8, 14], [0, 10, 34], 21, 13), 14],
  [rod([34, 14, 6], [62, 4, 8], 19, 14), 12], [rod([26, -8, 2], [44, -20, 4], 17, 14), 10], [rod([20, 26, 2], [42, 20, 18], 13, 8), 9],
  ...[0, 1, 2, 3].map((i): [Shape, number] => [rod([4, 30 - i * 3, -12 - i * 9], [5 + i * 1.5, 60 - i * 7, -22 - i * 12], 6, 0.6), 7]), ...[0, 1, 2].map((i): [Shape, number] => [rod([26 + i * 9, 30 - i * 6, -14], [36 + i * 13, 50 - i * 9, -24], 5, 0.5), 6]),
];
export const giantBody: Shape = (x, y, z) => { const s = Math.abs(x); let d = 200; for (const [f, k] of trunk) d = melt(d, f(s, y, z), k); if (d > 16) return d; const rib = clamp((s - 6) / 10) * clamp(1 - Math.abs(y + 6) / 26) * clamp((z + 4) / 14); return d + 2.2 * lump(x * 0.34, y * 0.34, z * 0.34) + 1 * lump(x * 0.9, y * 0.9, z * 0.9) + rib * 1.9 * Math.sin(y * 0.62 + s * 0.12); };

export interface GiantClay { head: Skin; jaw: Skin; body: Skin }
export const sculptGiant = (): GiantClay => ({ head: sculpt(giantHead, [-22, -15, -31], [22, 20, 26], 0.56), jaw: sculpt(giantJaw, [-19, -25, -4], [19, 0, 27], 0.52), body: sculpt(giantBody, [-82, -48, -78], [82, 66, 52], 2.6) });
