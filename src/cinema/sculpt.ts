/** Clay for creatures: describe a body as a distance formula, get one seamless skin. */
export type Shape = (x: number, y: number, z: number) => number;
export interface Skin { position: Float32Array; normal: Float32Array; index: Uint32Array }

export function sculpt(f: Shape, min: number[], max: number[], cell: number): Skin {
  const [nx, ny, nz] = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / cell) + 1), at = (i: number, j: number, k: number) => i + nx * (j + ny * k), d = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) d[at(i, j, k)] = f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
  const id = new Int32Array(d.length).fill(-1), p: number[] = [], n: number[] = [], idx: number[] = [], e = cell * 0.4;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) { if (a & b) continue; const q = a | b, da = d[at(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], db = d[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (da < 0 === db < 0) continue; const t = da / (da - db); sx += (a & 1) + (b === 1 ? t : 0); sy += (a >> 1 & 1) + (b === 2 ? t : 0); sz += (a >> 2) + (b === 4 ? t : 0); c++; }
    if (!c) continue; const x = min[0] + (i + sx / c) * cell, y = min[1] + (j + sy / c) * cell, z = min[2] + (k + sz / c) * cell; id[at(i, j, k)] = p.length / 3; p.push(x, y, z);
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1; n.push(gx / l, gy / l, gz / l);
  }
  const quad = (a: number, b: number, c: number, q: number, flip: boolean) => { if (flip) idx.push(a, c, b, a, q, c); else idx.push(a, b, c, a, c, q); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = d[at(i, j, k)] < 0, g = (a: number, b: number, c: number) => id[at(i - a, j - b, k - c)];
    if (v !== d[at(i + 1, j, k)] < 0) quad(g(0, 1, 1), g(0, 0, 1), g(0, 0, 0), g(0, 1, 0), !v);
    if (v !== d[at(i, j + 1, k)] < 0) quad(g(1, 0, 1), g(1, 0, 0), g(0, 0, 0), g(0, 0, 1), !v);
    if (v !== d[at(i, j, k + 1)] < 0) quad(g(1, 1, 0), g(0, 1, 0), g(0, 0, 0), g(1, 0, 0), !v);
  }
  return { position: new Float32Array(p), normal: new Float32Array(n), index: new Uint32Array(idx) };
}

type P = [number, number, number];
/** A muscle or bone: a rod that gets thinner. */
const rod = (a: P, b: P, ra: number, rb: number): Shape => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l = bx * bx + by * by + bz * bz; return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / l)); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - ra - (rb - ra) * t; }; };
const egg = (c: P, r: P): Shape => (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], q = (z - c[2]) / r[2], k = Math.hypot(a, b, q), g = Math.hypot(a / r[0], b / r[1], q / r[2]); return k * (k - 1) / (g || 1e-6); };
const melt = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };
const carve = (a: number, b: number, k: number) => -melt(-a, b, k);
const wrinkle = (x: number, y: number, z: number) => Math.sin(x * 31 + Math.sin(y * 17) * 1.7) * Math.sin(y * 37 + Math.sin(z * 19) * 1.9) * Math.sin(z * 29 + Math.sin(x * 23) * 1.5);

