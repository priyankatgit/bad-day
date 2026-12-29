import { gap, type P3, type Solid } from './eva';
import type { Thing } from './outing';
import { steps } from './tremor';
import { BELT } from './run';
import { HOVER, TAP, type Water } from './water';

/** Inside the station: the rooms, how you float through them, and what they have to tell. Pure numbers, in metres, seen from the station like everything outside: x along its long beam, y away from the Earth, z the way it flies. */
export type RoomId = 'cupola' | 'table' | 'lab' | 'sleep' | 'garden';
/** Half as wide and high as the way through, and how much of each corner is cut off for lamps and cables. */
export const HALF = 1.06, CUT = 0.26, MID = -4.2, /** The way through a door. */ DOOR = 0.62, /** So much room your head needs. */ HEAD = 0.28;
export interface Room { name: string; sub: string; c: P3; h: P3; /** Which way it is long: 0 x, 1 y, 2 z. */ axis: 0 | 1 | 2 }
export const ROOMS: Record<RoomId, Room> = {
  sleep: { name: 'Where they sleep', sub: 'Quietly now, everybody is in bed', c: [0, MID, 9], h: [HALF, HALF, 3], axis: 2 },
  lab: { name: 'The laboratory', sub: 'Work on all four walls', c: [0, MID, 1.3], h: [HALF, HALF, 4.1], axis: 2 },
  garden: { name: 'The garden', sub: 'The only green for 400 kilometres', c: [5.55, MID, 9.6], h: [3.15, HALF, HALF], axis: 0 },
  table: { name: 'The table', sub: 'Where they all come together', c: [0, MID, -5.8], h: [HALF, HALF, 2.4], axis: 2 },
  cupola: { name: 'The Cupola', sub: 'Seven windows, and the whole Earth', c: [0, -9.8, -5.6], h: [1, 1, 1], axis: 1 },
};
/** The windows of the Cupola: how wide at the top and at the bottom, how high these are, and where its middle lies. The same as on the hull. */
export const PANES = { rim: 1.45, foot: 0.92, y1: -9.72, y2: -10.82, z: -5.6, edge: 0.1, round: 0.4 } as const;
/** The round window in the floor of the laboratory. */
export const PORT = { x: 0, z: 1.88, r: 0.255, wide: 0.46, deep: 1.1 } as const;

type Open = { c: P3; h: P3; axis: 0 | 1 | 2; cut: number } | { at: P3; r: number };
const tube = (c: P3, h: P3, axis: 0 | 1 | 2, cut = CUT): Open => ({ c, h, axis, cut }), SHAFT = { x: 0.95, y0: -5.9, y1: -9.46 };
/** Where there is air: rooms, doors, the shaft down to the windows, and the round house of glass. */
const OPEN: Open[] = [
  ...(['sleep', 'lab', 'garden', 'table'] as const).map(id => tube(ROOMS[id].c, ROOMS[id].h, ROOMS[id].axis)),
  tube([0, MID, 5.7], [DOOR, DOOR, 1], 2, 0.1), tube([0, MID, -3.1], [DOOR, DOOR, 1], 2, 0.1), tube([1.73, MID, 9.6], [1.25, DOOR, DOOR], 0, 0.1), tube([0, -5.58, -5.6], [DOOR, 0.95, DOOR], 1, 0.1),
  tube([0, (SHAFT.y0 + SHAFT.y1) / 2, -5.6], [SHAFT.x, (SHAFT.y0 - SHAFT.y1) / 2, SHAFT.x], 1, 0.4), { at: ROOMS.cupola.c, r: 1 },
];
const DOORS: { c: P3; axis: 0 | 1 | 2 }[] = [{ c: [0, MID, 5.7], axis: 2 }, { c: [0, MID, -3.1], axis: 2 }, { c: [1.73, MID, 9.6], axis: 0 }, { c: [0, -5.58, -5.6], axis: 1 }];
/** What stands in the way: the table. */
export const THINGS: Solid[] = [{ c: [0.44, -4.66, -7.05], h: [0.6, 0.05, 0.45] }];

