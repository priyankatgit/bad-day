import type { V3 } from './map';
import { BAR } from './theme';

/**
 * The life of a star, from a cold cloud to what is left of it. How much gas it begins with decides everything else.
 * Everything here is counted in bars of music, so that the picture and the sound share one clock.
 */
export type Fate = 'ember' | 'dwarf' | 'pulsar' | 'hole';
export const FATES: readonly Fate[] = ['ember', 'dwarf', 'pulsar', 'hole'];
export type Chapter = 'fall' | 'hush' | 'light' | 'young' | 'shine' | 'alone' | 'swell' | 'shed' | 'layers' | 'still' | 'burst' | 'shell' | 'fade' | 'rest';
export const CHAPTERS: readonly Chapter[] = ['fall', 'hush', 'light', 'young', 'shine', 'alone', 'swell', 'shed', 'layers', 'still', 'burst', 'shell', 'fade', 'rest'];
/** Stars lighter than half a Sun never swell. From eight Suns on they blow up, and from about twenty on nothing can hold what is left. */
export const fateOf = (mass: number): Fate => (mass < 0.5 ? 'ember' : mass < 8 ? 'dwarf' : mass < 20 ? 'pulsar' : 'hole');
/** What you can gather. more: what the button for the next one says. */
export const GAS: { mass: number; gas: string; more: string }[] = [{ mass: 1, gas: 'As much as our Sun', more: 'More gas' }, { mass: 12, gas: 'Twelve Suns', more: 'Still more gas' }, { mass: 40, gas: 'Forty Suns', more: 'Much less gas' }, { mass: 0.1, gas: 'A tenth of our Sun', more: 'More gas' }];
/** Mass and years of light, both from the smallest to the largest. Between them a straight line on a scale of powers. */
const LASTS: [number, number][] = [[0.08, 1.2e13], [0.1, 6e12], [0.25, 1e12], [0.5, 1.2e11], [1, 1e10], [2, 1.2e9], [5, 9.5e7], [12, 1.7e7], [25, 7e6], [40, 4.8e6], [100, 3e6]];
export function lastOf(mass: number): number { let i = 1; while (i < LASTS.length - 1 && mass > LASTS[i][0]) i++; const [a, x] = LASTS[i - 1], [b, y] = LASTS[i], k = Math.log(mass / a) / Math.log(b / a); return x * (y / x) ** k; }

export const PLAN: Record<Fate, [Chapter, number][]> = {
  ember: [['fall', 8], ['hush', 1], ['light', 3], ['shine', 8], ['alone', 10], ['fade', 6], ['rest', 6]],
  dwarf: [['fall', 8], ['hush', 1], ['light', 3], ['young', 5], ['shine', 10], ['swell', 9], ['shed', 1], ['shell', 8], ['rest', 8]],
  pulsar: [['fall', 6], ['hush', 1], ['light', 3], ['shine', 6], ['swell', 7], ['layers', 6], ['still', 1], ['burst', 4], ['shell', 8], ['rest', 8]],
  hole: [['fall', 6], ['hush', 1], ['light', 3], ['shine', 6], ['swell', 7], ['layers', 6], ['still', 1], ['burst', 4], ['shell', 8], ['rest', 8]],
};
export const barsOf = (f: Fate): number => PLAN[f].reduce((s, x) => s + x[1], 0), longOf = (f: Fate): number => barsOf(f) * BAR;
/** The bar a chapter begins with. */
export function startOf(f: Fate, c: Chapter): number { let n = 0; for (const [name, bars] of PLAN[f]) { if (name === c) return n; n += bars; } throw new Error(`no ${c} in ${f}`); }
export function chapterAt(f: Fate, t: number): { chapter: Chapter; /** 0 to 1. */ k: number; bar: number } { let n = 0; const at = Math.max(0, t / BAR); for (const [chapter, bars] of PLAN[f]) { if (at < n + bars) return { chapter, k: (at - n) / bars, bar: at - n }; n += bars; } const [chapter, bars] = PLAN[f].at(-1)!; return { chapter, k: 1, bar: at - n + bars }; }

