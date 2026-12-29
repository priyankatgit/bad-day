import type { V3 } from './map';

/** Where the Sun, the Moon and the planets really stand, for any day and any garden on Earth. Everything is worked out on the device: nobody is asked, and nobody is told.
 *  Planets: the elements that NASA's JPL gives for the years 1800 to 2050. Moon, moons of Jupiter, clock of the stars: Jean Meeus, Astronomical Algorithms. Checked against JPL Horizons. */
const D = Math.PI / 180, turn = (x: number) => ((x % 360) + 360) % 360, sin = (x: number) => Math.sin(x * D), cos = (x: number) => Math.cos(x * D), dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (v: readonly number[]): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export type SkyId = 'sun' | 'moon' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune';
type Wanderer = Exclude<SkyId, 'sun' | 'moon'>;
export const SEEN: Wanderer[] = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
export interface SkyBall { /** Right ascension and declination in degrees, for the sky of that day. */ ra: number; dec: number; /** The same as a way to look: x to the spring point, z to the pole of the sky. */ at: V3; /** From the thing itself to the Sun. */ sun: V3; /** How far, in distances of the Sun. */ au: number; /** How bright. Smaller is brighter. */ mag: number; /** How much of its face is lit, 0 to 1. */ lit: number; /** How wide it is in the sky, in degrees. */ size: number }

export const julian = (d: Date): number => d.getTime() / 86400000 + 2440587.5;
const ages = (d: Date) => (julian(d) - 2451545) / 36525, tilt = (T: number) => 23.4392911 - 0.0130042 * T;
/** How far the Earth has turned under the stars, in degrees, for a place so far east. */
export function sidereal(d: Date, east: number): number { const j = julian(d) - 2451545, T = j / 36525; return turn(280.46061837 + 360.98564736629 * j + T * T * (0.000387933 - T / 38710000) + east); }
const way = (ra: number, dec: number): V3 => [cos(dec) * cos(ra), cos(dec) * sin(ra), sin(dec)], angles = (v: V3): [number, number] => [turn(Math.atan2(v[1], v[0]) / D), Math.asin(Math.max(-1, Math.min(1, v[2]))) / D];
/** Degrees between two places in the sky. */
export function apart(ra: number, dec: number, ra2: number, dec2: number): number { const a = way(ra, dec), b = way(ra2, dec2), x = Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]); return Math.atan2(x, dot(a, b)) / D; }

/** The axis of the Earth swings slowly. This turns the sky of the year 2000 into the sky of that day. Nine numbers, row by row. */
export function swing(d: Date): number[] { const T = ages(d), s = 1 / 3600, a = (2306.2181 + (0.30188 + 0.017998 * T) * T) * T * s, z = (2306.2181 + (1.09468 + 0.018203 * T) * T) * T * s, t = (2004.3109 - (0.42665 + 0.041833 * T) * T) * T * s, A = cos(a), B = sin(a), C = cos(z), E = sin(z), F = cos(t), G = sin(t); return [A * F * C - B * E, -B * F * C - A * E, -G * C, A * F * E + B * C, -B * F * E + A * C, -G * E, A * G, -B * G, F]; }
const times = (m: number[], v: readonly number[]): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
export const toDate = (ra: number, dec: number, d: Date): [number, number] => angles(times(swing(d), way(ra, dec)));
/** From the plane of the planets to the plane of the Earth's own equator. */
const lean = (v: V3, e: number): V3 => [v[0], v[1] * cos(e) - v[2] * sin(e), v[1] * sin(e) + v[2] * cos(e)];