/** How much room there is round a place, below 0 in a wall, and which way leads away from the nearest one. */
export function clear(p: P3, things: readonly Solid[] = THINGS): { d: number; n: P3 } {
  let d = -Infinity, n: P3 = [0, 1, 0];
  for (const o of OPEN) {
    if ('r' in o) { const x = o.at[0] - p[0], y = o.at[1] - p[1], z = o.at[2] - p[2], l = Math.hypot(x, y, z), k = o.r - l; if (k > d) { d = k; n = l > 1e-6 ? [x / l, y / l, z / l] : [0, 1, 0]; } continue; }
    const q = [p[0] - o.c[0], p[1] - o.c[1], p[2] - o.c[2]], i = (o.axis + 1) % 3, j = (o.axis + 2) % 3, slant = (o.h[i] + o.h[j] - o.cut - Math.abs(q[i]) - Math.abs(q[j])) / Math.SQRT2; let k = slant, m = -1; for (let a = 0; a < 3; a++) { const v = o.h[a] - Math.abs(q[a]); if (v < k) { k = v; m = a; } }
    if (k > d) { d = k; n = [0, 0, 0]; if (m >= 0) n[m] = -Math.sign(q[m]) || 1; else { n[i] = -(Math.sign(q[i]) || 1) / Math.SQRT2; n[j] = -(Math.sign(q[j]) || 1) / Math.SQRT2; } }
  }
  if (things.length) { const g = gap(p, things); if (g.d < d) return g; } return { d, n };
}
export const roomAt = (p: P3): RoomId => (p[1] < -5.3 ? 'cupola' : p[2] > 5.7 ? (p[0] > 1.2 ? 'garden' : 'sleep') : p[2] > -3.1 ? 'lab' : 'table');
/** Is the way from the eye free? */
export function seesInside(eye: P3, at: P3, size: number): boolean { const l = Math.hypot(at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]), end = l - size - 0.08; for (let s = 0.1; s < end; s += 0.12) if (clear([eye[0] + (at[0] - eye[0]) * s / l, eye[1] + (at[1] - eye[1]) * s / l, eye[2] + (at[2] - eye[2]) * s / l], []).d < -0.02) return false; return true; }

const S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TOP = 1.15, FAST = 2.1, PULL = 1.5, HASTE = 2.6, AIR = 0.3, TURN = 1.8;
export interface DriftHands { x: number; y: number; lookX: number; lookY: number; run: boolean; up: boolean }
export interface Drifter { p: P3; v: P3; /** Seen from your own up and down, which may be the other way round. */ yaw: number; pitch: number; /** Your head points to the Earth. */ over: boolean; /** How far you still have to turn, in radians. */ roll: number; /** How hard you touched something, or 0. */ bump: number; /** A hand has just found a rail. */ hand: boolean; /** Which hand pulls: -1 to 1. */ sway: number }
/** The way you look, whichever way up you are. */
export function lookOf(m: Pick<Drifter, 'yaw' | 'pitch' | 'over'>): P3 { const c = Math.cos(m.pitch), k = m.over ? -1 : 1; return [Math.sin(m.yaw) * c * k, Math.sin(m.pitch) * k, -Math.cos(m.yaw) * c]; }