/** A curve through some points, soft everywhere, that never swings beyond them. */
export function track(p: [number, number][]): (x: number) => number {
  const n = p.length, d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])), m = p.map((_, i) => (i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : (() => { const a = p[i][0] - p[i - 1][0], b = p[i + 1][0] - p[i][0], w = 2 * b + a, v = b + 2 * a; return (w + v) / (w / d[i - 1] + v / d[i]); })()));
  return x => { if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1]; let i = 0; while (x > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], s = (x - p[i][0]) / h, a = s * s, b = a * s; return p[i][1] * (2 * b - 3 * a + 1) + h * m[i] * (b - 2 * a + s) + p[i + 1][1] * (3 * a - 2 * b) + h * m[i + 1] * (b - a); };
}
type Key = [Chapter, /** Bars into it. */ number, number];
const curve = (f: Fate, keys: Key[]) => track(keys.map(([c, b, v]) => [startOf(f, c) + b, v]));

/** The one world that is followed. It stays where it is, and everything else goes round. */
export const WORLD: { at: V3; far: number; r: number } = { at: [0, 0, 9], far: 9, r: 0.42 };
/** How the star looks at one moment. Sizes are for the eye: a true red giant would leave nothing of the picture. */
export interface Star { chapter: Chapter; k: number; bar: number;
  /** For the eye: how wide it is drawn, and how bright. */ r: number; light: number; /** True: how hot its skin is, in Kelvin, how wide it is in Suns, and how long ago the cloud began to fall. */ heat: number; suns: number; years: number;
  /** The cloud, how flat it has become, and how much its middle glows. */ cloud: number; flat: number; core: number; /** The ring of dust round the young star, and its worlds. */ disc: number; worlds: number; /** How much of the sea of the one world has boiled away. */ burn: number;
  /** The skin grows thin, and the lens looks into it. */ inner: number; thin: number; /** What was thrown out: how far it has come, and how much of it glows. */ shell: number; gas: number; beams: number; /** The black of the hole. */ dark: number; /** The other stars. */ sky: number; flash: number }
