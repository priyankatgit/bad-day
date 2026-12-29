import type { Mood } from '../ui/settings';
import { answerOf, BAR, createTheme, DAWN, type Tone } from './theme';
export type { Mood };

/** One stretch of music and how long it lasts, in seconds. */
export interface Note extends Tone { /** Which of the seven worlds sounds. */ world?: number }
export interface Sheet { notes: Note[]; long: number }
/** Writes itself on and on, one stretch at a time. heat: how much is happening, 0 to 1. */
export interface Piece { next(heat: number): Sheet; /** What it plays when a story opens, in its own key. */ answer(home: boolean): Tone[] }

/** What can be chosen. */
export const MOODS: { id: Mood; name: string }[] = [{ id: 'journey', name: 'Cinema' }, { id: 'calm', name: 'Calm' }, { id: 'night', name: 'Night song' }, { id: 'dawn', name: 'First light' }, { id: 'worlds', name: 'Seven worlds' }];

/** A slow breath: in for four seconds, out for six. */
export const BREATH = { in: 4, out: 6 }, CALM_BAR = BREATH.in + BREATH.out;
/** at: how much of one breath is over, 0 to 1. k: how full. */
export const breathing = (at: number): { into: boolean; k: number } => { const s = (at - Math.floor(at)) * CALM_BAR, into = s < BREATH.in, x = into ? s / BREATH.in : 1 - (s - BREATH.in) / BREATH.out; return { into, k: at >= 1 && s === 0 ? 0 : 0.5 - 0.5 * Math.cos(Math.PI * x) }; };

/** Wide, open chords, each only a step from the one before. */
const OPEN: number[][] = [[38, 57, 62, 66, 76], [43, 57, 62, 66, 71], [35, 54, 62, 66, 69], [33, 57, 61, 64, 71], [38, 54, 62, 64, 69], [40, 55, 62, 66, 71], [43, 59, 62, 69, 74], [33, 55, 62, 64, 69]];
/** Our tune of the open sky, gone quiet: a few of its steps, far apart. */
const HUSH: [number, number][][] = [[[74, 1.1], [69, 4.6]], [[78, 2.3], [76, 6.4]], [[74, 3.4]], [[73, 1.7], [76, 5.2]], [[81, 2.6], [78, 5.9]], [[79, 1.4], [74, 6.8]], [[78, 3.1], [74, 5.6]], [[76, 2.2]]];
function calm(random: () => number): Piece {
  let n = 0, silent = 0; const near = (a: number, b: number) => a + (b - a) * random();
  return { answer: home => answerOf(OPEN[(n + OPEN.length - 1) % OPEN.length], home, random), next(heat) {
    // On foot in another world the world is heard first: two breaths of music, then only wind.
    if (heat < 0.1) { if (silent > 0) { silent--; return { notes: [], long: CALM_BAR }; } if (n % 2 === 1) silent = 2 + Math.floor(random() * 2); } else silent = 0;
    const c = OPEN[n % OPEN.length], tune = HUSH[n % HUSH.length], round = Math.floor(n / OPEN.length), notes: Note[] = []; n++;
    const hold = (voice: Tone['voice'], note: number, peak: number, far = false) => { const at = near(0, 0.7), up = BREATH.in - at + near(-0.4, 0.5); notes.push({ voice, note, at, len: CALM_BAR + 1.6 - at, peak, up, down: BREATH.out + 0.6 - near(0, 0.5), far }); };
    hold('pedal', c[0], 0.13); for (const v of c.slice(1, 4)) hold('strings', v, near(0.07, 0.1), true); hold('choir', c[1 + n % 3], 0.07, true); hold('flute', c[4], near(0.04, 0.065), true);
    // Now and then nobody plays the tune, and only the breath is there.
    if (round === 0 && n <= 2 ? n === 2 : random() < 0.82) for (const [note, at] of tune) notes.push({ voice: 'piano', note: random() < 0.16 ? note - 12 : note, at: at + near(-0.45, 0.45), len: near(3.6, 4.8), peak: near(0.13, 0.2), up: 0.012, down: 2.6 });
    if (random() < 0.3) notes.push({ voice: 'piano', note: c[4] + 12, at: near(6.5, 9.2), len: 3.4, peak: 0.07, up: 0.012, down: 2.4, far: true }); return { notes, long: CALM_BAR };
  } };
}

