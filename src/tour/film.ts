/**
 * The film that runs while the rocket is being fuelled. One shot without a cut: from the dawn over India back past the Moon, over the rings of Saturn into its shadow,
 * out of our galaxy until every light is a galaxy, and then all the way in again, to a black hole. Here is only where the lens stands and where it looks. Sizes and distances are the real ones; only the speed is not.
 */
export type V3 = [number, number, number];
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], times = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k], dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], size = (a: V3): number => Math.hypot(a[0], a[1], a[2]), unit = (a: V3): V3 => times(a, 1 / (size(a) || 1)), cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a: V3, b: V3, k: number): V3 => add(times(a, 1 - k), b, k), level = (a: V3, n: V3): V3 => unit(add(a, n, -dot(a, n))), RAD = Math.PI / 180;
export const S = (a: number, b: number, x: number): number => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** A smooth line through points that never swings past one of them. */
export function curve(keys: [number, number][], into: (v: number) => number = v => v, back: (v: number) => number = v => v): (t: number) => number {
  const x = keys.map(k => k[0]), y = keys.map(k => into(k[1])), n = x.length, d = x.slice(1).map((_, i) => (y[i + 1] - y[i]) / (x[i + 1] - x[i])), m = x.map((_, i) => (i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : (() => { const a = x[i] - x[i - 1], b = x[i + 1] - x[i], p = 2 * b + a, q = b + 2 * a; return (p + q) / (p / d[i - 1] + q / d[i]); })()));
  return t => { if (t <= x[0]) return back(y[0]); if (t >= x[n - 1]) return back(y[n - 1]); let i = 0; while (t > x[i + 1]) i++; const h = x[i + 1] - x[i], k = (t - x[i]) / h, k2 = k * k, k3 = k2 * k; return back((2 * k3 - 3 * k2 + 1) * y[i] + (k3 - 2 * k2 + k) * h * m[i] + (3 * k2 - 2 * k3) * y[i + 1] + (k3 - k2) * h * m[i + 1]); };
}
const far = (keys: [number, number][]) => curve(keys, Math.log, Math.exp);

/** In radii of the Earth. */
export const AU = 23455, MOON = { r: 0.2727, far: 60.3 }, SATURN = { r: 9.46, far: 225870 }, /** One light year in radii of the Earth. */ LY = 1.48496e9, /** Our Sun lies this far from the middle of the galaxy, in thousands of light years. */ OUT = 26;
/** Which way the lens leaves the Earth for good, and the Sun as seen from the Earth. */
const THETA = 72 * RAD, PHI = -22 * RAD, along = (th: number, ph: number): V3 => [Math.sin(ph) * -Math.sin(th), Math.cos(ph) * Math.sin(th), Math.cos(th)], U = along(THETA, PHI), SUN: V3 = [0, 0, -AU], RINGED = times(U, SATURN.far), AWAY = unit(add(RINGED, SUN, -1));
/** Up at Saturn, as the lens has it there, and to the right. The rings lean towards the Sun by 24 degrees. */
const TOP = level([0, 0, -1], AWAY), SIDE = cross(times(AWAY, -1), TOP); export const RING_POLE = unit(add(add(times(AWAY, -Math.sin(24 * RAD)), TOP, Math.cos(24 * RAD) * Math.cos(13 * RAD)), SIDE, Math.cos(24 * RAD) * Math.sin(13 * RAD)));
/** The galaxy: its pole, the way to its middle, and the third side. */
export const POLE = unit(add(times(AWAY, 0.74), level([-1, 0.3, 0], AWAY), 0.673)), HEART = level([-0.35, 0.3, -1], POLE), THIRD = cross(HEART, POLE);
/** Which place of the Earth lies where: at the edge where the Sun comes up it is Burma, and India is under us, looking east. */
const spot = (lat: number, lon: number): V3 => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD)];
export const GLOBE = (() => { const up = spot(22, 97), west = level(spot(20, 60), up); return { x: cross(up, west), y: up, z: west }; })();