/** Size of the path, how long it is drawn out, its slope, where the planet was in 2000, where it is closest, where it crosses. Then what a hundred years change. */
const PATHS: Record<Wanderer | 'earth', number[]> = {
  mercury: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  venus: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  mars: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  jupiter: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
};
/** Seen from the Sun, in the plane of the planets of the year 2000. */
function round(id: Wanderer | 'earth', T: number): V3 {
  const p = PATHS[id], [a, e, i, l, w, n] = [0, 1, 2, 3, 4, 5].map(k => p[k] + p[k + 6] * T), m = turn(l - w) * D; let E = m + e * Math.sin(m); for (let k = 0; k < 9; k++) E -= (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), o = w - n, X = x * cos(o) - y * sin(o), Y = x * sin(o) + y * cos(o); return [X * cos(n) - Y * cos(i) * sin(n), X * sin(n) + Y * cos(i) * cos(n), Y * sin(i)];
}
/** Kilometres from side to side, at the equator. */
const WIDE: Record<SkyId, number> = { sun: 1392000, moon: 3474.8, mercury: 4881, venus: 12104, mars: 6792, jupiter: 142984, saturn: 120536, uranus: 51118, neptune: 49528 }, KM = 149597870.7;
/** Where the axes of the worlds point, in the sky of the year 2000. */
export const POLES: Record<Exclude<SkyId, 'sun'>, [number, number]> = { moon: [270, 66.54], mercury: [281.01, 61.41], venus: [272.76, 67.16], mars: [317.68, 52.89], jupiter: [268.06, 64.5], saturn: [40.59, 83.54], uranus: [257.31, -15.18], neptune: [299.36, 43.46] };
const wide = (id: SkyId, au: number) => 2 * Math.asin(WIDE[id] / 2 / KM / au) / D;

export function planetAt(id: Wanderer, d: Date): SkyBall {
  const T = ages(d), home = round('earth', T); let far = 1, p: V3 = [0, 0, 0], g: V3 = [0, 0, 0]; /* Light takes its time: we see where it was. */ for (let k = 0; k < 3; k++) { p = round(id, T - far * 0.0057755183 / 36525); g = [p[0] - home[0], p[1] - home[1], p[2] - home[2]]; far = Math.hypot(...g); }
  const m = swing(d), e = tilt(0), at = unit(times(m, lean(g, e))), sun = unit(times(m, lean([-p[0], -p[1], -p[2]], e))), r = Math.hypot(...p), c = -dot(at, sun), i = Math.acos(Math.max(-1, Math.min(1, c))) / D, b = 5 * Math.log10(r * far), [ra, dec] = angles(at); let mag = 0;
  if (id === 'mercury') mag = -0.42 + i * (0.038 + i * (-0.000273 + i * 0.000002)); else if (id === 'venus') mag = -4.4 + i * (0.0009 + i * (0.000239 - i * 0.00000065)); else if (id === 'mars') mag = -1.52 + 0.016 * i; else if (id === 'jupiter') mag = -9.4 + 0.005 * i; else if (id === 'uranus') mag = -7.19; else if (id === 'neptune') mag = -6.87; else { const s = Math.abs(dot(way(...POLES.saturn), at)); mag = -8.88 + 0.044 * i - 2.6 * s + 1.25 * s * s; }
  return { ra, dec, at, sun, au: far, mag: mag + b, lit: (1 + c) / 2, size: wide(id, far) };
}
export function sunAt(d: Date): SkyBall { const T = ages(d), h = round('earth', T - 0.0057755183 / 36525), au = Math.hypot(...h), at = unit(times(swing(d), lean([-h[0], -h[1], -h[2]], tilt(0)))), [ra, dec] = angles(at); return { ra, dec, at, sun: [-at[0], -at[1], -at[2]], au, mag: -26.7, lit: 1, size: wide('sun', au) }; }