/** A song to look at the stars by, in slow threes: [note, beat, beats long]. */
const SONG: [number, number, number][][] = [[[78, 0, 2], [76, 2, 1]], [[74, 0, 2], [69, 2, 1]], [[71, 0, 1.5], [74, 1.5, 0.5], [76, 2, 1]], [[69, 0, 3]], [[79, 0, 2], [78, 2, 1]], [[76, 0, 2], [71, 2, 1]], [[73, 0, 1.5], [76, 1.5, 0.5], [74, 2, 1]], [[74, 0, 3]], [[81, 0, 2], [78, 2, 1]], [[79, 0, 2], [74, 2, 1]], [[78, 0, 1.5], [76, 1.5, 0.5], [73, 2, 1]], [[71, 0, 3]], [[67, 0, 1], [71, 1, 1], [76, 2, 1]], [[74, 0, 2], [73, 2, 1]], [[74, 0, 3]], []];
const UNDER: number[][] = [[50, 57, 66], [47, 54, 62], [43, 55, 62], [50, 57, 64], [43, 59, 62], [40, 55, 64], [45, 57, 64], [50, 57, 66], [50, 57, 66], [43, 55, 62], [45, 57, 64], [47, 54, 62], [40, 55, 59], [45, 57, 64], [50, 57, 66], [50, 57, 62]], BEAT = 1.36, REST = 14;
function night(random: () => number): Piece {
  let n = 0, still = 0; const near = (a: number, b: number) => a + (b - a) * random();
  return { answer: home => answerOf([38, 57, 62, 66, 69], home, random), next() {
    if (still > 0) { still--; return { notes: [], long: 4.2 }; } const i = n++ % SONG.length, end = i % 4 === 3, beat = BEAT * (end ? 1.16 : i % 4 === 2 ? 1.05 : 1) * near(0.98, 1.03), long = beat * 3, notes: Note[] = [], u = UNDER[i]; if (i === SONG.length - 1) still = REST;
    for (const [note, b, l] of SONG[i]) notes.push({ voice: 'piano', note, at: Math.max(0, b * beat + near(0, 0.06)), len: l * beat + 1.8, peak: near(0.215, 0.26) * (b ? 0.9 : 1), up: 0.012, down: 1.7 });
    u.forEach((note, j) => notes.push({ voice: 'piano', note, at: j * beat * near(0.94, 1.02) + near(0, 0.09), len: 3, peak: near(0.085, 0.115), up: 0.02, down: 2 })); if (i % 2 === 0 || i > 7) for (const v of [u[1], u[2]]) notes.push({ voice: 'strings', note: v, at: near(0, 0.3), len: long + 1.6, peak: 0.075, up: 1.5, down: 1.7, far: true }); return { notes, long };
  } };
}

/** The seven worlds of the red star TRAPPIST-1 and how long their years are, in days. */
export const SEVEN = [{ name: 'b', days: 1.51 }, { name: 'c', days: 2.42 }, { name: 'd', days: 4.05 }, { name: 'e', days: 6.1 }, { name: 'f', days: 9.21 }, { name: 'g', days: 12.35 }, { name: 'h', days: 18.77 }];
/** Half as long a year is a note one octave higher. The lowest belongs to the outermost world. */
export const noteOf = (i: number): number => 38 + 12 * Math.log2(SEVEN[6].days / SEVEN[i].days);
const YEAR = 4, WORLDS_BAR = 6;
function worlds(random: () => number): Piece {
  let t = 0; const from = SEVEN.map((_, i) => 0.4 + i * 0.9);
  return { answer: home => answerOf([38, 57, 62, 69, 73], home, random), next() {
    const notes: Note[] = [], end = t + WORLDS_BAR; SEVEN.forEach((w, i) => { const every = w.days / SEVEN[0].days * YEAR, note = noteOf(i), low = i / 6; for (let k = Math.max(0, Math.ceil((t - from[i]) / every - 1e-9)); from[i] + k * every < end - 1e-9; k++) { const at = Math.max(0, from[i] + k * every - t), len = 3.4 + 5 * low; notes.push({ voice: i > 4 ? 'pedal' : i > 2 ? 'strings' : 'flute', note, at, len, peak: 0.1 + 0.11 * low, up: 0.7 + 1.2 * low, down: len * 0.6, world: i }); if (i < 4 && random() < 0.5) notes.push({ voice: 'piano', note, at: Math.min(WORLDS_BAR - 0.01, at + 0.25 + random() * 0.5), len: 3.4, peak: 0.09, up: 0.012, down: 2.4, far: true, world: i }); } });
    // The red star itself: a low, held fifth under all of them.
    for (const [note, peak] of [[38, 0.085], [45, 0.06], [57, 0.04]]) notes.push({ voice: note < 40 ? 'pedal' : 'strings', note, at: 0, len: WORLDS_BAR + 2.4, peak: peak * (0.8 + 0.4 * random()), up: 2.4, down: 2.4, far: note > 50 }); t = end; return { notes, long: WORLDS_BAR };
  } };
}

export function createPiece(m: Mood, random: () => number = Math.random): Piece {
  if (m === 'calm') return calm(random); if (m === 'night') return night(random); if (m === 'worlds') return worlds(random);
  const t = m === 'dawn' ? createTheme(random, DAWN) : createTheme(random); return { answer: t.answer, next: heat => ({ notes: t.bar(heat), long: BAR }) };
}

export interface Moment { choice: Mood | 'auto'; stage: string; region: string; place: string | null; phase: string; /** How much is happening. */ heat: number; /** Only drifting. */ still: boolean; /** How many places you have come to. */ visits: number }
/** By itself the music follows the place, and changes a little on every journey. */
export function moodFor(m: Moment): Mood {
  if (m.stage === 'pad' || m.stage === 'launch') return 'journey'; if (m.choice !== 'auto') return m.choice; if (m.still) return 'calm'; if (m.stage === 'tonight') return 'night'; if (m.stage === 'outside') return 'dawn'; if (m.stage === 'rooms') return 'calm'; const fast = m.heat > 0.42;
  if (fast) return m.visits % 2 ? 'dawn' : 'journey'; if (m.region === 'trappist') return 'worlds'; return (['journey', 'calm', 'dawn', 'calm'] as const)[m.visits % 4];
}