const D = far([[0, 1.18], [2.3, 1.235], [3.5, 1.9], [4.5, 4.6], [5.4, 17], [6.1, 44], [6.7, 59.5], [7.6, 60.35], [8.8, 61.6], [9.3, 65], [9.8, 180], [10.3, 3000], [10.8, 35000], [11.2, 112935]]);
const PAST = curve([[11.2, -11938], [11.7, -900], [12.2, -70], [12.8, -14], [13.6, -5], [14.6, -1.8], [15.6, 0.7], [16.7, 3], [18.2, 6.4], [19.6, 9.2], [20.3, 13], [21.2, 260], [21.9, 1e5]], Math.asinh, Math.sinh), HIGH = curve([[12.2, 3.2], [13.6, 2.2], [14.6, 1.95], [15.6, 1.85], [16.7, 1.16], [18, 0.6], [19.1, 0.24], [19.6, 0.3], [20.3, 1.5], [21.2, 20]]);
const YEARS = far([[21.9, (size(add(RINGED, SUN, -1)) + 1e5 * SATURN.r) / LY], [22.5, 0.6], [23.1, 40], [23.7, 700], [24.5, 8000], [25.5, 52000], [26.6, 125000], [27.6, 260000], [28.6, 760000], [29.6, 1.9e6], [30.4, 2.4e6]]), IN = far([[30.4, 2400], [31.2, 1700], [32, 420], [32.8, 60], [33.5, 9], [34.2, 1.2], [34.8, 0.3]]);
const HOLE = far([[33.6, 1600], [34.6, 160], [35.6, 42], [37, 19], [39, 14], [42, 12.4]]);
/** From here on the lens only circles the black hole, for as long as it is needed. */
export const LENGTH = 41;
/** How fast it is left: into the dark, and out of it on the other side. */
export const LEAVE = 1.5;