/** Nobody walks up here. You pull yourself along, hand over hand, and glide on when you let go. Your hands brake you before a wall, and find the middle of a door by themselves. */
export function createDrift(from: P3, things: readonly Solid[] = THINGS) {
  const me: Drifter = { p: [...from], v: [0, 0, 0], yaw: 0, pitch: 0, over: false, roll: 0, bump: 0, hand: false, sway: 0 }; let touching = false, pull = 0, side = 1, effort = 0, rollFrom = 0, rollT = 1;
  const one = (want: P3, on: boolean, push: number, led: boolean, H: number) => {
    const { p, v } = me; if (on) { const dx = want[0] - v[0], dy = want[1] - v[1], dz = want[2] - v[2], l = Math.hypot(dx, dy, dz), k = l > push * H ? push * H / l : 1; v[0] += dx * k; v[1] += dy * k; v[2] += dz * k; } else { const k = Math.exp(-H * (AIR + 1.2 * S(0.12, 0, Math.hypot(...v)))); v[0] *= k; v[1] *= k; v[2] *= k; }
    if (!led) for (const o of DOORS) { const a = o.axis, i = (a + 1) % 3, j = (a + 2) % 3, s = p[a] - o.c[a], to = Math.abs(s) < 0.6 ? Math.abs(v[a]) : -Math.sign(s) * v[a], li = p[i] - o.c[i], lj = p[j] - o.c[j]; if (Math.abs(s) > 1.9 || to < 0.12 || Math.hypot(li, lj) > 1.35 || to < 0.55 * Math.hypot(v[i], v[j])) continue; const k = Math.min(1, H * 5 * S(1.9, 0.9, Math.abs(s))), w = 1.5 + 1.6 * to; v[i] += (-li * w - v[i]) * k; v[j] += (-lj * w - v[j]) * k; }
    // Your hands reach the wall before you do.
    const g = clear(p, things), in1 = -(v[0] * g.n[0] + v[1] * g.n[1] + v[2] * g.n[2]), may = 0.2 + Math.max(0, g.d - HEAD) * 1.9; if (in1 > may) { const c = in1 - may; for (let i = 0; i < 3; i++) v[i] += g.n[i] * c; }
    for (let i = 0; i < 3; i++) p[i] += v[i] * H;
    let hit = false; for (let n = 0; n < 5; n++) { const q = clear(p, things); if (q.d >= HEAD) break; const c = HEAD - q.d; for (let i = 0; i < 3; i++) p[i] += q.n[i] * c; const k = -(v[0] * q.n[0] + v[1] * q.n[1] + v[2] * q.n[2]); if (k > 0) { if (!touching && k > 0.1) me.bump = Math.max(me.bump, Math.min(1, k / 0.6)); for (let i = 0; i < 3; i++) v[i] += q.n[i] * k * 1.12; } hit = true; } if (hit) touching = true; else if (touching && clear(p, things).d > HEAD + 0.25) touching = false;
  };
  return { me,
    /** Head over heels. Your eyes stay where they are, only the room turns. */
    turn() { me.over = !me.over; me.yaw = -me.yaw; me.pitch = -me.pitch; rollFrom = me.roll > 0.01 ? me.roll - Math.PI : me.roll + Math.PI; rollT = 0; me.roll = rollFrom; },
    /** hold: a speed to keep, for the ways that need no hands. */
    step(dt: number, h: DriftHands, hold?: P3) {
      me.yaw += h.lookX; me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch + h.lookY)); me.bump = 0; me.hand = false; if (rollT < 1) { rollT = Math.min(1, rollT + dt / TURN); me.roll = rollFrom * (1 - S(0, 1, rollT)); }
      const c = Math.cos(me.pitch), s = Math.sin(me.pitch), sy = Math.sin(me.yaw), cy = Math.cos(me.yaw), up = h.up ? 1 : 0, f = me.over ? -1 : 1; let d: P3 = [(sy * c * h.y + cy * h.x - sy * s * up) * f, (s * h.y + c * up) * f, -cy * c * h.y + sy * h.x + cy * s * up]; const l = Math.hypot(...d), on = !!hold || l > 0.06; if (l > 1) d = [d[0] / l, d[1] / l, d[2] / l];
      if (on) { const was = pull; pull = (pull + dt / (h.run || (hold && Math.hypot(...hold) > 1.7) ? 0.95 : 1.3)) % 1; if (pull < was) side = -side; if ((was < 0.12 && pull >= 0.12) || effort === 0) me.hand = true; effort = Math.min(1, effort + dt * 2); } else effort = Math.max(0, effort - dt * 1.4); me.sway += (side * effort * Math.sin(pull * Math.PI) - me.sway) * Math.min(1, dt * 5);
      const top = (h.run ? FAST : TOP) * (0.84 + 0.26 * Math.sin(pull * Math.PI) ** 2), want: P3 = hold ?? [d[0] * top, d[1] * top, d[2] * top], time = Math.min(dt, 0.25), n = steps(time, 1 / 120); if (time > 0) for (let i = 0; i < n; i++) one(want, on, hold || h.run ? HASTE : PULL, !!hold, time / n);
    } };
}
export type Drift = ReturnType<typeof createDrift>;

