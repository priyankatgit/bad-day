import { steps } from './tremor';

/** Outside, in nothing but a suit: how you float, what you bump into, the line that holds you, and the Sun that sets behind the Earth. Pure numbers, in metres, seen from the station: x along its long beam, y away from the Earth, z the way it flies. */
export type P3 = [number, number, number];
/** A round room from a to b, or a box: its middle and half its size. */
export type Solid = { a: P3; b: P3; r: number } | { c: P3; h: P3 };
const D = Math.PI / 180, S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** How far it is to the nearest thing, below 0 inside it, and which way leads away from it. */
export function gap(p: P3, list: readonly Solid[]): { d: number; n: P3 } {
  let d = Infinity, nx = 0, ny = 1, nz = 0; for (const s of list) {
    if ('r' in s) { const bx = s.b[0] - s.a[0], by = s.b[1] - s.a[1], bz = s.b[2] - s.a[2], px = p[0] - s.a[0], py = p[1] - s.a[1], pz = p[2] - s.a[2], t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1))), x = px - bx * t, y = py - by * t, z = pz - bz * t, l = Math.hypot(x, y, z), k = l - s.r; if (k < d) { d = k; if (l > 1e-6) { nx = x / l; ny = y / l; nz = z / l; } else { nx = 0; ny = 1; nz = 0; } } }
    else { const x = p[0] - s.c[0], y = p[1] - s.c[1], z = p[2] - s.c[2], qx = Math.abs(x) - s.h[0], qy = Math.abs(y) - s.h[1], qz = Math.abs(z) - s.h[2], m = Math.max(qx, qy, qz); if (m <= 0) { if (m < d) { d = m; nx = ny = nz = 0; if (m === qx) nx = Math.sign(x) || 1; else if (m === qy) ny = Math.sign(y) || 1; else nz = Math.sign(z) || 1; } } else { const ox = Math.max(0, qx), oy = Math.max(0, qy), oz = Math.max(0, qz), l = Math.hypot(ox, oy, oz); if (l < d) { d = l; nx = ox / l * Math.sign(x); ny = oy / l * Math.sign(y); nz = oz / l * Math.sign(z); } } }
  } return { d, n: [nx, ny, nz] };
}

/** So much room your body needs all round, how long the line is, and how fast the small jets push. */
export const BODY = 0.62, LINE = 90; const TOP = 2.7, FAST = 5.6, PUSH = 1.35, SHOVE = 2.1, REST = 0.36;
export interface FloatHands { x: number; y: number; lookX: number; lookY: number; run: boolean; up: boolean }
export interface Me { p: P3; v: P3; yaw: number; pitch: number; /** 0 to 1: how much the jets push now. */ jet: number; /** Which way they push. */ way: P3; /** How hard you touched something in this step, or 0. */ bump: number; /** 0 to 1: how hard the line holds you. */ taut: number }
/** Nothing slows you down out here. When you let go of the hands, the pack itself pushes softly until you hang still beside the station. */
export function createFloat(solids: readonly Solid[], hatch: P3) {
  const me: Me = { p: [...hatch], v: [0, 0, 0], yaw: 0, pitch: 0, jet: 0, way: [0, 0, 0], bump: 0, taut: 0 }; let touching = false;
  const one = (want: P3, on: number, push: number, H: number) => {
    const { p, v } = me, dx = want[0] - v[0], dy = want[1] - v[1], dz = want[2] - v[2], l = Math.hypot(dx, dy, dz), most = (on ? push : REST) * H, k = l > most ? most / l : 1; v[0] += dx * k; v[1] += dy * k; v[2] += dz * k;
    // The pack feels a wall coming and brakes, so that you never hit it hard.
    const g = gap(p, solids); if (g.d < 6) { const in1 = -(v[0] * g.n[0] + v[1] * g.n[1] + v[2] * g.n[2]), may = 0.35 + Math.max(0, g.d - BODY) * 0.95; if (in1 > may) { const c = in1 - may; v[0] += g.n[0] * c; v[1] += g.n[1] * c; v[2] += g.n[2] * c; } }
    const ox = p[0] - hatch[0], oy = p[1] - hatch[1], oz = p[2] - hatch[2], far = Math.hypot(ox, oy, oz), over = S(LINE - 3, LINE + 1.5, far); me.taut = over; if (over > 0) { const out = (v[0] * ox + v[1] * oy + v[2] * oz) / far, c = Math.max(0, out) * Math.min(1, over * 0.12) + over * over * 2.4 * H; v[0] -= ox / far * c; v[1] -= oy / far * c; v[2] -= oz / far * c; }
    p[0] += v[0] * H; p[1] += v[1] * H; p[2] += v[2] * H;
    let hit = false; for (let i = 0; i < 3; i++) { const q = gap(p, solids); if (q.d >= BODY) break; const c = BODY - q.d; p[0] += q.n[0] * c; p[1] += q.n[1] * c; p[2] += q.n[2] * c; const in1 = -(v[0] * q.n[0] + v[1] * q.n[1] + v[2] * q.n[2]); if (in1 > 0) { if (!touching && in1 > 0.12) me.bump = Math.max(me.bump, Math.min(1, in1 / 0.8)); const b = in1 * 1.2; v[0] += q.n[0] * b; v[1] += q.n[1] * b; v[2] += q.n[2] * b; } hit = true; } if (hit) touching = true; else if (touching && gap(p, solids).d > BODY + 0.5) touching = false;
  };
  return { me, solids, hatch,
    /** want: a speed to hold, for the way home; otherwise the hands say it. */
    step(dt: number, h: FloatHands, hold?: P3) {
      me.yaw += h.lookX; me.pitch = Math.max(-1.42, Math.min(1.42, me.pitch + h.lookY)); me.bump = 0; const c = Math.cos(me.pitch), s = Math.sin(me.pitch), sy = Math.sin(me.yaw), cy = Math.cos(me.yaw), up = h.up ? 1 : 0; let d: P3 = [sy * c * h.y + cy * h.x - sy * s * up, s * h.y + c * up, -cy * c * h.y + sy * h.x + cy * s * up]; const l = Math.hypot(...d), on = Math.min(1, l), top = h.run ? FAST : TOP; if (l > 1) d = [d[0] / l, d[1] / l, d[2] / l];
      const want: P3 = hold ?? [d[0] * top, d[1] * top, d[2] * top], old: P3 = [...me.v]; const time = Math.min(dt, 0.25), n = steps(time, 1 / 120); if (time > 0) for (let i = 0; i < n; i++) one(want, hold ? 1 : on > 0.04 ? 1 : 0, hold ? SHOVE : h.run ? SHOVE : PUSH, time / n);
      const a: P3 = [me.v[0] - old[0], me.v[1] - old[1], me.v[2] - old[2]], q = Math.hypot(...a) / Math.max(dt, 1e-3); me.jet = Math.min(1, q / PUSH) * (on > 0.04 || hold ? 1 : 0.5); if (q > 0.05) me.way = unit(a);
    } };
}
export type Float = ReturnType<typeof createFloat>;

