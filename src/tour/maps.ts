import { height } from './heights';
import type { WorldId } from './worlds';

/** A square picture of the ground: `n` points a side, `t` metres apart, its middle at x, z. */
export interface MapAsk { id: WorldId; x: number; z: number; t: number; n: number; /** Where the Sun is: along the ground (length 1) and how steep. Steep 0 or less: no shadows. */ sun: [number, number, number] }
export interface GroundMap extends MapAsk { h: Float32Array<ArrayBuffer>; /** For the graphics chip, in half numbers: height in steps of 16 metres, the rest, and the slope both ways. */ shape: Uint16Array<ArrayBuffer>; /** Sunlight reaching the place, and how open it lies. */ light: Uint8Array<ArrayBuffer>; /** How high the shadow of the mountains stands over each point. */ dark: Float32Array<ArrayBuffer> }

const F = new Float32Array(1), I = new Uint32Array(F.buffer);
/** A number in the short form graphics chips like. Good for the sizes used here. */
export function half(v: number): number { F[0] = v; const b = I[0], s = (b >>> 16) & 0x8000, e = ((b >>> 23) & 255) - 112, m = b & 0x7fffff; if (e <= 0) return s; if (e >= 31) return s | 0x7bff; const r = (e << 10) + ((m + 0x1000) >>> 13); return s | Math.min(r, 0x7bff); }
/** The nearest place on the map's own grid, so a map made again a little farther on fits the old one point for point. */
export const snap = (v: number, t: number): number => Math.round(v / t) * t;

/** Reads a map between its points. Outside it, the nearest edge answers. */
export function readMap(d: Float32Array, m: MapAsk, x: number, z: number): number {
  const n = m.n, u = Math.max(0, Math.min(n - 1.001, (x - m.x) / m.t + n / 2)), v = Math.max(0, Math.min(n - 1.001, (z - m.z) / m.t + n / 2)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + n] * (1 - a) + d[k + n + 1] * a) * b;
}
export const inside = (m: MapAsk, x: number, z: number, part = 1): boolean => Math.max(Math.abs(x - m.x), Math.abs(z - m.z)) < m.n * m.t * 0.5 * part;

/** Works out one map. `over` is the next wider one: its mountains throw their shadows into this one. */
export function makeMap(ask: MapAsk, over?: GroundMap): GroundMap {
  const { id, t, n } = ask, x0 = snap(ask.x, t), z0 = snap(ask.z, t), h = new Float32Array(n * n), shape = new Uint16Array(n * n * 4), light = new Uint8Array(n * n * 2), dark = new Float32Array(n * n).fill(-1e9), me: GroundMap = { ...ask, x: x0, z: z0, h, shape, light, dark };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = height(id, x0 + (i - n / 2) * t, z0 + (j - n / 2) * t, t);
  const [sx, sz, steep] = ask.sun;
  if (steep > 0) {
    // Walk away from the Sun, row by row, and carry the edge of the shadow along.
    const flat = Math.abs(sx) >= Math.abs(sz), lead = flat ? Math.sign(sx) || 1 : Math.sign(sz) || 1, side = flat ? sz / Math.abs(sx) : sx / Math.abs(sz), drop = Math.hypot(1, side) * t * steep, at = (a: number, b: number) => (flat ? b * n + a : a * n + b);
    for (let s = 0; s < n; s++) { const a = lead > 0 ? n - 1 - s : s, from = a + lead; for (let b = 0; b < n; b++) { const q = b + side, k = at(a, b); let d = -1e9; if (from < 0 || from >= n || q < 0 || q > n - 1.001) { if (over && steep > 0) { const wx = x0 + ((flat ? a : b) - n / 2) * t, wz = z0 + ((flat ? b : a) - n / 2) * t; if (inside(over, wx, wz, 0.99)) d = readMap(over.dark, over, wx, wz); } } else { const j = q | 0, f = q - j, k0 = at(from, j), k1 = at(from, Math.min(n - 1, j + 1)); d = Math.max(h[k0], dark[k0]) * (1 - f) + Math.max(h[k1], dark[k1]) * f - drop; } dark[k] = d; } }
  }
  // How much lower a place lies than the ground around it.
  const R = 5, soft = new Float32Array(n * n), row = new Float32Array(n * n); for (let j = 0; j < n; j++) { let s = 0; for (let i = -R; i <= R; i++) s += h[j * n + Math.max(0, i)]; for (let i = 0; i < n; i++) { row[j * n + i] = s / (2 * R + 1); s += h[j * n + Math.min(n - 1, i + R + 1)] - h[j * n + Math.max(0, i - R)]; } }
  for (let i = 0; i < n; i++) { let s = 0; for (let j = -R; j <= R; j++) s += row[Math.max(0, j) * n + i]; for (let j = 0; j < n; j++) { soft[j * n + i] = s / (2 * R + 1); s += row[Math.min(n - 1, j + R + 1) * n + i] - row[Math.max(0, j - R) * n + i]; } }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, v = h[k], c = Math.floor(v / 16) * 16, dx = (h[j * n + Math.min(n - 1, i + 1)] - h[j * n + Math.max(0, i - 1)]) / (2 * t), dz = (h[Math.min(n - 1, j + 1) * n + i] - h[Math.max(0, j - 1) * n + i]) / (2 * t);
    shape[k * 4] = half(c); shape[k * 4 + 1] = half(v - c); shape[k * 4 + 2] = half(dx); shape[k * 4 + 3] = half(dz); light[k * 2] = steep > 0 ? Math.round(255 * Math.max(0, Math.min(1, 0.75 + (v - dark[k]) / (t * (0.12 + steep * 0.5))))) : 255; light[k * 2 + 1] = Math.round(255 * Math.max(0.15, Math.min(1, 0.82 - (soft[k] - v) / (t * 3.2))));
  }
  return me;
}