export interface Look {
  /** Where it looks, what is up, and how wide: across and high. */ f: V3; up: V3; right: V3; tan: [number, number];
  /** From the lens to the middle of the Earth, the Moon and the Sun, in radii of the Earth. */ earth: V3; moon: V3; sun: V3;
  /** Where the lens stands: seen from the middle of Saturn, in its radii; from our Sun, in light years; from the middle of the galaxy, in thousands of them; and from the black hole, in its radii. */ ringed: V3; years: V3; isle: V3; hole: V3;
  /** How much of each picture is seen, 0 to 1. */ part: { home: number; ring: number; isle: number; deep: number; hole: number };
}
/** Everything about one moment. wide: how much wider than high the picture is. */
export function look(t: number, wide = 16 / 9): Look {
  const high = 0.4142 * (wide < 1.3 ? Math.min(1.85, (1.3 / wide) ** 0.6) : 1), tan: [number, number] = [high * wide, high];
  // The way back from the Earth. At first the Sun stands just over its edge.
  const d = D(t), rho = Math.asin(1 / d), turn = S(1.9, 6, t), th = (rho + (0.35 + 0.9 * S(0, 2.6, t)) * RAD) * (1 - turn) + THETA * turn, c0 = times(along(th, PHI * turn), d);
  const s = PAST(t), h = HIGH(t), tilt = s < 0 ? S(1.4, 3.2, Math.log10(1 - s)) : 0, rel = add(times(unit(mix(AWAY, U, tilt)), s), TOP, h), ly = YEARS(t), late = t > 21.9, eye = late ? add(SUN, AWAY, ly * LY) : t < 11.2 ? c0 : add(RINGED, rel, SATURN.r), home = times(eye, -1);
  // The Moon hangs beside the way, a little to the left and below.
  const toEarth = times(U, -1), r0 = unit(cross(toEarth, [0, 0, -1])), u0 = cross(r0, toEarth), moonAt = add(add(times(U, MOON.far), r0, -0.3 - 0.17 * Math.min(1, wide / 1.78)), u0, -0.27);
  const years = times(AWAY, ly), into = t > 30.4, sunAt = times(HEART, -OUT), k = S(30.4, 33.4, t), isle = into ? times(unit(mix(AWAY, unit(add(POLE, HEART, -0.55)), k)), IN(t)) : add(times(sunAt, 1 - S(29, 30.4, t)), AWAY, ly / 1000);
  const turnHole = 0.5 + (t - 33.6) * 0.045, dip = (7.5 + 3.5 * Math.sin((t - 34) * 0.09)) * RAD, away = HOLE(t), hole: V3 = [Math.sin(turnHole) * Math.cos(dip) * away, Math.sin(dip) * away, Math.cos(turnHole) * Math.cos(dip) * away];
  // Where to look: first beside the Sun, then at the Earth. Behind the Moon the lens tips over backwards, through the whole sky, until Saturn lies ahead; it holds on to Saturn while it flies over it, and so looks back again in the end. Last, to the middle of our galaxy.
  const lift = Math.atan(0.19 * high), dawn: V3 = [0, Math.sin(lift), -Math.cos(lift)], de = unit(home), aim = (to: V3, x: number, y: number, ref: V3): V3 => { const r = unit(cross(to, ref)), u = cross(r, to); return unit(add(add(to, r, -x * tan[0]), u, -y * tan[1])); };
  const refA: V3 = [0, 1, 0], refB: V3 = [0, 0, -1], b = S(2.1, 5.2, t), ref = unit(mix(refA, refB, b)), ofEarth = S(5.4, 7.2, t) * (1 - S(9, 11, t)), atEarth = aim(de, 0.2 * ofEarth, 0.24 * ofEarth, ref), away1 = times(AWAY, -1), over = Math.atan2(-h, s) * (1 - 0.42 * S(15.4, 16.8, t) * (1 - S(17.4, 19.2, t))) * (1 - S(19.8, 21, t)), tip = t < 21.9 ? S(8.6, 13.05, t) * (2 * Math.PI + over) : 0;
  let f = t < 11.6 ? unit(mix(mix(dawn, atEarth, b), away1, S(9, 11.6, t))) : t < 22 ? away1 : unit(mix(away1, unit(times(isle, -1)), S(23.8, 27, t)));
  let up = t < 22 ? ref : refB;
  const right = unit(cross(f, up)); up = cross(right, f); if (tip) [f, up] = [add(times(f, Math.cos(tip)), up, Math.sin(tip)), add(times(up, Math.cos(tip)), f, -Math.sin(tip))];
  const inHole = S(34, 35.3, t);
  return { f, up, right, tan, earth: home, moon: add(moonAt, eye, -1), sun: add(SUN, eye, -1), ringed: rel, years, isle, hole, part: { home: t < 11.3 ? 1 : 0, ring: t >= 11.3 && t < 21.9 ? 1 : 0, isle: S(21.9, 23.4, t) * (1 - inHole), deep: S(26.4, 28.6, t) * (1 - S(31.6, 32.7, t)), hole: inHole } };
}
/** Where a place stands in the picture: -1 to 1 across and up, and whether it is before the lens at all. */
export function onScreen(l: Look, to: V3): { x: number; y: number; ahead: boolean } { const z = dot(to, l.f); return { x: dot(to, l.right) / Math.max(1e-9, z) / l.tan[0], y: dot(to, l.up) / Math.max(1e-9, z) / l.tan[1], ahead: z > 0 }; }

