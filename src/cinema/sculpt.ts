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

export type P = [number, number, number];
/** A muscle or bone: a rod that gets thinner. */
export const rod = (a: P, b: P, ra: number, rb: number): Shape => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l = bx * bx + by * by + bz * bz; return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / l)); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - ra - (rb - ra) * t; }; };
export const egg = (c: P, r: P): Shape => (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], q = (z - c[2]) / r[2], k = Math.hypot(a, b, q), g = Math.hypot(a / r[0], b / r[1], q / r[2]); return k * (k - 1) / (g || 1e-6); };
export const melt = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const carve = (a: number, b: number, k: number) => -melt(-a, b, k);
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
  // A long skull that sweeps back into a crest.
  [egg([0, 0.1, -0.05], [0.118, 0.112, 0.165]), 0.05], [rod([0, 0.15, 0.04], [0, 0.25, 0.34], 0.088, 0.042), 0.08], [rod([0, 0.25, 0.34], [0, 0.23, 0.54], 0.042, 0.008), 0.05], [rod([0.07, 0.14, 0.04], [0.115, 0.2, 0.31], 0.036, 0.008), 0.035],
  // Cheekbones, a short muzzle and a hard upper lip.
  [rod([0.122, 0.045, -0.02], [0.062, 0.0, -0.2], 0.03, 0.02), 0.025], [egg([0, 0.002, -0.185], [0.058, 0.044, 0.088]), 0.035], [rod([0.09, -0.04, -0.05], [0.056, -0.05, -0.205], 0.022, 0.019), 0.02], [rod([0.056, -0.05, -0.205], [0, -0.052, -0.262], 0.019, 0.018), 0.02],
  // The jaw, with two spurs under the chin.
  [rod([0.112, 0, 0.03], [0.092, -0.125, -0.07], 0.034, 0.026), 0.03], [rod([0.092, -0.125, -0.07], [0.05, -0.15, -0.215], 0.026, 0.022), 0.025], [rod([0.05, -0.15, -0.215], [0, -0.152, -0.262], 0.022, 0.022), 0.02], [rod([0.016, -0.165, -0.262], [0.022, -0.235, -0.3], 0.014, 0.003), 0.02],
  // Throat, and skin stretched between the jaws.
  [egg([0, -0.09, -0.06], [0.068, 0.05, 0.1]), 0.02], [rod([0.088, -0.045, -0.07], [0.084, -0.125, -0.09], 0.009, 0.011), 0.02], [rod([0.078, -0.05, -0.12], [0.072, -0.14, -0.135], 0.006, 0.007), 0.016], [rod([0.067, -0.05, -0.165], [0.06, -0.145, -0.185], 0.0045, 0.0055), 0.012], [rod([0, 0.02, 0.04], [0, -0.03, 0.17], 0.09, 0.075), 0.06],
];
export const EYE_SPOT: P = [0.066, 0.078, -0.186];
/** Skull with an open jaw. big: the commander, with slanted eyes sunk under a heavy brow and a crown of swept-back horns. */
export const alienHead = (big: boolean): Shape => {
  const socket = egg([EYE_SPOT[0], EYE_SPOT[1], EYE_SPOT[2] - 0.016], [0.034, 0.019, 0.036]), deep = egg([0, 0, 0], [0.041, 0.02, 0.046]), nose = rod([0.012, 0.018, -0.288], [0.025, 0.05, -0.248], 0.0068, 0.0068);
  const own: [Shape, number][] = big ? [[rod([0.004, 0.106, -0.236], [0.062, 0.124, -0.206], 0.021, 0.027), 0.02], [rod([0.062, 0.124, -0.206], [0.136, 0.182, -0.07], 0.027, 0.024), 0.025], [rod([0.034, 0.05, -0.226], [0.098, 0.062, -0.158], 0.013, 0.018), 0.016], [rod([0.098, 0.062, -0.158], [0.136, 0.12, -0.05], 0.018, 0.016), 0.022], [rod([0, 0.13, -0.2], [0, 0.23, -0.02], 0.02, 0.026), 0.04]]
    : [[rod([0.012, 0.124, -0.222], [0.112, 0.152, -0.1], 0.02, 0.03), 0.02]], all = [...headParts, ...own];
  // Horns: ringed like a goat's, tapering to points.
  const horn = (pts: P[], r0: number): Shape => { const l = pts.slice(1).map((p, i) => rod(pts[i], p, r0 * (1 - i / (pts.length - 1)) + 0.002, r0 * (1 - (i + 1) / (pts.length - 1)) + 0.002)); return (x, y, z) => { let d = 9; for (const f of l) d = melt(d, f(x, y, z), 0.012); return d + 0.0014 * Math.sin((y + z * 1.3) * 190); }; };
  const crown = big ? [horn([[0.092, 0.17, 0], [0.158, 0.252, 0.07], [0.196, 0.312, 0.19], [0.196, 0.336, 0.33], [0.158, 0.33, 0.47]], 0.038), horn([[0.118, 0.125, 0.05], [0.186, 0.148, 0.13], [0.226, 0.176, 0.25], [0.228, 0.196, 0.38]], 0.027), horn([[0.042, 0.215, 0.02], [0.074, 0.292, 0.1], [0.086, 0.336, 0.22], [0.074, 0.35, 0.34]], 0.024), horn([[0.112, 0.03, -0.02], [0.156, 0.008, 0.03], [0.186, 0.006, 0.12]], 0.017)] : [];
  return (x, y, z) => { const s = Math.abs(x); let d = 9; for (const [f, k] of all) d = melt(d, f(s, y, z), k); let near = 9; for (const f of crown) near = Math.min(near, f(s, y, z)); if (d > 0.07) return Math.min(d, near); if (big) { const a = s - EYE_SPOT[0], b = y - EYE_SPOT[1] - 0.002; d = carve(d, deep(a * 0.92 + b * 0.39, b * 0.92 - a * 0.39, z - EYE_SPOT[2] + 0.014), 0.01); } else d = carve(d, socket(s, y, z), 0.012); d = carve(d, nose(s, y, z), 0.008);
    const crest = Math.min(1, Math.max(0, (y - 0.14) * 14)) * Math.min(1, Math.max(0, (z + 0.02) * 12)), snarl = Math.max(0, 1 - Math.abs(y - 0.03) / 0.035) * Math.max(0, 1 - Math.abs(z + 0.2) / 0.07); d += 0.0018 * wrinkle(x * 2.3, y * 2.3, z * 2.3) + 0.004 * crest * Math.sin(z * 95 + s * 20) + 0.0032 * snarl * Math.sin(z * 210 + y * 160); return melt(d, near, 0.026); };
};