const ORDER: RoomId[] = ['cupola', 'table', 'lab', 'sleep', 'garden'], /** The corners of the way from each room into the next. */ WAYS: P3[][] = [[[0, -7, -5.6], [0, -5.6, -5.6], [0, -4.3, -5.6]], [[0, MID, -4.1], [0, MID, -2.1]], [[0, MID, 4.7], [0, MID, 6.7]], [[0, MID, 9.6], [1.73, MID, 9.6], [3.1, MID, 9.6]]];
/** The way from one place to another, through all the doors between them. */
export function wayInside(from: P3, to: P3): P3[] {
  const a = ORDER.indexOf(roomAt(from)), b = ORDER.indexOf(roomAt(to)), all: P3[] = [[...from]]; if (a < b) for (let i = a; i < b; i++) all.push(...WAYS[i].map(p => [...p] as P3)); else for (let i = a - 1; i >= b; i--) all.push(...[...WAYS[i]].reverse().map(p => [...p] as P3)); all.push([...to]);
  const free = (p: P3, q: P3) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); for (let s = 0; s <= l; s += 0.08) if (clear([p[0] + (q[0] - p[0]) * s / l, p[1] + (q[1] - p[1]) * s / l, p[2] + (q[2] - p[2]) * s / l]).d < HEAD + 0.05) return false; return true; };
  const out: P3[] = [all[0]]; let i = 0; while (i < all.length - 1) { let j = Math.min(all.length - 1, i + 6); while (j > i + 1 && !free(all[i], all[j])) j--; out.push(all[j]); i = j; } return out;
}
/** Takes you along a way without hands. True when you are there and nearly still. */
export function followIn(f: Drift, way: P3[], dt: number, top = TOP): boolean {
  const { me } = f, dist = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); while (way.length > 1 && dist(way[0], me.p) < 0.34) way.shift(); const to = way[0], l = dist(to, me.p) || 1e-6, u: P3 = [(to[0] - me.p[0]) / l, (to[1] - me.p[1]) / l, (to[2] - me.p[2]) / l]; let rest = l; for (let i = 1; i < way.length; i++) rest += dist(way[i], way[i - 1]);
  let v = Math.min(top, 0.12 + rest * 0.8); if (way.length > 1) { const m = dist(way[1], to) || 1, k = Math.max(0, (u[0] * (way[1][0] - to[0]) + u[1] * (way[1][1] - to[1]) + u[2] * (way[1][2] - to[2])) / m); v = Math.min(v, 0.45 + l * 1.5 + top * k); } f.step(dt, { x: 0, y: 0, lookX: 0, lookY: 0, run: false, up: false }, [u[0] * v, u[1] * v, u[2] * v]); return way.length === 1 && l < 0.3 && Math.hypot(...me.v) < 0.45;
}

