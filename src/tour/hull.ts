import * as THREE from 'three';

/** The body of the ship as numbers: where its skin is, how long the way round it is. Everything that sits on the skin asks here, so nothing floats and nothing sinks in. Metres; the nose looks towards -z. */
export const HALF = 7.5;
type Row = readonly number[];
/** A soft curve through points that never swings past them. */
export function smooth(xs: Row, ys: Row): (x: number) => number {
  const n = xs.length, d = Array.from({ length: n - 1 }, (_, i) => (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i])), m = xs.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i])));
  return x => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (x > xs[i + 1]) i++; const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, a = t * t, b = a * t; return ys[i] * (2 * b - 3 * a + 1) + h * m[i] * (b - 2 * a + t) + ys[i + 1] * (3 * a - 2 * b) + h * m[i + 1] * (b - a); };
}
// Along the root of the way from the nose, so that the nose is round and not a needle.
const FAR = [0, 0.18, 0.7, 1.6, 2.7, 3.7, 5.2, 8, 11, 13.6, 15], root = FAR.map(Math.sqrt), curve = (ys: Row) => { const f = smooth(root, ys); return (z: number) => f(Math.sqrt(Math.max(0, z + HALF))); };
/** Half as wide as this. */
export const wide = curve([0.001, 0.4, 0.8, 1.2, 1.6, 1.9, 2.22, 2.6, 2.84, 2.9, 2.8]);
const high = curve([0.001, 0.27, 0.52, 0.78, 1.32, 1.56, 1.62, 1.7, 1.72, 1.66, 1.56]), low = curve([0.001, 0.22, 0.4, 0.55, 0.64, 0.68, 0.72, 0.74, 0.72, 0.62, 0.5]);
export const middle = curve([2.62, 2.6, 2.56, 2.53, 2.51, 2.5, 2.5, 2.5, 2.52, 2.58, 2.62]);
const pow = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
/** How square the shoulders are: round at the nose, like a freight room further back. */
const square = curve([0.95, 0.95, 0.92, 0.9, 0.84, 0.78, 0.7, 0.64, 0.64, 0.66, 0.7]);
/** A point of the skin. a: -90 degrees is the keel, 0 the edge at the side, 90 the back. side: 1 right, -1 left. */
export function skinAt(z: number, a: number, side = 1, out = new THREE.Vector3()): THREE.Vector3 { const c = Math.max(0, Math.cos(a)), q = Math.sin(a), w = wide(z); return out.set(side * w * pow(c, q < 0 ? 0.52 : square(z)), middle(z) + (q > 0 ? high(z) * pow(q, square(z) * 0.94 + 0.1) : low(z) * pow(q, 0.62)), z); }
const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
/** Which way the skin looks there. */
export function skinNormal(z: number, a: number, side = 1, out = new THREE.Vector3()): THREE.Vector3 { const e = 0.03, l = Math.PI / 2 - 0.012, b = Math.min(l, Math.max(-l, a)), y = Math.max(-HALF + 0.03, Math.min(HALF - 0.031, z)); p1.copy(skinAt(y + e, b, side, p0)).sub(skinAt(y - e, b, side, p2)); const u = p1.clone(); p1.copy(skinAt(y, Math.min(l, b + e), side, p0)).sub(skinAt(y, Math.max(-l, b - e), side, p2)); out.crossVectors(p1, u).multiplyScalar(side).normalize(); if (Math.abs(a) > l) out.x = 0; return out.normalize(); }
/** The angle on the skin at this height, above the edge (up) or below it. */
export function angleAtHeight(z: number, y: number): number { const d = y - middle(z), up = d > 0, k = Math.min(1, Math.abs(d) / (up ? high(z) : low(z))) ** (1 / (up ? square(z) * 0.94 + 0.1 : 0.62)); return Math.sign(d) * Math.asin(k); }
/** The angle on the back (or the belly) at this distance from the middle line. */
export function angleAtWidth(z: number, x: number, below = false): number { let a = 0, b = Math.PI / 2; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (skinAt(z, below ? -m : m, 1, p0).x > x) a = m; else b = m; } return (below ? -1 : 1) * (a + b) / 2; }
const TURNS = 72, ways = new Map<number, Float64Array>();
/** The way round the skin from the keel to this angle, in metres. */
export function girth(z: number, a: number): number { const key = Math.round(z * 1000); let w = ways.get(key); if (!w) { w = new Float64Array(TURNS + 1); skinAt(z, -Math.PI / 2, 1, p0); for (let i = 1; i <= TURNS; i++) { skinAt(z, -Math.PI / 2 + i / TURNS * Math.PI, 1, p1); w[i] = w[i - 1] + p0.distanceTo(p1); p0.copy(p1); } ways.set(key, w); } const f = Math.min(TURNS, Math.max(0, (a / Math.PI + 0.5) * TURNS)), i = Math.min(TURNS - 1, Math.floor(f)); return w[i] + (w[i + 1] - w[i]) * (f - i); }
/** The painted sheet that is wrapped round the ship: 15 metres long, 7.25 metres to each side of the keel. */
export const SHEET = 7.25;
export const onSheet = (z: number, a: number, side: number): [number, number] => [(z + HALF) / (2 * HALF), 0.5 + side * girth(z, a) / (2 * SHEET)];