/** A block with soft edges: centre, half sizes, roundness. */
const slab = (c: P, h: P, r: number, lean = 0): Shape => { const co = Math.cos(lean), si = Math.sin(lean); return (x, y, z) => { const px = x - c[0], q = y - c[1], qz = z - c[2], py = q * co - qz * si, pz = q * si + qz * co, a = Math.abs(px) - h[0] + r, b = Math.abs(py) - h[1] + r, e = Math.abs(pz) - h[2] + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(e, 0)) + Math.min(0, Math.max(a, b, e)) - r; }; };
const pile = (l: [Shape, number][]): Shape => (x, y, z) => { let d = 9; for (const [f, k] of l) d = melt(d, f(x, y, z), k); return d; }, soft = (x: number) => Math.min(1, Math.max(0, x));
const legs = pile([[rod([0.1, 0.98, 0.01], [0.13, 0.54, -0.035], 0.105, 0.072), 0.05], [rod([0.13, 0.54, -0.035], [0.15, 0.16, 0.025], 0.074, 0.058), 0.04], [rod([0.15, 0.34, 0.015], [0.152, 0.1, 0.02], 0.074, 0.062), 0.03], [egg([0.158, 0.052, -0.045], [0.056, 0.056, 0.145]), 0.04]]);
const upper = pile([[egg([0, 1.03, 0.005], [0.17, 0.13, 0.125]), 0.05], [egg([0, 1.29, 0.01], [0.205, 0.25, 0.14]), 0.08], [egg([0, 1.44, 0.015], [0.235, 0.09, 0.12]), 0.07], [rod([0.235, 1.43, 0.01], [0.335, 1.17, 0.055], 0.078, 0.06), 0.05], [rod([0.335, 1.17, 0.055], [0.14, 1.085, -0.2], 0.062, 0.043), 0.03], [rod([-0.235, 1.43, 0.01], [-0.295, 1.17, -0.15], 0.078, 0.06), 0.05], [rod([-0.295, 1.17, -0.15], [-0.065, 1.105, -0.42], 0.06, 0.042), 0.03]]);
/** The hero's clothes: trousers and boots, jacket and sleeves, creased where cloth bunches up. */
export const heroCloth: Shape = (x, y, z) => { const s = Math.abs(x); let d = melt(legs(s, y, z), upper(x, y, z), 0.05); if (d > 0.05) return d; const knee = soft(1 - Math.abs(y - 0.5) / 0.14) + soft(1 - Math.abs(y - 0.3) / 0.1), sleeve = soft((s - 0.19) * 12) * soft((y - 1.02) * 9), waist = soft(1 - Math.abs(y - 1.1) / 0.13); d += 0.0065 * knee * Math.sin(y * 88 + Math.sin(x * 40 + z * 22) * 2) + sleeve * (0.0036 * Math.sin(y * 72 + z * 46 + Math.sin(x * 50) * 1.6) + 0.0026 * Math.sin(y * 41 - z * 63 + x * 57)) + 0.005 * waist * Math.sin(y * 64 + x * 28); return d + 0.0024 * wrinkle(x * 0.8, y * 0.8, z * 0.8); };
/** A deep hood that hangs over the shoulders. */
export const heroHood: Shape = (x, y, z) => { const s = Math.abs(x), a = Math.atan2(z - 0.03, x); let d = pile([[egg([0, 1.71, 0.035], [0.13, 0.155, 0.15]), 0.05], [rod([0, 1.8, 0.09], [0, 1.735, 0.22], 0.07, 0.022), 0.08], [egg([0, 1.505, 0.035], [0.225, 0.075, 0.17]), 0.07]])(s, y, z); if (d > 0.06) return d;
  d += 0.009 * soft((1.62 - y) * 10) * Math.sin(a * 9 + y * 34) + 0.0045 * soft((y - 1.56) * 9) * Math.sin(y * 52 + z * 38 + Math.sin(s * 40)); d = Math.max(d, -(d + 0.017)); d = carve(d, egg([0, 1.672, -0.13], [0.088, 0.125, 0.15])(s, y, z), 0.022); return Math.max(d, 1.44 - y); };