/** What your hand can do here: the bell, the tap, the water that already floats about, or the belt to run on. Always the one you look at. */
export function reach(me: Pick<Drifter, 'p' | 'yaw' | 'pitch' | 'over'>, water: Pick<Water, 'state' | 'p'>): '' | 'bell' | 'tap' | 'ball' | 'run' {
  const room = roomAt(me.p), look = lookOf(me); let best: '' | 'bell' | 'tap' | 'ball' | 'run' = '', most = 0.5;
  for (const [id, at, far] of room === 'garden' ? [['run', BELT, 1.5] as ['run', P3, number]] : room !== 'table' ? [] : [['bell', [-0.9, -3.85, -4.3], 1.35], ['tap', TAP, 1.45], ['ball', water.p, 1.3]] as ['bell' | 'tap' | 'ball', P3, number][]) { if (id === 'tap' ? water.state !== 'none' : id === 'ball' && water.state !== 'free') continue; const x = at[0] - me.p[0], y = at[1] - me.p[1], z = at[2] - me.p[2], l = Math.hypot(x, y, z) || 1, k = (look[0] * x + look[1] * y + look[2] * z) / l + (id === 'ball' ? 0.05 : 0); if (l < far && k > most) { most = k; best = id; } } return best;
}
/** Where you come up from the glass, and where you look then: into the laboratory. */
export const START: P3 = [0, -4.25, -5.6];
/** What the rooms have to tell. Everything is checked; the sources stand in the notes on the tour. */
export const INSIDE: Thing[] = [
  { id: 'bell', name: 'The bell', story: 'Like every ship, this one has a bell. It rings for all who come and for all who leave.', at: [-0.9, -3.85, -4.3], size: 0.17, stand: [0, -4.1, -4.4], near: 2 },
  { id: 'water', name: 'The tap', story: '98 of 100 drops are used again, even breath and sweat. Yesterday’s coffee is tomorrow’s coffee.', at: [1.06, -4.1, -4.3], size: 0.3, stand: [0, -4.2, -4.3], near: 1.9 },
  { id: 'ball', name: 'A ball of water', story: 'Nothing pulls it down, so its own skin makes it round. Look through it: the room hangs upside down.', at: HOVER, size: 0.1, stand: [0, -4.1, -4.35], near: 1.7 },
  { id: 'table', name: 'Dinner', story: 'Crumbs would float into every machine. So nobody has bread here. They roll their food in tortillas.', at: [0.45, -4.6, -7], size: 0.36, stand: [-0.35, -4.1, -6.3], near: 2 },
  { id: 'flame', name: 'A round flame', story: 'Fire burns as a ball here. Hot air does not rise, so a flame does not know which way is up.', at: [1.2, -4.2, 0.72], size: 0.34, stand: [0.1, -4.2, 0.72], near: 2.1 },
  { id: 'port', name: 'A window in the floor', story: 'Half a metre of the finest glass, made for cameras. Below it the Earth goes by at almost eight kilometres a second.', at: [0, -5.45, 1.88], size: 0.34, stand: [0, -4.5, 1.88], near: 1.9 },
  { id: 'lamps', name: 'Evening light', story: 'The Sun rises 16 times a day here. So the lamps say when it is evening: warm and dim, and the body gets tired.', at: [0.88, -3.38, 3.62], size: 0.24, stand: [0, -4.2, 3], near: 2.2 },
  { id: 'bed', name: 'A bed on the wall', story: 'Small as a telephone booth, and the sleeping bag is tied to the wall. A fan keeps fresh air at your face.', at: [1.4, -4.2, 7.2], size: 0.5, stand: [0, -4.2, 7.2], near: 2.2 },
  { id: 'garden', name: 'The garden', story: 'Lettuce, cabbage and even flowers grow here. Leaves drink red and blue light, so their lamps shine pink.', at: [5.55, -4.15, 8.5], size: 0.5, stand: [5.55, -4.2, 9.8], near: 2.2 },
  { id: 'sport', name: 'Sport on the wall', story: 'Rubber ropes pull you onto the belt, two hours of sport every day. Without it, muscles and bones would waste away.', at: BELT, size: 0.4, stand: [4.9, -4.2, 9.5], near: 1.8 },
  { id: 'marathon', name: '42 kilometres', story: 'In 2007 Sunita Williams ran the Boston Marathon up here, in about 4 hours and 24 minutes. The Earth went by almost three times.', at: [4.05, -3.72, 10.6], size: 0.16, stand: [4.2, -4, 9.6], near: 1.6 },
  { id: 'glass', name: 'The great window', story: 'The round pane is 80 centimetres across. No larger window has ever flown in space.', at: [0, -10.82, -5.6], size: 0.4, stand: [0, -9.75, -5.6], near: 1.7 },
];
/** Where you are led while you lean back, what you look at there, and for how long. */
export const TOUR: { p: P3; look: P3; stay: number; what?: 'bell' | 'water' | 'run' }[] = [
  { p: [-0.05, -4.15, -4.55], look: [-0.9, -3.85, -4.3], stay: 5, what: 'bell' },
  { p: [0.16, -4, -5.32], look: HOVER, stay: 19, what: 'water' },
  { p: [-0.15, -4.2, 0.6], look: [1.2, -4.22, 0.72], stay: 8 },
  { p: [0, -4.5, 1.7], look: [0, -5.5, 1.92], stay: 8 },
  { p: [-0.35, -4.15, 6.95], look: [1.4, -4.25, 7.25], stay: 8 },
  { p: [5.1, -4.15, 9.95], look: [5.6, -4.2, 8.5], stay: 8 },
  { p: [4.9, -4.2, 9.5], look: BELT, stay: 24, what: 'run' },
  { p: [-0.4, -4, -6.2], look: [0.45, -4.6, -7], stay: 7 },
  { p: [0, -9.9, -5.65], look: [0, -12.2, -2.2], stay: 40 },
];