/** The big swings in the path of the Moon: how often each of the four angles counts, then how much it moves her along (degrees) and away (kilometres). */
const ALONG: number[][] = [[0, 0, 1, 0, 6.288774, -20905.355], [2, 0, -1, 0, 1.274027, -3699.111], [2, 0, 0, 0, 0.658314, -2955.968], [0, 0, 2, 0, 0.213618, -569.925], [0, 1, 0, 0, -0.185116, 48.888], [0, 0, 0, 2, -0.114332, -3.149], [2, 0, -2, 0, 0.058793, 246.158], [2, -1, -1, 0, 0.057066, -152.138], [2, 0, 1, 0, 0.053322, -170.733], [2, -1, 0, 0, 0.045758, -204.586], [0, 1, -1, 0, -0.040923, -129.62], [1, 0, 0, 0, -0.03472, 108.743], [0, 1, 1, 0, -0.030383, 104.755], [2, 0, 0, -2, 0.015327, 10.321], [0, 0, 1, 2, -0.012528, 0], [0, 0, 1, -2, 0.01098, 79.661], [4, 0, -1, 0, 0.010675, -34.782], [0, 0, 3, 0, 0.010034, -23.21], [4, 0, -2, 0, 0.008548, -21.636], [2, 1, -1, 0, -0.007888, 24.208], [2, 1, 0, 0, -0.006766, 30.824], [1, 0, -1, 0, -0.005163, -8.379], [1, 1, 0, 0, 0.004987, -16.675], [2, -1, 1, 0, 0.004036, -12.831]];
const OVER: number[][] = [[0, 0, 0, 1, 5.128122], [0, 0, 1, 1, 0.280602], [0, 0, 1, -1, 0.277693], [2, 0, 0, -1, 0.173237], [2, 0, -1, 1, 0.055413], [2, 0, -1, -1, 0.046271], [2, 0, 0, 1, 0.032573], [0, 0, 2, 1, 0.017198], [2, 0, 1, -1, 0.009266], [0, 0, 2, -1, 0.008822], [2, -1, 0, -1, 0.008216], [2, 0, -2, -1, 0.004324], [2, 0, 1, 1, 0.0042]];
export function moonAt(d: Date): SkyBall {
  const T = ages(d), L = 218.3164477 + 481267.88123421 * T, a = [297.8501921 + 445267.1114034 * T, 357.5291092 + 35999.0502909 * T, 134.9633964 + 477198.8675055 * T, 93.272095 + 483202.0175233 * T], E = 1 - 0.002516 * T; let l = L, b = 0, r = 385000.56; for (const t of ALONG) { const q = t[0] * a[0] + t[1] * a[1] + t[2] * a[2] + t[3] * a[3], k = t[1] ? E : 1; l += t[4] * k * sin(q); r += t[5] * k * cos(q); } for (const t of OVER) b += t[4] * (t[1] ? E : 1) * sin(t[0] * a[0] + t[1] * a[1] + t[2] * a[2] + t[3] * a[3]);
  const at = lean([cos(b) * cos(l), cos(b) * sin(l), sin(b)], tilt(T)), s = sunAt(d), au = r / KM, sun = unit([s.at[0] * s.au - at[0] * au, s.at[1] * s.au - at[1] * au, s.at[2] * s.au - at[2] * au]), c = -dot(at, sun), i = Math.acos(Math.max(-1, Math.min(1, c))) / D, [ra, dec] = angles(at); return { ra, dec, at, sun, au, mag: -12.73 + 0.026 * i + 4e-9 * i ** 4, lit: (1 + c) / 2, size: wide('moon', au) };
}
export const ballAt = (id: SkyId, d: Date): SkyBall => (id === 'sun' ? sunAt(d) : id === 'moon' ? moonAt(d) : planetAt(id, d));