/** The coat's long tails, open at the front, falling in deep folds. */
export const heroCoat: Shape = (x, y, z) => { const drop = Math.max(0, 1.06 - y), a = Math.atan2(x, z), q = Math.hypot(x, (z - 0.01) / 0.84), r = 0.175 + drop * 0.3 + drop * (0.055 * Math.sin(a * 7 + 0.6) + 0.024 * Math.sin(a * 15 + 2 + y * 3)), open = (Math.abs(Math.abs(a) - Math.PI) - (0.5 + drop * 0.12)) * q; const d = (Math.abs(q - r) - 0.017) * 0.8; return Math.max(d, -open, y - 1.09, 0.24 + 0.05 * Math.sin(a * 5 + 1) + 0.02 * Math.sin(a * 17) - y); };
/** One plate cut from a thicker copy of the body, so it follows every curve. */
const wear = (body: number, thick: number, zone: number) => { const a = body - thick, k = 0.0055, h = Math.max(0, k - Math.abs(a - zone)) / k; return Math.max(a, zone) + h * h * k * 0.25; };
/** A gloved hand closed round the gun, which points forward and to the left. */
const fist = (p: P): Shape => { const go: P = [-0.408, 0, -0.913], out: P = [0.913, 0, -0.408], q = (a: number, b: number, y: number): P => [p[0] + go[0] * a + out[0] * b, p[1] + y, p[2] + go[2] * a + out[2] * b], l: [Shape, number][] = [[egg(q(0, -0.012, -0.022), [0.034, 0.024, 0.042]), 0.02], [rod(q(0.03, -0.036, -0.012), q(0.046, -0.036, 0.022), 0.0125, 0.01), 0.012]];
  for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.0215; l.push([rod(q(a, -0.012, -0.034), q(a, 0.03, -0.026), 0.0115, 0.011), 0.004], [rod(q(a, 0.03, -0.026), q(a - 0.003, 0.038, 0.01), 0.011, 0.0095), 0.003]); } return pile(l); };
const right = fist([0.118, 1.088, -0.236]), left = fist([-0.07, 1.112, -0.448]);
/** Worn armour: plates shaped to the body, overlapping guards on one shoulder, belt and pouches, knee and shin guards, gloves. */
export const heroGear: Shape = (x, y, z) => {
  const s = Math.abs(x), t = upper(x, y, z), l = legs(s, y, z); let d = 9;
  if (t < 0.12) d = Math.min(wear(t, 0.024, slab([0.082, 1.36, -0.16], [0.074, 0.074, 0.09], 0.02)(s, y, z)), wear(t, 0.019, slab([0, 1.235, -0.16], [0.128, 0.04, 0.09], 0.014)(s, y, z)), wear(t, 0.016, slab([0, 1.145, -0.16], [0.112, 0.036, 0.09], 0.012)(s, y, z)), wear(t, 0.024, slab([0, 1.32, 0.17], [0.13, 0.16, 0.1], 0.02)(s, y, z)), wear(t, 0.02, slab([0, 1.045, 0], [0.3, 0.021, 0.3], 0.006)(s, y, z)),
    wear(t, 0.05, slab([-0.262, 1.49, 0.01], [0.105, 0.052, 0.13], 0.02)(x, y, z)), wear(t, 0.036, slab([-0.3, 1.425, 0.01], [0.09, 0.03, 0.13], 0.012)(x, y, z)), wear(t, 0.027, slab([-0.32, 1.362, 0], [0.09, 0.028, 0.13], 0.012)(x, y, z)), wear(t, 0.024, slab([0.29, 1.455, 0.01], [0.09, 0.05, 0.12], 0.02)(x, y, z)),
    wear(t, 0.012, rod([0.24, 1.12, -0.09], [0.16, 1.09, -0.18], 0.07, 0.058)(x, y, z)), wear(t, 0.012, rod([-0.19, 1.14, -0.28], [-0.105, 1.115, -0.38], 0.068, 0.056)(x, y, z)), slab([0.1, 1.0, -0.142], [0.034, 0.042, 0.026], 0.013)(s, y, z), slab([0.185, 0.985, -0.02], [0.028, 0.058, 0.048], 0.014)(s, y, z));
  d = Math.min(d, right(x, y, z), left(x, y, z)); if (l < 0.12) d = Math.min(d, wear(l, 0.024, slab([0.13, 0.54, -0.12], [0.07, 0.066, 0.1], 0.03)(s, y, z)), wear(l, 0.016, slab([0.15, 0.32, -0.1], [0.07, 0.13, 0.105], 0.02)(s, y, z)), wear(l, 0.01, slab([0.158, 0.03, -0.09], [0.08, 0.05, 0.12], 0.015)(s, y, z)));
  return d; };
