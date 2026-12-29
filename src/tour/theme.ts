import type { Voice } from '../audio/orchestra';

/** One bar, in seconds. It holds twelve small steps that flow like water; nothing in it is struck. */
export const BAR = 2.88, STEP = BAR / 12;
export interface Tone { voice: Voice; note: number; at: number; len: number; peak: number; /** Seconds to open and to close. */ up: number; down: number; /** Only its echo is heard. */ far?: boolean; /** Part of the running figure. */ run?: boolean }
/** Bass, then the notes above it. The second chord leans outwards, like looking up. */
export const CHORDS: number[][] = [[38, 57, 62, 65, 69], [34, 58, 62, 65, 69], [41, 57, 60, 65, 69], [36, 55, 60, 64, 67], [38, 57, 62, 65, 69], [43, 58, 62, 65, 70], [34, 58, 62, 65, 69], [33, 57, 62, 64, 69]];
/** Our tune for the open sky: it steps out, falls back, and each time reaches a little higher. [note, step, length in steps] */
export const TUNE: [number, number, number][][] = [[[74, 0, 6], [69, 6, 3], [77, 9, 3]], [[76, 0, 9], [74, 9, 3]], [[72, 0, 6], [77, 6, 3], [81, 9, 3]], [[79, 0, 12]], [[81, 0, 6], [77, 6, 3], [74, 9, 3]], [[82, 0, 6], [79, 6, 6]], [[77, 0, 5], [81, 5, 7]], [[74, 0, 6], [73, 6, 6]]];
/** What a piece of this kind is made of: its chords and its tune. */
export interface Score { chords: number[][]; tune: [number, number, number][][] }
export const JOURNEY: Score = { chords: CHORDS, tune: TUNE };
/** The same way of playing in a bright key: the Sun comes up. */
export const DAWN: Score = {
  chords: [[38, 57, 62, 66, 69], [37, 57, 61, 64, 69], [35, 59, 62, 66, 71], [43, 59, 62, 67, 71], [42, 57, 62, 66, 69], [43, 59, 62, 67, 74], [40, 55, 59, 64, 71], [33, 57, 61, 64, 69]],
  tune: [[[69, 0, 6], [74, 6, 6]], [[76, 0, 9], [73, 9, 3]], [[78, 0, 6], [74, 6, 3], [71, 9, 3]], [[74, 0, 12]], [[78, 0, 6], [81, 6, 6]], [[79, 0, 6], [78, 6, 3], [74, 9, 3]], [[76, 0, 9], [79, 9, 3]], [[76, 0, 6], [73, 6, 6]]],
};
const FIGURES = [[1, 2, 3, 4, 3, 2], [1, 3, 2, 4, 2, 3], [4, 3, 2, 1, 2, 3], [1, 2, 4, 3, 4, 2], [2, 1, 3, 2, 4, 3], [1, 4, 2, 3, 1, 3], [3, 1, 4, 2, 3, 2]];
/** A story opens: a breath of the chord that is in the air now. Home is answered by all of it. */
export function answerOf(c: number[], home: boolean, random: () => number): Tone[] { const l = home ? [c[1], c[2], c[3], c[2] + 12] : [c[2], c[4]]; return l.map((note, i) => ({ voice: (i === 3 ? 'flute' : home && i % 2 ? 'choir' : 'strings') as Voice, note, at: 0.05 + i * 0.22 * (0.8 + 0.4 * random()), len: home ? 6.5 : 3.6, peak: home ? 0.12 : 0.085, up: 0.9, down: home ? 3.6 : 2.2, far: i > 1 })); }
/** Writes the music one bar at a time, from how much is happening: 0 standing still, 1 everything. */
export function createTheme(random: () => number = Math.random, { chords: CHORDS, tune: TUNE }: Score = JOURNEY) {
  let n = 0, last = -1, rest = 0, calm = 0; const near = (a: number, b: number) => a + (b - a) * random();
  return { get bars() { return n; },
    answer: (home: boolean): Tone[] => answerOf(CHORDS[(n + CHORDS.length - 1) % CHORDS.length], home, random),
    bar(heat: number): Tone[] {
      const out: Tone[] = [], i = n++ % CHORDS.length, c = CHORDS[i], add = (voice: Voice, note: number, at: number, len: number, peak: number, up: number, down: number, x: Partial<Tone> = {}) => out.push({ voice, note, at, len, peak, up, down, ...x }), g = Math.min(1, Math.max(0, heat));
      // At rest: a chord far away, one or two bare notes, then nothing for a good while.
      if (g < 0.16) { if (rest > 0) { rest--; return out; } calm++; add('flute', c[2] + 12, near(0, 0.6), BAR * 1.7, 0.1, 1.4, 1.8, { far: true }); add('strings', c[1], near(0, 0.8), BAR * 1.8, 0.11, 1.8, 1.9, { far: true }); if (random() < 0.5) add('piano', TUNE[i][0][0], near(0.3, 1.7), 3.4, 0.2, 0.01, 2.4); if (random() < 0.3) add('choir', c[3], near(0.2, 1.4), BAR * 1.5, 0.08, 1.6, 1.6, { far: true }); if (calm >= 3 + Math.floor(random() * 3)) { calm = 0; rest = 5 + Math.floor(random() * 6); } return out; }
      rest = 0; calm = 0; const k = (g - 0.16) / 0.84, long = BAR + 0.5;
      add('pedal', c[0], 0, long, 0.14 + 0.36 * k, 0.5, 0.6); for (const v of [1, 3]) add('strings', c[v], 0, long, 0.08 + 0.12 * k, 0.7, 0.7); if (k > 0.2) add('strings', c[2], 0, long, 0.07 + 0.12 * k, 0.8, 0.7); if (k > 0.45) for (const v of [2, 4]) add('choir', c[v], 0.05, long, 0.17 * k, 0.8, 0.7); if (k > 0.72) for (const v of [1, 2, 3, 4]) add('full', c[v], 0, long, 0.17 * k, 0.25, 0.5);
      // The tune rests in one of three rounds, so it stays welcome.
      if (Math.floor((n - 1) / 8) % 3 !== 2 || k > 0.75) for (const [note, at, len] of TUNE[i]) { const s = at * STEP, l = len * STEP + 0.35; add(k > 0.6 ? 'full' : 'flute', note, s, l, k > 0.6 ? 0.13 + 0.14 * k : 0.15 + 0.1 * k, 0.09, 0.35); if (k > 0.55) add('flute', note + 12, s, l, 0.11 * k, 0.12, 0.35); if (k > 0.8) add('strings', note, s, l, 0.2 * k, 0.15, 0.35); }
      // The running figure, soft at every edge. It never keeps one shape for two bars.
      if (k > 0.18) { let f = Math.floor(random() * FIGURES.length); if (f === last) f = (f + 1 + Math.floor(random() * (FIGURES.length - 1))) % FIGURES.length; last = f; const F = FIGURES[f], quick = k > 0.5, m = quick ? 12 : 6; for (let s = 0; s < m; s++) { const up = c[F[s % 6]] + (s >= 6 && quick ? 12 : 0) + (quick ? 0 : 12), at = s * (BAR / m), swell = 0.75 + 0.25 * Math.sin(Math.PI * (s + 0.5) / m); add('flute', up, at, BAR / m * 2.1, (0.07 + 0.13 * k) * swell, 0.05, BAR / m * 1.2, { run: true }); } }
      return out;
    } };
}