type Curves = Record<'r' | 'light' | 'heat' | 'suns' | 'cloud' | 'flat' | 'core' | 'disc' | 'worlds' | 'burn' | 'inner' | 'thin' | 'shell' | 'gas' | 'beams' | 'dark' | 'sky' | 'years', (x: number) => number>;
const NIL: Key[] = [['fall', 0, 0], ['light', 0, 0]], ONE: Key[] = [['fall', 0, 1], ['light', 0, 1]], G = 1e9, M = 1e6, T = 1e12;
const begin = (fall: number, r: number, heat: number): Record<string, Key[]> => ({
  r: [['fall', 0, 0.05], ['fall', fall * 0.45, 0.06], ['hush', 0, 0.2], ['hush', 1, 0.24], ['light', 0.5, r * 0.8], ['light', 1.6, r]], light: [['fall', 0, 0], ['fall', fall * 0.4, 0.04], ['hush', 0, 0.34], ['hush', 0.35, 0.16], ['hush', 1, 0.05], ['light', 0.1, 2.4], ['light', 1, 1.5], ['light', 2.8, 1]], heat: [['fall', 0, 13], ['fall', fall * 0.5, 900], ['hush', 0, 2600], ['hush', 1, 3000], ['light', 0.6, heat * 1.05], ['light', 2, heat]],
  cloud: [['fall', 0, 1], ['hush', 1, 0.92], ['light', 0.9, 0.5], ['light', 2.9, 0]], flat: [['fall', 0, 0], ['fall', fall * 0.35, 0.12], ['hush', 0, 1], ['hush', 1, 1]], core: [['fall', 0, 0], ['fall', fall * 0.25, 0.05], ['fall', fall * 0.7, 0.4], ['hush', 0, 1], ['hush', 0.4, 0.55], ['hush', 1, 0.35], ['light', 0.35, 1.6], ['light', 1.2, 0.7], ['light', 2, 0.4]],
});
const SCORES: Record<Fate, Record<string, Key[]>> = {
  dwarf: { ...begin(8, 1, 5772), r: [...begin(8, 1, 1).r, ['shine', 8, 1.02], ['swell', 1.5, 1.5], ['swell', 6, 5.6], ['shed', 0, 7.4], ['shed', 1, 7.5], ['shell', 3.4, 0.5], ['shell', 6, 0.09], ['rest', 6, 0.07]], light: [...begin(8, 1, 1).light, ['shine', 9, 1], ['swell', 8, 0.92], ['shed', 1, 0.8], ['shell', 3, 1.3], ['shell', 6, 1.7], ['rest', 8, 1]], heat: [...begin(8, 1, 5772).heat, ['shine', 9, 5750], ['swell', 4, 4100], ['swell', 9, 3000], ['shed', 1, 3000], ['shell', 3, 30000], ['shell', 6, 100000], ['rest', 8, 60000]],
    suns: [['fall', 0, 3], ['light', 1, 1], ['shine', 0, 0.95], ['shine', 9, 1.2], ['swell', 4, 30], ['swell', 9, 200], ['shed', 1, 200], ['shell', 3, 1], ['shell', 6, 0.012], ['rest', 6, 0.0092]], years: [['fall', 0, 0], ['light', 0, 50 * M], ['light', 3, 60 * M], ['young', 5, 600 * M], ['shine', 10, 10 * G], ['swell', 9, 12.3 * G], ['shed', 1, 12.3 * G + 9000], ['shell', 8, 12.3 * G + 40000], ['rest', 8, 13 * G]],
    disc: [['light', 0, 0], ['light', 2.2, 0.9], ['young', 2.5, 1], ['young', 5, 0.25], ['shine', 0.6, 0]], worlds: [['young', 0.8, 0], ['young', 4.2, 1], ['swell', 8.4, 1], ['shed', 1, 0.05], ['shell', 0.6, 0]], burn: [['swell', 1.2, 0], ['swell', 6, 1]], thin: [['swell', 6, 0], ['shed', 0.2, 0.18], ['shell', 0.8, 0.85], ['shell', 2, 1], ['shell', 3.6, 0]], shell: [['swell', 9, 6.5], ['shed', 1, 7.6], ['shell', 8, 19], ['rest', 8, 25]], gas: [['swell', 8.5, 0], ['shed', 1, 0.35], ['shell', 3, 1], ['rest', 2, 1], ['rest', 8, 0.7]] },
  ember: { ...begin(8, 0.6, 2900), r: [...begin(8, 0.6, 1).r, ['alone', 9, 0.6], ['fade', 6, 0.12], ['rest', 3, 0.09]], light: [...begin(8, 0.6, 1).light.slice(0, -2), ['light', 1, 1.2], ['light', 2.8, 0.75], ['shine', 7, 0.72], ['alone', 6, 0.95], ['alone', 10, 1.25], ['fade', 4.4, 0.24], ['rest', 0, 0.12], ['rest', 6, 0.05]], heat: [...begin(8, 0.6, 2900).heat, ['shine', 7, 2900], ['alone', 4, 3300], ['alone', 10, 5810], ['fade', 4, 7000], ['rest', 2, 5200], ['rest', 6, 3600]],
    suns: [['fall', 0, 2], ['light', 1, 0.13], ['alone', 9, 0.14], ['fade', 6, 0.02], ['rest', 3, 0.018]], years: [['fall', 0, 0], ['light', 0, 900 * M], ['light', 3, 1 * G], ['shine', 8, 13.8 * G], ['alone', 5, 1 * T], ['alone', 10, 6 * T], ['fade', 6, 6.1 * T], ['rest', 6, 6.6 * T]], sky: [['shine', 7.5, 1], ['alone', 7.5, 0], ['rest', 6, 0]] },
  pulsar: { ...begin(6, 1.6, 27000), ...heavy(1.6, 27000, [0.2 * M, 16 * M, 18 * M]), beams: [['shell', 5, 0], ['rest', 1.5, 1]], heat: [...heavy(1.6, 27000, [1, 2, 3]).heat.slice(0, -1), ['shell', 2, 200000], ['rest', 2, 1000000]], suns: [['fall', 0, 9], ['light', 1, 5], ['shine', 5, 6], ['swell', 3, 90], ['swell', 7, 800], ['still', 1, 800], ['burst', 1, 1], ['burst', 2, 0.00002], ['rest', 6, 0.0000144]] },
  hole: { ...begin(6, 2, 39000), ...heavy(2, 39000, [0.1 * M, 4.5 * M, 5 * M]), dark: [['shell', 3.5, 0], ['shell', 7.5, 1]], suns: [['fall', 0, 15], ['light', 1, 10], ['shine', 5, 11], ['swell', 3, 120], ['swell', 7, 1000], ['still', 1, 1000], ['burst', 1, 1], ['burst', 2, 0.00005], ['rest', 6, 0.0000424]] },
};
function heavy(r: number, heat: number, [rise, prime, end]: [number, number, number]): Record<string, Key[]> {
  return { r: [...begin(6, r, 1).r, ['shine', 5, r * 1.05], ['swell', 1.2, r * 1.3], ['swell', 5.5, 7.4], ['layers', 1, 9], ['still', 1, 9], ['burst', 1, 0.3], ['burst', 3, 0.1]], light: [...begin(6, r, 1).light, ['shine', 5, 1.15], ['swell', 7, 0.95], ['layers', 5, 0.8], ['still', 1, 0.62], ['burst', 0.08, 3], ['burst', 2, 1.6], ['shell', 6, 0.9], ['rest', 8, 0.8]], heat: [...begin(6, r, heat).heat, ['shine', 5, heat * 0.96], ['swell', 3, 9000], ['swell', 6, 3700], ['still', 1, 3500], ['burst', 0.3, 60000], ['rest', 8, 60000]],
    years: [['fall', 0, 0], ['light', 0, rise], ['light', 3, rise * 2], ['shine', 6, prime], ['swell', 7, end - 1000], ['layers', 6, end], ['still', 1, end + 0.001], ['burst', 4, end + 0.3], ['shell', 8, end + 1000], ['rest', 8, end + 9000]],
    inner: [['layers', 0, 0], ['layers', 1.6, 1], ['layers', 5.6, 1], ['still', 0.7, 0.12], ['still', 1, 0.1], ['burst', 0.3, 0]], thin: [['still', 1, 0], ['burst', 0.35, 1], ['burst', 1.5, 1], ['burst', 3, 0]], shell: [['still', 1, 6.5], ['burst', 0.7, 10], ['burst', 4, 15.5], ['shell', 8, 27], ['rest', 8, 42]], gas: [['still', 1, 0], ['burst', 0.2, 1], ['shell', 6, 1], ['rest', 8, 0.72]] };
}
const NAMES = ['r', 'light', 'heat', 'suns', 'cloud', 'flat', 'core', 'disc', 'worlds', 'burn', 'inner', 'thin', 'shell', 'gas', 'beams', 'dark', 'sky', 'years'] as const;
const CURVES = Object.fromEntries(FATES.map(f => [f, Object.fromEntries(NAMES.map(n => { const keys = SCORES[f][n] ?? (n === 'sky' ? ONE : NIL), log = n === 'heat' || n === 'suns'; const c = curve(f, log ? keys.map(([a, b, v]) => [a, b, Math.log(v)] as Key) : keys); return [n, log ? (x: number) => Math.exp(c(x)) : c]; }))])) as unknown as Record<Fate, Curves>;
/** The star at one moment, in seconds since the cloud was let go. */
export function starAt(f: Fate, t: number): Star {
  const at = chapterAt(f, t), x = Math.max(0, t / BAR), c = CURVES[f], o = { ...at } as Star; for (const n of NAMES) o[n] = c[n](x); const since = (ch: 'light' | 'burst') => (x - startOf(f, ch)) * BAR; let a = since('light'); o.flash = a < 0 ? 0 : 0.5 * Math.min(1, a / 0.2) * Math.exp(-a * 0.9);
  if (f === 'pulsar' || f === 'hole') { a = since('burst'); if (a > 0) o.flash += Math.min(1, a / 0.12) * Math.exp(-a * 1.15); } return o;
}