/** The aliens' armour: ribbed shoulder shells with spurs, a collar and a girdle. */
export const alienShell: Shape = (x, y, z) => {
  const s = Math.abs(x), px = s - 0.4, py = y - 1.665, out = px * 0.88 + py * 0.48, ridge = 0.007 * Math.sin(out * 105) * soft((out + 0.02) * 20); const cup = egg([0.4, 1.665, 0], [0.172, 0.158, 0.19]), edge = 0.018 - out + 0.05 * Math.abs(z);
  let d = Math.max(cup(s, y, z) + ridge, -(cup(s, y, z) + 0.03), edge); d = melt(d, rod([0.47, 1.78, 0.02], [0.57, 1.9, 0.09], 0.03, 0.017)(s, y, z), 0.035); d = melt(d, rod([0.57, 1.9, 0.09], [0.6, 2.04, 0.05], 0.017, 0.002)(s, y, z), 0.012); d = melt(d, rod([0.54, 1.72, -0.06], [0.66, 1.78, -0.08], 0.024, 0.002)(s, y, z), 0.03); d = melt(d, rod([0.54, 1.72, 0.09], [0.67, 1.76, 0.14], 0.024, 0.002)(s, y, z), 0.03);
  d = Math.min(d, rod([0.5, 1.19, 0.03], [0.44, 1.0, -0.22], 0.088, 0.062)(s, y, z) + 0.006 * Math.sin(y * 130 - z * 60), rod([0.3, 1.36, -0.2], [0, 1.235, -0.275], 0.032, 0.04)(s, y, z), rod([0.27, 1.02, -0.06], [0, 0.985, -0.125], 0.05, 0.055)(s, y, z) + 0.005 * Math.sin(s * 120)); return d + 0.0016 * wrinkle(x, y, z); };
/** A whole soldier in one rough piece, for the ranks at the back. */
export const alienFar = (): Shape => { const head = alienHead(false); return (x, y, z) => Math.min(alienBody(x, y, z), egg([0.4, 1.665, 0], [0.17, 0.155, 0.185])(Math.abs(x), y, z), head(x, y - 1.79, z + 0.38)); };
/** Mask with a breather on each side. */
export const heroMask: Shape = (x, y, z) => { const s = Math.abs(x); let d = melt(egg([0, 1.665, -0.025], [0.078, 0.112, 0.092])(s, y, z), egg([0, 1.602, -0.078], [0.05, 0.045, 0.048])(s, y, z), 0.03); d = melt(d, rod([0.04, 1.6, -0.085], [0.056, 1.592, -0.112], 0.02, 0.019)(s, y, z), 0.006); d = melt(d, slab([0, 1.71, -0.094], [0.07, 0.0075, 0.03], 0.005, -0.25)(s, y, z), 0.01); d = melt(d, rod([0.074, 1.7, -0.05], [0.05, 1.625, -0.098], 0.009, 0.007)(s, y, z), 0.008); d = carve(d, slab([0, 1.688, -0.112], [0.07, 0.0105, 0.03], 0.005)(s, y, z), 0.003); for (let i = 0; i < 3; i++) d = carve(d, slab([0.033, 1.638 - i * 0.0125, -0.115], [0.012, 0.0026, 0.02], 0.002, 0.2)(s, y, z), 0.002); return carve(d, slab([0, 1.61, -0.13], [0.004, 0.022, 0.02], 0.002)(s, y, z), 0.003); };