const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
/** The slanted windows, from their upper edge to their lower one: r out, y down. */
export const SLANT = (() => { const r1 = PANES.rim * C30, r2 = PANES.foot * C30, l = Math.hypot(r1 - r2, PANES.y1 - PANES.y2); return { r1, w1: PANES.rim * S30, w2: PANES.foot * S30, long: l, tr: (r2 - r1) / l, ty: (PANES.y2 - PANES.y1) / l }; })();
/** Does the light of the Sun reach this place through one of the seven windows? The same rule as in the picture. */
export function sunThrough(at: P3, s: P3): boolean {
  let x = at[0], y = at[1], z = at[2] - PANES.z; const { r1, w1, w2, long, tr, ty } = SLANT, within = (level: number, r: number) => { if (y <= level) return true; if (s[1] > -1e-4) return false; const t = (level - y) / s[1]; return Math.hypot(x + s[0] * t, z + s[2] * t) < r; };
  if (!within(-9.3, SHAFT.x) || !within(PANES.y1, 1.22)) return false; if (y > PANES.y1) { const t = (PANES.y1 - y) / s[1]; x += s[0] * t; y = PANES.y1; z += s[2] * t; }
  let best = Infinity, win = -2; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, nx = Math.sin(a) * -ty, nz = Math.cos(a) * -ty, ny = tr, v = nx * s[0] + ny * s[1] + nz * s[2]; if (v < 1e-5) continue; const t = (r1 * -ty + PANES.y1 * tr - nx * x - ny * y - nz * z) / v; if (t < best) { best = t; win = i; } }
  if (s[1] < -1e-5) { const t = (PANES.y2 - y) / s[1]; if (t < best) { best = t; win = -1; } } if (win === -2 || best < 0) return false; const qx = x + s[0] * best, qy = y + s[1] * best, qz = z + s[2] * best; if (win < 0) return Math.hypot(qx, qz) < PANES.round;
  const a = win * Math.PI / 3, u = Math.abs(qx * Math.cos(a) - qz * Math.sin(a)), v = (qx * Math.sin(a) + qz * Math.cos(a) - r1) * tr + (qy - PANES.y1) * ty; return v > PANES.edge && v < long - PANES.edge && u < w1 + (w2 - w1) * v / long - PANES.edge;
}

/** Where the lens waits under the station, while the ship goes to its place. */
export const PERCH: P3 = [-4, -20, -20];
/** From there it goes up through the round pane and the shaft, to where you begin. Measured in metres along the way. */
export const RAIL = (() => {
  const c: P3[] = [PERCH, [-2.5, -19.6, -13], [-0.55, -17.4, -7.3], [0, -14.4, -5.62], [0, -12.4, -5.6], [0, -10.8, -5.6], [0, -8, -5.6], [0, -5.7, -5.6], START], pts: P3[] = [], far: number[] = [0], N = 24, at = (i: number) => c[Math.max(0, Math.min(c.length - 1, i))];
  for (let i = 0; i < c.length - 1; i++) for (let k = 0; k < N; k++) { const t = k / N, [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; pts.push([0, 1, 2].map(j => 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t ** 3)) as unknown as P3); } pts.push([...START]);
  for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  return { long: far[far.length - 1], /** How far along the glass is. */ glass: far[5 * N], at(s: number): P3 { if (s <= 0) return [...PERCH]; let i = 1; while (i < far.length - 1 && far[i] < s) i++; const k = Math.min(1, (s - far[i - 1]) / (far[i] - far[i - 1] || 1)); return [0, 1, 2].map(j => pts[i - 1][j] + (pts[i][j] - pts[i - 1][j]) * k) as unknown as P3; } };
})();
/** Which way the lens looks there: at the light in the windows, then straight up, and level again when it comes up through the floor. */
export function lensLook(p: P3): { yaw: number; pitch: number } { const up = -9.4 - p[1], ahead = Math.max(0, PANES.z - p[2]), low = p[1] < -11 ? Math.atan2(up, ahead) : Math.PI / 2; return { yaw: Math.PI - Math.atan2(-p[0], ahead + 4), pitch: Math.min(1.5605, low) * (1 - S(-8.6, -4.5, p[1])) }; }
/** rest: how far it still is. */
export const railSpeed = (rest: number): number => Math.min(7, 0.3 + 0.36 * rest);