/** Where the lens is: round the star, how high, how far, what it looks at (0 the star, 1 the world), and how narrow it looks. */
const ROUTE: Record<Fate, Record<'round' | 'up' | 'far' | 'near', Key[]>> = {
  dwarf: { far: [['fall', 0, 25], ['fall', 7, 15], ['hush', 1, 13.5], ['light', 2, 13], ['young', 1.8, 15.6], ['young', 4, 13.4], ['shine', 0.6, 10.75], ['shine', 8, 10.6], ['swell', 1, 10.8], ['swell', 5.4, 14], ['shed', 0, 27], ['shell', 3, 33], ['shell', 8, 27], ['rest', 7.4, 4.6]], up: [['fall', 0, 0.1], ['fall', 7, 0.3], ['light', 2, 0.3], ['young', 1.8, 0.62], ['shine', 0.6, 0.012], ['shine', 2, 0.012], ['shine', 8, 0.092], ['swell', 1, 0.1], ['swell', 6, 0.06], ['shed', 0, 0.12], ['shell', 6, 0.3], ['rest', 7, 0.16]], round: [['fall', 0, -1.7], ['light', 1, -1.06], ['young', 2, -0.74], ['shine', 0.6, -0.012], ['shine', 2, 0.004], ['shine', 8, 0.055], ['swell', 1, 0.07], ['swell', 6, 0.12], ['shed', 0, 0.34], ['shell', 8, 1.1], ['rest', 8, 1.9]], near: [['young', 2.2, 0], ['shine', 0.8, 0.62], ['shine', 8, 0.5], ['swell', 1, 0.46], ['swell', 7, 0]] },
  ember: { far: [['fall', 0, 24], ['fall', 7, 14], ['hush', 1, 12], ['light', 2, 10], ['shine', 4, 4.4], ['shine', 8, 3.7], ['alone', 9, 7.6], ['fade', 6, 6], ['rest', 6, 7.5]], up: [['fall', 0, 0.12], ['fall', 7, 0.3], ['shine', 4, 0.1], ['alone', 9, -0.06], ['rest', 6, 0]], round: [['fall', 0, -1.4], ['light', 1, -0.8], ['shine', 5, 0.1], ['alone', 9, 0.9], ['rest', 6, 1.4]], near: NIL },
  pulsar: { far: [['fall', 0, 26], ['fall', 5, 15], ['hush', 1, 13], ['light', 2, 12.4], ['shine', 3, 7.2], ['shine', 5.4, 6.6], ['swell', 2, 11], ['swell', 6, 25], ['layers', 1.6, 26], ['still', 0, 21.5], ['still', 1, 21.2], ['burst', 3.4, 40], ['shell', 1.4, 42], ['rest', 0.6, 13], ['rest', 7, 4.4]], up: [['fall', 0, 0.1], ['fall', 5, 0.32], ['shine', 3, 0.16], ['swell', 5, 0.1], ['still', 0, 0.05], ['shell', 4, 0.2], ['rest', 7, 0.26]], round: [['fall', 0, -1.7], ['light', 1, -1], ['shine', 5, 0], ['swell', 6, 0.5], ['still', 0, 0.8], ['shell', 6, 1.5], ['rest', 8, 2.2]], near: NIL },
  hole: { far: [['fall', 0, 27], ['fall', 5, 16], ['hush', 1, 14], ['light', 2, 13.2], ['shine', 3, 8.4], ['shine', 5.4, 7.8], ['swell', 2, 12], ['swell', 6, 26], ['layers', 1.6, 27], ['still', 0, 22], ['still', 1, 21.7], ['burst', 3.4, 40], ['shell', 1.4, 42], ['rest', 0.6, 16], ['rest', 7, 8]], up: [['fall', 0, 0.1], ['fall', 5, 0.32], ['shine', 3, 0.16], ['swell', 5, 0.1], ['still', 0, 0.05], ['shell', 4, 0.2], ['rest', 7, 0.13]], round: [['fall', 0, -1.7], ['light', 1, -1], ['shine', 5, 0], ['swell', 6, 0.5], ['still', 0, 0.8], ['shell', 6, 1.5], ['rest', 8, 2.2]], near: NIL },
};
const WAYS = Object.fromEntries(FATES.map(f => [f, Object.fromEntries((['round', 'up', 'far', 'near'] as const).map(n => [n, curve(f, ROUTE[f][n])]))])) as Record<Fate, Record<'round' | 'up' | 'far' | 'near', (x: number) => number>>;
const soft = (v: number) => { const s = Math.min(1, Math.max(0, v)); return s * s * (3 - 2 * s); };
/** The path of the lens. round and up: how far the hands have pulled it away from its path. A phone held upright sees less to the sides, so it stands further back. */
export function lensAt(f: Fate, t: number, aspect: number, round = 0, up = 0): { eye: V3; look: V3; fov: number; near: number } {
  const x = Math.max(0, t / BAR), w = WAYS[f], near = w.near(x), slim = Math.max(0, 1 - Math.min(1, aspect)), wide = w.far(x) * (1 + slim * 0.85 * (1 - soft(near / 0.6))), free = 1 - soft(near / 0.5) * 0.82, a = w.round(x) + round * free, e = Math.max(-1.3, Math.min(1.3, w.up(x) + up * free));
  return { eye: [Math.sin(a) * Math.cos(e) * wide, Math.sin(e) * wide, Math.cos(a) * Math.cos(e) * wide], look: [WORLD.at[0] * near, WORLD.at[1] * near, WORLD.at[2] * near], fov: 42 + 16 * slim, near };
}