/** The skin as one surface. n along it, m round each side. */
export function hullShape(n = 120, m = 48): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], ix: number[] = [], p = new THREE.Vector3();
  for (const side of [1, -1]) { const base = pos.length / 3; for (let j = 0; j <= n; j++) { const z = -HALF + 2 * HALF * (j / n) ** 1.5; for (let i = 0; i <= m; i++) { /* More points where the edge at the side is sharp. */ const t = i / m * 2 - 1, a = Math.sign(t) * Math.abs(t) ** 1.25 * Math.PI / 2; skinAt(z, a, side, p); pos.push(p.x, p.y, p.z); if (j === 0) nor.push(0, 0, -1); else { skinNormal(z, a, side, p); nor.push(p.x, p.y, p.z); } uv.push(...onSheet(z, a, side)); } }
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = base + j * (m + 1) + i, b = a + m + 1; if (side > 0) ix.push(a, a + 1, b, a + 1, b + 1, b); else ix.push(a, b, a + 1, a + 1, b, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
/** A corner on the skin: how far along, and the angle round it. */
export type Corner = readonly [number, number];
/** A piece that lies on the skin between four corners (front low, back low, back high, front high), lifted by so many metres. */
export function onSkin(c: readonly [Corner, Corner, Corner, Corner], side: number, lift: number, n = 8, round = 0.16): { rim: THREE.Vector3[]; out: THREE.Vector3[]; shape: THREE.BufferGeometry } {
  const at = (u: number, v: number, by: number, p = new THREE.Vector3(), k = new THREE.Vector3()) => { const z = (c[0][0] * (1 - u) + c[1][0] * u) * (1 - v) + (c[3][0] * (1 - u) + c[2][0] * u) * v, a = (c[0][1] * (1 - u) + c[1][1] * u) * (1 - v) + (c[3][1] * (1 - u) + c[2][1] * u) * v; return skinAt(z, a, side, p).addScaledVector(skinNormal(z, a, side, k), by); };
  // Rings from the middle to a rim with round corners.
  const N = n * 8, rim: THREE.Vector3[] = [], out: THREE.Vector3[] = [], pos: number[] = [], nor: number[] = [], uv: number[] = [], ix: number[] = [], k = new THREE.Vector3(), edge = (i: number): [number, number] => { const t = i / N * Math.PI * 2, x = Math.cos(t), y = Math.sin(t), e = round * 2, q = (Math.abs(x) ** (2 / e) + Math.abs(y) ** (2 / e)) ** (-e / 2); return [0.5 + 0.5 * x * q, 0.5 + 0.5 * y * q]; };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= N; i++) { const [x, y] = edge(i), s = j / n, u = 0.5 + (x - 0.5) * s, v = 0.5 + (y - 0.5) * s, p = at(u, v, lift); pos.push(p.x, p.y, p.z); const z = (c[0][0] * (1 - u) + c[1][0] * u) * (1 - v) + (c[3][0] * (1 - u) + c[2][0] * u) * v, a = (c[0][1] * (1 - u) + c[1][1] * u) * (1 - v) + (c[3][1] * (1 - u) + c[2][1] * u) * v; skinNormal(z, a, side, k); nor.push(k.x, k.y, k.z); uv.push(u, v); if (j === n) { rim.push(p.clone()); out.push(k.clone()); } }
  for (let j = 0; j < n; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; if (side > 0) ix.push(a, a + 1, b, a + 1, b + 1, b); else ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); shape.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(ix); return { rim, out, shape };
}