/** Few words: what it is, and how long light needs to come here from home. */
export const WORDS: { at: number; till: number; name: string; note: string; /** How far beside the middle, in a wide picture. */ x?: number }[] = [
  { at: 7.1, till: 9.8, name: 'The Moon', note: '1.3 seconds away at the speed of light', x: 0.42 },
  { at: 16.9, till: 20.2, name: 'Saturn', note: '80 minutes away' },
  { at: 25.2, till: 28.2, name: 'The Milky Way', note: '100,000 years from edge to edge' },
  { at: 28.7, till: 31.6, name: 'Galaxies', note: 'The nearest large one is 2.5 million years away' },
  { at: 36.2, till: 40.4, name: 'A black hole', note: 'Not even light comes back' },
];
export const words = (t: number): { i: number; see: number } => { const i = WORDS.findIndex(w => t >= w.at && t <= w.till); return i < 0 ? { i, see: 0 } : { i, see: S(WORDS[i].at, WORDS[i].at + 0.7, t) * (1 - S(WORDS[i].till - 0.6, WORDS[i].till, t)) }; };
/** How much music there is at each moment. */
export const swell = curve([[0, 0.2], [6, 0.34], [10, 0.4], [14, 0.55], [18.5, 0.78], [22, 0.6], [26, 0.86], [30, 1], [33.5, 0.9], [35, 0.4], [38, 0.3], [41, 0.24]]);
/** What passes close by is felt, low and soft: when, how strong, and how long it takes. */
export const PASS: { at: number; hard: number; long: number }[] = [{ at: 4.4, hard: 0.35, long: 3 }, { at: 7.7, hard: 0.4, long: 2.6 }, { at: 10, hard: 0.6, long: 2.4 }, { at: 13.3, hard: 0.9, long: 4 }, { at: 21.6, hard: 0.7, long: 2.6 }, { at: 33.6, hard: 1, long: 3.4 }];
/** Where a scene is over and nothing would be cut off: behind the Moon, behind Saturn, and among the galaxies. */
export const REST: [number, number][] = [[9.5, 10], [21.1, 21.7], [31.2, 31.7]];
/** When may it end by itself? The first time it is seen whole. After that it only fills the wait, and leaves at the end of a scene. */
export const mayEnd = (t: number, ready: boolean, seenBefore: boolean): boolean => ready && (t >= LENGTH || (seenBefore && REST.some(([a, b]) => t >= a && t <= b)));
/** What the projector has to say to the page: the film covers everything; it begins to leave; all is black; it is over. */
export type Say = 'rolling' | 'leaving' | 'black' | 'gone';
/** The film's own clock. It rolls once the sunrise under it is over and its first picture can be painted, and it leaves through black, so the page can come out of the dark. */
export function projector(o: { /** Seconds before it may begin. */ wait: number; /** Was it seen whole before? */ seen: boolean }) {
  let t = 0, idle = 0, on = false, full = false, out = -1, ready = false, dark = false, over = false;
  return {
    /** The rocket is fuelled. */ ready() { ready = true; }, skip() { if (on && out < 0) out = 0; },
    step(dt: number, painted: boolean): { t: number; see: number; dark: number; say: Say | null } {
      const d = Math.min(Math.max(dt, 0), 0.1); let say: Say | null = null; if (over) return { t, see: 0, dark: 0, say };
      if (!on) { idle += dt; if (idle >= o.wait && painted) { if (ready && o.seen) { over = true; return { t, see: 0, dark: 1, say: 'gone' }; } on = true; } else { if (idle > o.wait + 9) { over = true; say = 'gone'; } return { t, see: 0, dark: 1, say }; } }
      t += d; const see = S(0, 1.3, t); if (!full && see >= 1) { full = true; say = 'rolling'; }
      if (out < 0) { if (full && !say && mayEnd(t, ready, o.seen)) out = 0; else return { t, see, dark: 1, say }; }
      if (out === 0) say = 'leaving'; out += d + 1e-9; const half = LEAVE / 2; if (out >= half && !dark) { dark = true; return { t, see: 1, dark: 0, say: 'black' }; } if (out >= LEAVE) { over = true; return { t, see: 0, dark: 0, say: 'gone' }; }
      return { t, see: dark ? 1 - S(half, LEAVE, out) : 1, dark: dark ? 0 : 1 - S(0, half, out), say };
    },
  };
}
