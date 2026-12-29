import type { Voice } from '../audio/orchestra';
import { chapterAt, PLAN, startOf, type Chapter, type Fate } from './life';
import { LEGS, nowAt as flown, THERE } from './light';
import { BACK, HOME, nowAt, ROW, STARTS, UP } from './sizes';
import { BAR, DAWN, JOURNEY, STEP, type Score, type Tone } from './theme';

/**
 * The music for the life of a star. It is written to the picture, bar by bar, out of our own two tunes:
 * the open sky, in the dark key, while the cloud falls and the star grows old, and first light, in the bright one, when it is born and when it gives everything away.
 * One low note is held under almost all of it. Before the great moments there is nothing at all.
 */
/** How strongly each voice plays in one bar, 0 to 1. */
interface Page { pedal?: number; /** An octave under the pedal. */ deep?: number; strings?: number; choir?: number; full?: number; /** The running figure of the organ, and how many notes it has. */ run?: number; steps?: 6 | 12; /** Who sings the tune, and how strongly. */ tune?: Partial<Record<Voice, number>>; /** A line that only climbs. */ climb?: [number, number]; piano?: [number, number, number][]; /** The strings once more, an octave higher. */ wide?: number; /** Only its echo is heard. */ far?: boolean; /** Ends with the bar: silence comes next. */ stop?: boolean; /** Seconds until the held notes are open. */ up?: number }
const FIGURES = [[1, 2, 3, 4, 3, 2], [1, 3, 2, 4, 2, 3], [2, 1, 3, 2, 4, 3], [1, 2, 4, 3, 4, 2], [4, 3, 2, 1, 2, 3], [3, 1, 4, 2, 3, 2]], /** The highest voice climbs through the dark key, one step in every bar. */ CLIMB = [62, 64, 65, 67, 69, 70, 72, 74, 76, 77, 79];
function bar(score: Score, i: number, n: number, p: Page): Tone[] {
  const out: Tone[] = [], c = score.chords[i % 8], long = p.stop ? BAR - 0.1 : BAR + 0.62, down = p.stop ? 0.5 : 0.8, up = p.up ?? 0.7, add = (voice: Voice, note: number, at: number, len: number, peak: number, u: number, d: number, x: Partial<Tone> = {}) => { if (peak > 0.004) out.push({ voice, note, at, len, peak, up: u, down: d, ...(p.far ? { far: true } : {}), ...x }); };
  add('pedal', c[0], 0, long, 0.5 * (p.pedal ?? 0), up * 0.7, down); add('pedal', c[0] - 12 < 21 ? c[0] : c[0] - 12, 0.02, long - 0.02, 0.5 * (p.deep ?? 0), up, down);
  for (const v of [1, 3, 2]) add('strings', c[v], 0.02 * v, long - 0.02 * v, (v === 2 ? 0.17 : 0.2) * (p.strings ?? 0), up, down); if (p.wide) for (const v of [1, 2, 3, 4]) add('strings', c[v] + 12, 0.03 * v, long - 0.03 * v, 0.15 * p.wide, up * 1.3, down); for (const v of [2, 4]) add('choir', c[v], 0.05, long - 0.05, 0.2 * (p.choir ?? 0), up * 1.1, down); for (const v of [1, 2, 3, 4]) add('full', c[v], 0, long, 0.18 * (p.full ?? 0), Math.min(0.3, up), down * 0.8);
  if (p.climb) { const [from, k] = p.climb, note = CLIMB[Math.min(CLIMB.length - 1, from)]; add('strings', note + 12, 0, long, 0.16 * k, 1.1, down, { far: false }); add('choir', note, 0.1, long - 0.1, 0.12 * k, 1.2, down); }
  for (const [voice, k] of Object.entries(p.tune ?? {}) as [Voice, number][]) for (const [note, at, len] of score.tune[i % 8]) add(voice, voice === 'pedal' ? note - 36 : note, at * STEP, Math.min(len * STEP + 0.4, long - at * STEP), 0.3 * k, voice === 'full' ? 0.07 : 0.14, 0.36, { far: false });
  /* Each note of the figure still sounds when the next two begin: it flows, and nothing in it is struck. */ if (p.run) { const m = p.steps ?? 12, gap = BAR / m, F = FIGURES[(n * 5 + Math.floor(n / 6)) % FIGURES.length]; for (let s = 0; s < m; s++) { const at = s * gap, len = Math.min(gap * 2.5, long - at); add('flute', c[F[s % 6]] + (m === 6 ? 12 : s >= 6 ? 12 : 0), at, Math.max(0.45, len), 0.2 * p.run * (0.72 + 0.28 * Math.sin(Math.PI * (s + 0.5) / m)), m === 6 ? 0.16 : 0.08, gap * 1.3, { run: true, far: false }); } }
  for (const [note, at, k] of p.piano ?? []) add('piano', note, at, 4.4, 0.3 * k, 0.012, 2.8, { far: false }); return out;
}
/** Out of the dark into the light, one last time. */
const CADENCE: Score = { chords: [[34, 58, 62, 65, 70], [36, 55, 60, 64, 72], [38, 57, 62, 66, 74], [38, 57, 62, 69, 74], [34, 58, 62, 65, 70], [36, 55, 60, 64, 72], [38, 57, 62, 66, 74], [38, 57, 62, 66, 74]], tune: DAWN.tune }, KEEP = [0, 1, 2, 5, 6, 7];
/** The tune once more on the piano, only its longest notes. */
const LAST: [number, number, number][][] = [[[69, 0.3, 0.8], [74, 1.9, 0.85]], [[76, 0.5, 0.75]], [[78, 0.2, 0.8], [74, 1.7, 0.62]], [[71, 0.9, 0.6]], [[69, 0.4, 0.62], [74, 2.1, 0.66]], [[78, 0.6, 0.55]], [[76, 0.8, 0.42]], [[74, 0.5, 0.5], [50, 0.62, 0.4]]];
function page(f: Fate, c: Chapter, i: number, n: number, of: number): Tone[] {
  const small = f === 'ember', big = f === 'pulsar' || f === 'hole', /* The greatest moment of a heavy star is still to come. */ k = (i + 1) / of * (big && c === 'swell' ? 0.74 : big && c === 'layers' ? 0.9 : 1);
  switch (c) {
    /* First only the low note. Every bar one more voice wakes, and all of them grow. */
    case 'fall': return bar(JOURNEY, of === 8 ? i : KEEP[i], n, { pedal: 0.24 + 0.5 * k, deep: 0.5 * k ** 2, strings: 0.16 + 0.74 * k, choir: Math.max(0, k - 0.3) * 1.1, full: Math.max(0, k - 0.62) * 1.7, run: Math.max(0, k - 0.22) * 0.72, steps: k > 0.6 ? 12 : 6, tune: k > 0.35 ? { flute: 0.5 * k } : {}, climb: [i, 0.25 + 0.85 * k], up: i === of - 1 ? 0.5 : 1, stop: i === of - 1 });
    case 'light': return bar(DAWN, i, n, { pedal: 1 - 0.1 * i, deep: 0.95, strings: 1, choir: 1, full: 1 - 0.12 * i, run: 0.8, tune: { full: 0.95, strings: 0.6, flute: 0.4 }, up: i ? 0.5 : 0.14 });
    case 'young': return bar(DAWN, 3 + i, n, { pedal: 0.5, strings: 0.62 - 0.05 * i, choir: 0.36 - 0.05 * i, run: 0.66 - 0.05 * i, tune: { flute: 0.72, strings: 0.2 } });
    /* The middle of its life. For a star like ours a sunrise lies in it, and the bright tune begins again with it. */
    case 'shine': if (small) return bar(DAWN, i + 3, n, { pedal: 0.3, strings: 0.44, choir: i % 2 ? 0.18 : 0, run: i > 1 && i < 6 ? 0.3 : 0, steps: 6, tune: { flute: 0.5 }, up: 1.1 });
      if (big) return bar(i < 4 ? DAWN : JOURNEY, i < 4 ? i + 3 : i, n, { pedal: 0.66 + 0.05 * i, deep: 0.3, strings: 0.66, choir: 0.5, full: 0.28 + 0.05 * i, run: 0.95, tune: { full: 0.5, flute: 0.5 } });
      return i < 2 ? bar(DAWN, i, n, { pedal: 0.2, strings: 0.24, choir: 0.12, far: i === 0, up: 1.2 }) : bar(DAWN, i - 2, n, { pedal: 0.4 + 0.03 * i, strings: 0.44 + 0.035 * i, choir: 0.22 + 0.04 * i, run: 0.36 + 0.02 * i, tune: { strings: 0.42 + 0.02 * i, flute: 0.44 }, piano: i === 2 ? [[69, 0, 0.7], [74, 6 * STEP, 0.7]] : [] });
    /* With every star that goes out, one voice falls silent. */
    case 'alone': return bar(JOURNEY, i, n, { pedal: 0.42 - 0.02 * i, strings: 0.6 * (1 - i / 9), choir: 0.5 * Math.max(0, 1 - i / 6), run: 0.42 * Math.max(0, 1 - i / 4.5), steps: 6, tune: { flute: 0.6 - 0.035 * i }, up: 1.2 });
    case 'fade': return bar(JOURNEY, i + 2, n, { pedal: 0.26 * (1 - k * 0.7), strings: 0.2 * (1 - k), tune: i < 3 ? { flute: 0.26 * (1 - k) } : {}, piano: i > 2 ? [[[74, 0.6, 0.6]], [[69, 1.1, 0.5]], [[65, 0.7, 0.42]]][i - 3] as [number, number, number][] : [], up: 1.3 });
    /* It grows until there is nothing left but the great organ. */
    case 'swell': return bar(JOURNEY, i, n, { pedal: 0.42 + 0.52 * k, deep: 0.75 * k ** 1.5, strings: 0.42 + 0.58 * k, choir: 0.2 + 0.75 * k, full: Math.max(0, k - 0.4) * 1.45, run: 0.42 + 0.5 * k, tune: { strings: 0.5 + 0.35 * k, full: k > 0.5 ? 0.85 * k : 0, flute: 0.34 }, climb: [i, 0.3 + 0.8 * k] });
    case 'shed': return bar(CADENCE, 1, n, { pedal: 0.2, choir: 0.42, strings: 0.24, up: 0.9 });
    /* Six layers, each on a step of its own, and under them the low note that will not move. Louder, higher, and then nothing. */
    case 'layers': return [...bar({ ...JOURNEY, chords: JOURNEY.chords.map(x => [38, ...x.slice(1)]) }, [0, 5, 6, 3, 1, 7][i], n, { pedal: 0.4 + 0.5 * k, deep: 0.8 * k, strings: 0.5 + 0.5 * k, choir: 0.3 + 0.6 * k, full: Math.max(0, k - 0.45) * 1.1, run: 0.5 + 0.35 * k, climb: [i + 5, 0.5 + 0.6 * k], up: i === of - 1 ? 0.5 : 0.9, stop: i === of - 1 })];
    case 'burst': return bar(CADENCE, i, n, { pedal: 1 - 0.1 * i, deep: 1 - 0.1 * i, strings: 1, choir: 1, full: 1 - 0.12 * i, run: 0.85, wide: 1 - 0.2 * i, tune: { full: 0.9, strings: 0.75, flute: 0.4 }, climb: [7 + i, 0.6], up: i ? 0.4 : 0.08 });
    /* Everything it had flies away, wide and slow. */
    case 'shell': return bar(DAWN, i, n, { pedal: 0.42 - 0.03 * i, strings: 0.62 - 0.045 * i, choir: 0.6 - 0.05 * i, run: i < 5 ? 0.34 - 0.05 * i : 0, steps: 6, tune: i < 6 ? { strings: 0.4 - 0.03 * i, flute: 0.5 - 0.05 * i } : { flute: 0.2 }, up: 1.1 });
    case 'rest': { const j = small ? [0, 2, 3, 4, 6, 7][i] : i; return bar(small ? JOURNEY : DAWN, small ? 0 : [0, 1, 2, 3, 4, 5, 6, 0][i], n, { pedal: 0.2 * (1 - k * 0.6), strings: 0.2 * (1 - k * 0.8), choir: i === of - 1 ? 0.1 : 0, piano: small ? LAST[j].map(([a, b, v]) => [a === 78 ? 77 : a === 71 ? 72 : a, b, v * 0.85]) : LAST[j], up: 1.3 }); }
    default: return [];
  }
}
/** How big is it: one voice more with everything that is larger than the last. At the Sun the bright key opens, and then it only grows, up to the largest star. The way back has no sound at all. */
function row(): Tone[][] {
  const out: Tone[][] = []; ROW.forEach((b, s) => { for (let j = 0; j < b.bars; j++) { const n = out.length, k = (n + 1) / UP, sun = b.id === 'sun', last = n === UP - 1, on = (from: number, full: number) => Math.min(1, Math.max(0, (s - from + 1) / 3)) * full;
    out.push(bar(sun ? DAWN : JOURNEY, sun ? j : n % 8, n, { pedal: 0.22 + 0.7 * k, deep: on(5, 0.35 + 0.6 * k), strings: 0.12 + 0.86 * k, choir: on(3, 0.2 + 0.75 * k), run: on(2, 0.3 + 0.6 * k), steps: s < 5 ? 6 : 12, full: sun ? 0.42 : on(8, 0.25 + 0.72 * k), wide: on(10, 0.55), tune: { flute: s ? 0.34 + 0.16 * k : 0, strings: on(4, 0.2 + 0.5 * k), full: on(9, 0.85 * k) }, climb: s > 7 ? [Math.min(10, n - STARTS[8]), 0.25 + 0.7 * k] : undefined, up: n ? (last ? 0.4 : 0.7) : 1.6, far: n < 1, stop: last })); } });
  for (let i = 0; i < BACK; i++) out.push([]); for (let i = 0; i < HOME; i++) out.push(bar(DAWN, [0, 1, 5, 6, 0][i], out.length, { pedal: 0.3 - 0.03 * i, strings: 0.34 * (1 - i / HOME), choir: i && i < 4 ? 0.14 : 0, piano: LAST[[0, 1, 5, 6, 7][i]], up: 1.3 })); return out;
}
/** Race a beam of light. The piano leaves with the flash, is on the Moon with it and comes back with it. Beside the light a figure runs and gets nowhere. The Sun is the first great light, the night after it belongs to one voice, and the whole organ waits for the galaxies. Then nothing, and then a quiet piece that goes on for as long as you look for your star. */
function flash(): Tone[][] {
  const out: Tone[][] = []; for (const [leg, bars] of LEGS) for (let i = 0; i < (leg === 'yours' ? 240 : bars); i++) { const n = out.length, k = (i + 1) / bars; out.push(leg === 'back' ? (i < 2 ? [] : bar(DAWN, 4 + i, n, { pedal: 0.1 + 0.07 * (i - 1), strings: 0.08 + 0.08 * (i - 1), choir: 0, up: 1.4 })) : leg === 'home' ? bar(JOURNEY, [0, 1, 6, 7][i], n, { pedal: 0.2 + 0.05 * i, strings: 0.14 + 0.07 * i, choir: i > 1 ? 0.12 : 0, tune: i === 1 ? { flute: 0.24 } : {}, far: i < 1, up: 1.5 })
    : leg === 'moon' ? bar(DAWN, [0, 1, 3, 4][i], n, { pedal: 0.3, strings: i ? 0.2 + 0.06 * i : 0.08, choir: i > 1 ? 0.16 : 0, piano: i ? [] : [[62, 0, 0.9], [81, THERE, 0.8], [62, 2 * THERE, 0.8], [74, 2 * THERE, 0.6]], up: i ? 1 : 0.4 })
    : leg === 'ride' ? bar(JOURNEY, i, n, { pedal: 0.4 - 0.02 * i, deep: i ? 0 : 0.4, strings: i < 4 ? 0.34 : 0.16, run: i < 4 ? 0.46 : 0.46 - 0.1 * (i - 3), steps: i < 2 ? 12 : 6, tune: i < 4 ? { flute: 0.4 } : {}, choir: i > 3 ? 0.14 : 0, up: i ? 1 : 0.4 })
    : leg === 'run' ? bar(JOURNEY, [4, 6, 7][i], n, { pedal: 0.5 + 0.4 * k, deep: 0.7 * k, strings: 0.4 + 0.5 * k, choir: 0.2 + 0.6 * k, full: 0.4 * Math.max(0, k - 0.4), run: 0.5 + 0.4 * k, tune: { strings: 0.5 * k, flute: 0.4 }, climb: [4 + i, 0.4 + 0.5 * k] })
    : leg === 'sun' ? bar(DAWN, i, n, { pedal: 0.9, deep: 0.8 - 0.1 * i, strings: 0.9, choir: 0.85, full: 0.7 - 0.1 * i, run: 0.55, tune: { full: 0.7, strings: 0.5, flute: 0.3 }, up: i ? 0.5 : 0.2 })
    : leg === 'worlds' ? bar(DAWN, 3 + i, n, { pedal: 0.55, strings: 0.6, choir: 0.4, run: 0.62, tune: { flute: 0.6, strings: 0.24 } })
    : leg === 'voyager' ? bar(DAWN, [6, 0, 1][i], n, { pedal: 0.44, strings: 0.44 - 0.06 * i, choir: 0.34 - 0.08 * i, run: 0.4 - 0.12 * i, steps: 6, tune: i ? { flute: 0.4 } : {}, piano: i === 1 ? [[69, 0, 0.7], [74, 6 * STEP, 0.7]] : [], up: 0.9 })
    : leg === 'night' ? bar(JOURNEY, [0, 1, 2, 5, 7][i], n, { pedal: 0.3 - 0.02 * i, strings: i === 4 ? 0.34 : i ? 0.05 : 0.16, choir: i === 4 ? 0.2 : 0, tune: i > 0 && i < 4 ? { flute: 0.34 } : {}, up: 1.3 })
    : leg === 'next' ? bar(DAWN, 5 + i, n, { pedal: 0.6, strings: 0.6, choir: 0.62, full: 0.16, run: 0.36, steps: 6, tune: { flute: 0.5 }, up: 0.5 })
    : leg === 'galaxy' ? (i < 3 ? bar(JOURNEY, [0, 6, 7][i], n, { pedal: 0.5 + 0.16 * i, deep: 0.3 * i, strings: 0.5 + 0.2 * i, choir: 0.3 + 0.24 * i, full: 0.2 * i, run: 0.6 + 0.14 * i, tune: { strings: 0.3 + 0.16 * i, flute: 0.4 }, climb: [5 + i, 0.4 + 0.25 * i] }) : bar(DAWN, i - 3, n, { pedal: 1, deep: 0.9, strings: 1, choir: 0.95, full: 0.85, run: 0.7, tune: { full: 0.85, strings: 0.6, flute: 0.4 }, up: i === 3 ? 0.18 : 0.5 }))
    : leg === 'other' ? (i < 2 ? bar(DAWN, 2 + i, n, { pedal: 0.6 - 0.1 * i, strings: 0.56 - 0.1 * i, choir: 0.6 - 0.1 * i, run: 0.3, steps: 6, tune: { flute: 0.5 }, up: 0.9 }) : bar(CADENCE, i - 2, n, { pedal: 0.7 + 0.1 * (i - 1), deep: 0.5 + 0.15 * (i - 1), strings: 0.9, choir: 0.8 + 0.07 * (i - 2), full: 0.4 + 0.2 * (i - 1), run: 0.8, wide: 0.3 * (i - 1), tune: { full: 0.6 + 0.12 * (i - 2), strings: 0.7, flute: 0.4 }, climb: [6 + i - 1, 0.6], up: 0.5, stop: i === bars - 1 }))
    : bar(DAWN, i % 8, n, { pedal: 0.24, strings: 0.24 + 0.06 * Math.sin(i * 0.7), choir: i % 4 > 1 ? 0.16 : 0, piano: i % 16 < 8 ? LAST[i % 8] : [], tune: i % 16 > 11 ? { flute: 0.26 } : {}, up: 1.4 })); } return out;
}
export type Song = Fate | 'size' | 'light';
const written = new Map<Song, Tone[][]>();
/** The whole of it: one list of notes for every bar. */
export function hymn(f: Song): Tone[][] { let h = written.get(f); if (!h) { h = f === 'size' ? row() : f === 'light' ? flash() : []; if (f !== 'size' && f !== 'light') for (const [c, bars] of PLAN[f]) for (let i = 0; i < bars; i++) h.push(page(f, c, i, h.length, bars)); written.set(f, h); } return h; }
/** Before the cloud is let go: one held note, a chord far away, and now and then a single voice. The more gas there is, the deeper it gets. */
export function waiting(n: number, gas: number): Tone[] {
  const c = [[38, 57, 62, 65, 69], [38, 57, 60, 65, 69], [38, 55, 62, 65, 67], [38, 57, 62, 64, 69]][n % 4], v = [69, 74, 0, 65, 72, 0, 62, 69, 64, 0][n % 10], k = 0.5 + 0.16 * Math.min(3, gas), out: Tone[] = [{ voice: 'pedal', note: 38, at: 0, len: BAR + 1.4, peak: 0.17 * k, up: 1.2, down: 1.4 }, { voice: 'strings', note: c[1 + n % 2], at: 0.2, len: BAR + 1.6, peak: 0.12 * k, up: 1.6, down: 1.6, far: true }];
  if (gas >= 1) out.push({ voice: 'pedal', note: 26, at: 0.1, len: BAR + 1.2, peak: 0.12 * gas, up: 1.3, down: 1.4 }); if (n % 2) out.push({ voice: 'choir', note: c[3], at: 0.4, len: BAR + 1, peak: 0.09 * k, up: 1.5, down: 1.5, far: true }); if (v && n) out.push({ voice: 'flute', note: v, at: 0.5 + 0.37 * (n % 3), len: 2.6, peak: 0.13, up: 0.5, down: 1.4, far: n % 3 === 1 }); return out;
}
/** The bar of music that belongs to this moment, or -1 when all has been played. */
export const barAt = (f: Song, t: number): number => { const n = Math.floor(t / BAR + 1e-6); return n < hymn(f).length ? n : -1; };
/** True where nothing may be heard. */
export const silent = (f: Song, t: number): boolean => { if (f === 'size') return nowAt(t).part === 'back'; if (f === 'light') { const x = flown(t); return x.leg === 'back' && x.k < 0.5; } const c = chapterAt(f, t).chapter; return c === 'hush' || c === 'still'; };
export const startsAt = (f: Fate, c: Chapter): number => startOf(f, c) * BAR;