export interface Stand { /** Degrees over the horizon. */ up: number; /** Degrees from north over east. */ round: number }
/** Near the ground the air bends the light: what stands low looks higher than it is. */
const bend = (up: number) => (up < -1.2 ? 0 : 1.02 / Math.tan((up + 10.3 / (up + 5.11)) * D) / 60);
export function horizon(ra: number, dec: number, d: Date, lat: number, lon: number, air = true): Stand { const h = sidereal(d, lon) - ra, up = Math.asin(Math.max(-1, Math.min(1, sin(dec) * sin(lat) + cos(dec) * cos(lat) * cos(h)))) / D; return { up: air ? up + Math.max(0, bend(up)) : up, round: turn(Math.atan2(-cos(dec) * sin(h), sin(dec) * cos(lat) - cos(dec) * cos(h) * sin(lat)) / D) }; }
/** Where a thing stands for you. The Moon is so close that she looks lower from the ground than from the middle of the Earth. */
export function stand(b: SkyBall, d: Date, lat: number, lon: number, air = true): Stand { const s = horizon(b.ra, b.dec, d, lat, lon, false), near = Math.asin(6378.14 / KM / b.au) / D, up = s.up - near * cos(s.up); return { up: air ? up + Math.max(0, bend(up)) : up, round: s.round }; }
/** Turns the sky of that day into the sky over your garden: x to the east, y up, z to the south. Nine numbers, row by row. */
export function skyTurn(d: Date, lat: number, lon: number): number[] { const t = sidereal(d, lon), s = sin(t), c = cos(t), S = sin(lat), C = cos(lat); return [-s, c, 0, c * C, s * C, S, c * S, s * S, -C]; }
/** When it comes up and goes down within so many hours. edge: how high the middle of it stands then, in degrees, without the air. */
export function rise(where: (d: Date) => SkyBall, from: Date, hours: number, lat: number, lon: number, edge = -0.57): { up: Date | null; down: Date | null; always: boolean } {
  const f = (t: number) => { const d = new Date(t); return stand(where(d), d, lat, lon, false).up - edge; }, step = 12e5, end = from.getTime() + hours * 36e5; let up: Date | null = null, down: Date | null = null, a = from.getTime(), fa = f(a); const first = fa > 0;
  while (a < end && (!up || !down)) { const b = Math.min(end, a + step), fb = f(b); if (fa > 0 !== fb > 0) { let x = a, y = b; for (let i = 0; i < 12; i++) { const m = (x + y) / 2; if (f(m) > 0 === fa > 0) x = m; else y = m; } const t = new Date((x + y) / 2); if (fb > 0) up ??= t; else down ??= t; } a = b; fa = fb; } return { up, down, always: !up && !down && first };
}

export interface Moonlet { name: string; /** How far beside Jupiter, to the west, and how far in front of it, in halves of its width. */ west: number; near: number; /** The same for how far over its equator we look. */ tall: number }
/** The four that Galileo saw in 1610, where they are now. */
export function moonsOf(d: Date): Moonlet[] {
  const n = julian(d) - 2451545, V = 172.74 + 0.00111588 * n, M = 357.529 + 0.9856003 * n, N = 20.02 + 0.0830853 * n + 0.329 * sin(V), J = 66.115 + 0.9025179 * n - 0.329 * sin(V), A = 1.915 * sin(M) + 0.02 * sin(2 * M), B = 5.555 * sin(N) + 0.168 * sin(2 * N), K = J + A - B, R = 1.00014 - 0.01671 * cos(M) - 0.00014 * cos(2 * M), r = 5.20872 - 0.25208 * cos(N) - 0.00611 * cos(2 * N), far = Math.sqrt(r * r + R * R - 2 * r * R * cos(K)), p = Math.asin(R / far * sin(K)) / D, L = 34.35 + 0.083091 * n + 0.329 * sin(V) + B, Ds = 3.12 * sin(L + 42.8), De = Ds - 2.22 * sin(p) * cos(L + 22) - 1.3 * (r - far) / far * sin(L - 100.5), q = n - far / 173;
  const u = [163.8069 + 203.4058646 * q, 358.414 + 101.2916335 * q, 5.7176 + 50.234518 * q, 224.8092 + 21.48798 * q].map(x => x + p - B), G = 331.18 + 50.310482 * q, H = 87.45 + 21.569231 * q, a = [u[0] + 0.473 * sin(2 * (u[0] - u[1])), u[1] + 1.065 * sin(2 * (u[1] - u[2])), u[2] + 0.165 * sin(G), u[3] + 0.843 * sin(H)], l = [5.9057 - 0.0244 * cos(2 * (u[0] - u[1])), 9.3966 - 0.0882 * cos(2 * (u[1] - u[2])), 14.9883 - 0.0216 * cos(G), 26.3627 - 0.1939 * cos(H)];
  return ['Io', 'Europa', 'Ganymede', 'Callisto'].map((name, i) => ({ name, west: l[i] * sin(a[i]), near: l[i] * cos(a[i]), tall: -l[i] * cos(a[i]) * sin(De) }));
}
