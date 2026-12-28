import { dice } from './heights';

/** A block of cloud that repeats in every direction: round heads on round heads, 0 to 255. */
const w = (v: number, n: number) => ((v % n) + n) % n;
const at = (x: number, y: number, z: number, n: number, s: number) => dice(w(x, n) + w(y, n) * 131, w(z, n), s);
function soft(x: number, y: number, z: number, n: number, s: number): number { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (v: number) => v * v * (3 - 2 * v), a = f(x - i), b = f(y - j), c = f(z - k), m = (p: number, q: number, t: number) => p + (q - p) * t; return m(m(m(at(i, j, k, n, s), at(i + 1, j, k, n, s), a), m(at(i, j + 1, k, n, s), at(i + 1, j + 1, k, n, s), a), b), m(m(at(i, j, k + 1, n, s), at(i + 1, j, k + 1, n, s), a), m(at(i, j + 1, k + 1, n, s), at(i + 1, j + 1, k + 1, n, s), a), b), c); }
/** 1 in the middle of a head, 0 between heads. */
function heads(x: number, y: number, z: number, n: number, s: number): number { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let d = 9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const p = i + a, q = j + b, r = k + c, u = p + at(p, q, r, n, s) - x, v = q + at(p, q, r, n, s + 1) - y, t = r + at(p, q, r, n, s + 2) - z, e = u * u + v * v + t * t; if (e < d) d = e; } return Math.max(0, 1 - Math.sqrt(d)); }
export function puffAt(u: number, v: number, t: number): number { const big = soft(u * 4, v * 4, t * 4, 4, 1) * 0.6 + soft(u * 8, v * 8, t * 8, 8, 2) * 0.4, h = heads(u * 4, v * 4, t * 4, 4, 5) * 0.58 + heads(u * 9, v * 9, t * 9, 9, 9) * 0.28 + heads(u * 19, v * 19, t * 19, 19, 13) * 0.14; return Math.max(0, Math.min(1, h * 0.85 + big * 0.42 - 0.14)); }
export function puffs(n: number): Uint8Array<ArrayBuffer> { const d = new Uint8Array(n * n * n); for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[(k * n + j) * n + i] = Math.round(puffAt(i / n, j / n, k / n) * 255); return d; }