export interface Line { chapter: Chapter; bar: number; long: number; text: string }
const L = (chapter: Chapter, bar: number, long: number, text: string): Line => ({ chapter, bar, long, text }), FALLS = (bars: number): Line => L('fall', bars * 0.34, 6.4, 'It falls together under its own weight. The middle gets hot.'), LIT = L('light', 0.9, 5.6, 'Ten million degrees in the middle. A star.');
const HEAVY = (bright: string, rest: Line[]): Line[] => [FALLS(6), LIT, L('shine', 0.6, 6.4, `Brighter than ${bright} thousand Suns. So its fuel burns up fast.`), L('shine', 3.4, 6.2, 'It will be gone before a world like ours could cool down.'), L('layers', 0.6, 6.6, 'Deep inside, it now makes carbon. Then oxygen. In the end, iron.'), L('layers', 3.6, 6.4, 'Iron gives no more heat. The heart falls in, in less than a second.'), L('burst', 1.6, 5.8, 'For some weeks, one star shines like a whole galaxy.'), ...rest];
export const LINES: Record<Fate, Line[]> = {
  ember: [FALLS(8), LIT, L('shine', 1, 6.6, 'Most stars are small and red like this one, too dim for bare eyes.'), L('shine', 4.6, 6, 'It burns its fuel so slowly that it hardly grows old.'), L('alone', 1.2, 6.4, 'One by one, all brighter stars go out.'), L('alone', 5.4, 6.2, 'A thousand billion years later, this one still shines.'), L('fade', 1, 5.6, 'Then its fuel is gone, and it goes dark, quietly.'), L('rest', 0.8, 9, 'No star this small has ever died. The universe is still too young.')],
  dwarf: [FALLS(8), LIT, L('young', 1, 6, 'What is left over goes round it, and becomes worlds.'), L('shine', 2.4, 6.4, 'Every second, it turns four million tons of itself into light.'), L('shine', 6, 6.4, 'It shines long enough for seas, and for somebody who looks up.'), L('swell', 1.2, 6.2, 'Its fuel runs out. It cools, and swells.'), L('swell', 5, 6.6, 'It swallows its nearest worlds. One day our Sun will do the same.'), L('shell', 1.6, 6.4, 'It breathes out its outer layers, and they glow.'), L('rest', 0.4, 6.4, 'What is left is as small as the Earth, and cools for ever.'), L('rest', 3.6, 9, 'Much of the air you breathe was made in stars that ended like this.')],
  pulsar: HEAVY('ten', [L('shell', 1.8, 6.4, 'Nearly all it ever made flies out into the dark.'), L('shell', 5, 7, 'The oxygen you breathe was made in stars like this.'), L('rest', 0.6, 6.6, 'What is left weighs more than the Sun, and is as small as a city.'), L('rest', 4, 9, 'And the iron in your blood was once inside a star.')]),
  hole: HEAVY('two hundred', [L('shell', 1.8, 6.4, 'Nearly all it ever made flies out into the dark.'), L('shell', 5, 7, 'The oxygen you breathe was made in stars like this.'), L('rest', 0.6, 6.6, 'What is left is so heavy that not even light comes away from it.'), L('rest', 4, 9, 'But what it gave away is still out there. Some of it is you.')]),
};
export function lineAt(f: Fate, t: number): string { for (const l of LINES[f]) { const from = (startOf(f, l.chapter) + l.bar) * BAR; if (t >= from && t < from + l.long) return l.text; } return ''; }
/** What this part of its life is called. */
export function nameOf(f: Fate, c: Chapter): string {
  const big = f === 'pulsar' || f === 'hole'; switch (c) { case 'fall': return 'A star begins'; case 'light': return 'First light'; case 'young': return 'A young star'; case 'shine': return f === 'ember' ? 'A red dwarf' : big ? 'A blue giant' : 'A star like our Sun'; case 'alone': return 'The last light'; case 'swell': case 'shed': return big ? 'A red supergiant' : 'A red giant'; case 'layers': return 'The last day'; case 'burst': return 'Supernova'; case 'shell': return big ? 'What it made' : 'Its last breath'; case 'fade': return 'Going out'; case 'rest': return f === 'pulsar' ? 'Neutron star' : f === 'hole' ? 'Black hole' : 'White dwarf'; default: return ''; }
}
const two = (n: number) => Number(n.toPrecision(2)), comma = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const ageText = (y: number): string => { const n = two(y); return n < 1 ? 'The first day' : n < 1e6 ? `${comma(n)} years` : n < 1e9 ? `${n / 1e6} million years` : n < 1e12 ? `${two(n / 1e9)} billion years` : `${two(n / 1e12)} trillion years`; };
export const heatText = (kelvin: number): string => { const c = kelvin - 273.15, n = two(c); return n < 0 ? `-${comma(-n)} °C` : `${comma(n)} °C`; };
/** How wide it is, beside something you know. */
export const widthText = (suns: number): string => (suns < 0.001 ? `${two(suns * 1392000)} km` : suns < 0.05 ? (suns < 0.0125 ? 'Like the Earth' : `${two(suns * 109)} Earths`) : suns < 0.5 ? `${Math.round(suns * 109)} Earths` : suns < 1.3 ? 'Like our Sun' : `${comma(two(suns))} Suns`);
/** The numbers beside the picture. In the silence there are none, and while a heavy star flies apart its heat and width say nothing. */
export function dialsOf(f: Fate, s: Star): [string, string][] {
  const { chapter: c } = s, big = f === 'pulsar' || f === 'hole'; if (c === 'hush' || c === 'still') return []; const out: [string, string][] = [['Age', ageText(s.years)]]; if (s.dark > 0.5) return [...out, ['Light', 'None']]; if (big && (c === 'burst' || c === 'shell')) return out;
  out.push(['Heat', heatText(s.heat)]); if (c !== 'fall') out.push(['Width', widthText(s.suns)]); return out;
}
/** The colour of something that glows with this heat, in light, the strongest part being 1. */
export function tintOf(kelvin: number): [number, number, number] {
  const k = Math.max(800, Math.min(60000, kelvin)), glow = (nm: number) => 1 / (nm ** 5 * (Math.exp(1.4388e7 / (nm * k)) - 1)), at = (n: number) => glow(n) / (1 / (n ** 5 * (Math.exp(1.4388e7 / (n * 6100)) - 1))), c = [at(612), at(549), at(465)], m = Math.max(...c); return [c[0] / m, c[1] / m, c[2] / m];
}