const bodyParts: [Shape, number][] = [
  [egg([0, 0.98, 0.12], [0.19, 0.16, 0.17]), 0.08], [rod([0, 1.0, 0.16], [0, 1.34, 0.14], 0.1, 0.13), 0.1], [egg([0, 1.5, -0.01], [0.29, 0.28, 0.25]), 0.12], [egg([0.12, 1.53, -0.19], [0.14, 0.11, 0.09]), 0.05], [egg([0.08, 1.73, 0.1], [0.2, 0.14, 0.2]), 0.08],
  [rod([0, 1.7, -0.08], [0, 1.77, -0.36], 0.13, 0.085), 0.09], [rod([0.09, 1.72, 0.0], [0.045, 1.77, -0.3], 0.045, 0.025), 0.03], [egg([0.37, 1.65, -0.01], [0.13, 0.13, 0.14]), 0.07], [rod([0.39, 1.62, 0], [0.53, 1.24, 0.09], 0.085, 0.055), 0.04], [egg([0.44, 1.44, -0.02], [0.075, 0.13, 0.08]), 0.05],
  [rod([0.53, 1.24, 0.09], [0.4, 0.93, -0.32], 0.072, 0.036), 0.04], [rod([0.54, 1.27, 0.12], [0.6, 1.36, 0.34], 0.04, 0.006), 0.05], [egg([0.4, 0.91, -0.37], [0.055, 0.045, 0.07]), 0.04],
  [rod([0.37, 0.9, -0.4], [0.31, 0.82, -0.52], 0.024, 0.017), 0.02], [rod([0.31, 0.82, -0.52], [0.29, 0.71, -0.55], 0.017, 0.004), 0.012], [rod([0.41, 0.9, -0.42], [0.39, 0.81, -0.57], 0.024, 0.017), 0.02], [rod([0.39, 0.81, -0.57], [0.37, 0.69, -0.6], 0.017, 0.004), 0.012], [rod([0.45, 0.9, -0.4], [0.47, 0.8, -0.53], 0.024, 0.016), 0.02], [rod([0.47, 0.8, -0.53], [0.46, 0.69, -0.55], 0.016, 0.004), 0.012],
  [rod([0.13, 0.96, 0.11], [0.26, 0.62, -0.17], 0.125, 0.075), 0.08], [egg([0.24, 0.8, 0.02], [0.1, 0.17, 0.11]), 0.06], [rod([0.26, 0.62, -0.17], [0.24, 0.32, 0.18], 0.068, 0.036), 0.04], [rod([0.24, 0.32, 0.18], [0.24, 0.07, 0.0], 0.04, 0.034), 0.03], [rod([0.24, 0.33, 0.2], [0.25, 0.42, 0.33], 0.03, 0.004), 0.03],
  [rod([0.23, 0.06, -0.01], [0.15, 0.03, -0.22], 0.034, 0.008), 0.03], [rod([0.24, 0.06, -0.01], [0.25, 0.03, -0.27], 0.034, 0.008), 0.03], [rod([0.25, 0.06, -0.01], [0.35, 0.03, -0.2], 0.032, 0.008), 0.03], [rod([0, 0.98, 0.24], [0, 0.74, 0.62], 0.1, 0.055), 0.1], [rod([0, 0.74, 0.62], [0, 0.6, 1.08], 0.055, 0.008), 0.06],
];
/** Hunched, long-armed, legs like an animal's. Faces -Z. */
export const alienBody: Shape = (x, y, z) => {
  const s = Math.abs(x); let d = 9; for (const [f, k] of bodyParts) d = melt(d, f(s, y, z), k);
  if (d > 0.09) return d;
  const front = Math.max(0, 1 - Math.abs(y - 1.42) / 0.26) * Math.min(1, Math.max(0, (s - 0.03) * 12)); d += 0.013 * front * Math.sin(y * 74 + s * 9 - z * 11);
  d += 0.012 * Math.max(0, 1 - Math.abs(y - 1.16) / 0.17) * Math.cos(y * 58) * (z < 0.1 ? 1 : 0.3); return d + 0.0045 * wrinkle(x, y, z);
};
const headParts: [Shape, number][] = [
  [egg([0, 0.07, -0.1], [0.115, 0.095, 0.17]), 0.05], [rod([0, 0.1, -0.02], [0, 0.2, 0.3], 0.1, 0.05), 0.08], [rod([0, 0.2, 0.3], [0, 0.19, 0.5], 0.05, 0.012), 0.05], [rod([0.06, 0.12, 0.02], [0.11, 0.18, 0.3], 0.04, 0.008), 0.04], [rod([0.012, 0.09, -0.27], [0.115, 0.125, -0.1], 0.022, 0.034), 0.025],
  [rod([0.1, 0.05, -0.05], [0.06, 0.0, -0.25], 0.034, 0.026), 0.03], [egg([0, 0.02, -0.25], [0.06, 0.05, 0.1]), 0.04], [rod([0.1, 0.0, 0.02], [0.075, -0.13, -0.1], 0.036, 0.024), 0.03], [rod([0.075, -0.13, -0.1], [0.03, -0.165, -0.27], 0.024, 0.02), 0.025], [rod([0.03, -0.165, -0.27], [0, -0.165, -0.3], 0.02, 0.018), 0.02], [egg([0, -0.09, -0.06], [0.065, 0.055, 0.1]), 0.03], [rod([0, 0.02, 0.04], [0, -0.02, 0.16], 0.09, 0.07), 0.06],
];
export const EYE_SPOT: P = [0.068, 0.072, -0.222];
/** Skull with an open jaw. big adds a deep socket in the forehead for the commander's eye. */
export const alienHead = (big: boolean): Shape => {
  const socket = egg([EYE_SPOT[0], EYE_SPOT[1], EYE_SPOT[2] - 0.012], [0.034, 0.02, 0.04]), third = egg([0, 0.128, -0.235], [0.062, 0.05, 0.075]), horn: [Shape, number][] = big ? [[rod([0.08, 0.17, 0.05], [0.19, 0.36, 0.2], 0.036, 0.022), 0.04], [rod([0.19, 0.36, 0.2], [0.16, 0.52, 0.1], 0.022, 0.004), 0.03], [rod([0.1, 0.13, 0.08], [0.28, 0.22, 0.28], 0.032, 0.005), 0.04], [rod([0.03, 0.17, -0.18], [0.075, 0.13, -0.245], 0.024, 0.018), 0.02]] : [], all = [...headParts, ...horn];
  return (x, y, z) => { const s = Math.abs(x); let d = 9; for (const [f, k] of all) d = melt(d, f(s, y, z), k); if (d > 0.07) return d; d = carve(d, socket(s, y, z), 0.014); if (big) d = carve(d, third(s, y, z), 0.016); return d + 0.0022 * wrinkle(x * 1.9, y * 1.9, z * 1.9) + 0.002 * Math.sin(z * 120 + s * 30) * (y > 0.1 ? 1 : 0); };
};