const CELL = 1.6, ROOM = BODY + 0.35, masks = new WeakMap<readonly Solid[], { lo: P3; n: P3; free: Uint8Array }>();
/** Which places are free, worked out once for each station. */
function mask(solids: readonly Solid[]) {
  let m = masks.get(solids); if (m) return m; const lo: P3 = [-58, -26, -50], hi: P3 = [58, 20, 62], n = lo.map((v, i) => Math.ceil((hi[i] - v) / CELL)) as P3, free = new Uint8Array(n[0] * n[1] * n[2]); let i = 0; for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) free[i++] = gap([lo[0] + (x + 0.5) * CELL, lo[1] + (y + 0.5) * CELL, lo[2] + (z + 0.5) * CELL], solids).d > ROOM ? 1 : 0; m = { lo, n, free }; masks.set(solids, m); return m;
}
/** A free way from one place to another, round everything that stands there, with as few corners as it can. */
export function wayThrough(from: P3, to: P3, solids: readonly Solid[]): P3[] {
  const clear = (a: P3, b: P3, room: number) => { const d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); for (let t = 0; t <= l;) { const g = gap([a[0] + d[0] * t / l, a[1] + d[1] * t / l, a[2] + d[2] * t / l], solids).d; if (g < room) return false; t += Math.max(0.2, g - room); } return true; };
  if (clear(from, to, BODY)) return [[...from], [...to]];
  const { lo, n, free } = mask(solids), at = (i: number): P3 => { const x = i % n[0], y = Math.floor(i / n[0]) % n[1], z = Math.floor(i / n[0] / n[1]); return [lo[0] + (x + 0.5) * CELL, lo[1] + (y + 0.5) * CELL, lo[2] + (z + 0.5) * CELL]; }, near = (p: P3) => { const c = p.map((v, i) => Math.max(0, Math.min(n[i] - 1, Math.floor((v - lo[i]) / CELL)))) as P3; let best = -1, least = Infinity; for (let r = 0; r < 9 && best < 0; r++) for (let z = -r; z <= r; z++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) !== r) continue; const a = c[0] + x, b = c[1] + y, d = c[2] + z; if (a < 0 || b < 0 || d < 0 || a >= n[0] || b >= n[1] || d >= n[2]) continue; const i = a + n[0] * (b + n[1] * d); if (!free[i]) continue; const q = at(i), l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) + (clear(p, q, BODY * 0.8) ? 0 : 50); if (l < least) { least = l; best = i; } } return best; };
  const a = near(from), b = near(to); if (a < 0 || b < 0) return [[...from], [...to]];
  // From the end outwards, ring by ring, until the start is reached.
  const next = new Int32Array(free.length).fill(-1), cost = new Float32Array(free.length).fill(Infinity), rings: number[][] = [[b]]; cost[b] = 0; next[b] = b; for (let r = 0; r < rings.length; r++) for (const i of rings[r] ?? []) { if (cost[i] < r - 1e-3) continue; if (i === a) { r = rings.length; break; } const x = i % n[0], y = Math.floor(i / n[0]) % n[1], z = Math.floor(i / n[0] / n[1]); for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, Z = z + dz; if (X < 0 || Y < 0 || Z < 0 || X >= n[0] || Y >= n[1] || Z >= n[2]) continue; const j = X + n[0] * (Y + n[1] * Z), c = cost[i] + Math.hypot(dx, dy, dz); if (!free[j] || c >= cost[j] - 1e-4) continue; cost[j] = c; next[j] = i; (rings[Math.floor(c)] ??= []).push(j); } }
  if (next[a] < 0) return [[...from], [...to]]; const all: P3[] = [[...from]]; for (let i = a; ; i = next[i]) { all.push(at(i)); if (i === b) break; } all.push([...to]); const out: P3[] = [all[0]]; let i = 0; while (i < all.length - 1) { let j = all.length - 1; while (j > i + 1 && !clear(all[i], all[j], BODY)) j--; out.push(all[j]); i = j; } return out;
}
/** Lets the pack fly along a way. True when you are there and hang still. */
export function follow(f: Float, way: P3[], dt: number, top = 5.2): boolean {
  const { me } = f; while (way.length > 1 && Math.hypot(way[0][0] - me.p[0], way[0][1] - me.p[1], way[0][2] - me.p[2]) < 0.9) way.shift(); const to = way[0], d: P3 = [to[0] - me.p[0], to[1] - me.p[1], to[2] - me.p[2]], l = Math.hypot(...d); let rest = l; for (let i = 1; i < way.length; i++) rest += Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1], way[i][2] - way[i - 1][2]); /* Slower into a corner, and slower still at the end. */ let v = Math.min(top, 0.25 + rest * 0.42); if (way.length > 1) { const e = unit([way[1][0] - to[0], way[1][1] - to[1], way[1][2] - to[2]]); v = Math.min(v, 1.3 + l * (0.55 + 0.6 * Math.max(0, dot(unit(d), e)))); } const u = unit(d); f.step(dt, { x: 0, y: 0, lookX: 0, lookY: 0, run: false, up: false }, [u[0] * v, u[1] * v, u[2] * v]); return way.length === 1 && l < 0.42 && Math.hypot(...me.v) < 0.75;
}

/** Kilometres over the ground, and how far below level the edge of the Earth lies from there. */
export const HIGH = 420, DIP = Math.acos(6371 / (6371 + HIGH));
/** How high the Sun stands over the edge of the Earth. s: the way to it. */
export const heightOfSun = (s: P3): number => Math.asin(Math.max(-1, Math.min(1, s[1]))) + DIP;
/** What is left of the sunshine: k, 0 in the shadow of the Earth. red: how much air it has come through. */
export const shine = (s: P3): { k: number; red: number } => { const h = heightOfSun(s) / D; return { k: S(-0.4, 1.4, h), red: S(7, 0.4, h) }; };
/** The whole way round takes the station 92 minutes. Here time runs faster: a day and a night in four minutes and a half. Radians a second. */
export const turnRate = (s: P3): number => { const h = heightOfSun(s) / D; return (1.28 + 0.75 * S(-6, -16, h) - 0.34 * S(9, 1, Math.abs(h))) * D; };
/** NASA says: 250 °F in the sunshine, minus 250 °F in the shade. */
export const warmthAt = (k: number): number => Math.round(-157 + 278 * k);

/** How the station lies: y away from the Earth, z the way it flies, so that the Sun stands in front of it and sets behind it. Tilted, or its long beam would lie flat in the picture. */
export function stationFrame(up: P3, sun: P3, tilt = 0.75): { x: P3; y: P3; z: P3 } {
  const y = unit(up), side = unit(cross([0, 1, 0], y)), high = cross(y, side); let x = unit([side[0] * Math.cos(tilt) + high[0] * Math.sin(tilt), side[1] * Math.cos(tilt) + high[1] * Math.sin(tilt), side[2] * Math.cos(tilt) + high[2] * Math.sin(tilt)]), z = cross(x, y); if (dot(z, sun) < 0) { x = [-x[0], -x[1], -x[2]]; z = [-z[0], -z[1], -z[2]]; } return { x, y, z };
}
const ground = (lat: number, lon: number): P3 => [Math.cos(lat * D) * Math.cos(lon * D), Math.sin(lat * D), -Math.cos(lat * D) * Math.sin(lon * D)], A = ground(-2, 63), B = ground(33, 88), AXIS = unit(cross(A, B)), CROSS = cross(AXIS, A);
/** What lies straight below after so many seconds: from the Indian Ocean over India to the Himalaya. way and ahead: on the globe itself, to that place and to where you are flying. */
export function groundAt(t: number): { lat: number; lon: number; way: P3; ahead: P3 } { const a = t * 0.235 * D, c = Math.cos(a), s = Math.sin(a), way: P3 = [A[0] * c + CROSS[0] * s, A[1] * c + CROSS[1] * s, A[2] * c + CROSS[2] * s], ahead: P3 = [CROSS[0] * c - A[0] * s, CROSS[1] * c - A[1] * s, CROSS[2] * c - A[2] * s]; return { lat: Math.asin(way[1]) / D, lon: Math.atan2(-way[2], way[0]) / D, way, ahead }; }
