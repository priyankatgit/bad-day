import type { SoundId } from './foundry';
import type { Voice } from './orchestra';
import type { Bus, Points, Sample } from './score';

/** The hands of the orchestra, lent by the score. */
export interface Hands {
  play(v: Voice, out: AudioNode, n: number, at: number, env: Points, o?: { cut?: Points; pan?: number; bend?: number }): void;
  all(v: Voice, out: AudioNode, notes: number[], at: number, env: Points, cut?: Points): void;
  sing(v: Voice, out: AudioNode, tune: Points, at: number, beat: number, up: number, peak: number, o?: { cut?: number; last?: number; soft?: number; grow?: number }): void;
  key(n: number, out: AudioNode, at: number, peak: number): void;
  air(out: AudioNode, at: number, type: BiquadFilterType, cut: Points, env: Points, q?: number): void;
  braam(b: Bus, at: number, root: number, len: number, peak: number): void;
  flow(v: Voice, out: AudioNode, ch: number[], at: number, until: number, step: number, peak: (s: number) => number, cut?: number, up?: number): void;
  hit: Sample; held(len: number, peak: number, up: number, down: number): Points; grow(len: number, peak: number, down?: number, from?: number): Points;
  CALL: Points; ANSWER: Points; STOLEN: Points;
}
/** The moments of the last chapter. */
export type Story = 'adrift' | 'leap' | 'waking' | 'ascend' | 'above' | 'gallop' | 'bent' | 'triumph' | 'undone' | 'shut' | 'tuesday';
/** How long the last tune takes, in seconds. */
export const TUNE = { beat: 0.8, call: 8.5 * 0.8 + 0.4 };
const BEAT = 60 / 132, BARS = [[52, 59, 64, 67], [52, 59, 64, 67], [55, 62, 67, 71], [50, 57, 62, 66]];

/** The music of the last chapter. In the film the piano starts our theme and is cut off. Here, at the very end, it gets to finish. */
export const finale = ({ play, all, sing, key, air, braam, flow, hit, held, grow, CALL, ANSWER, STOLEN }: Hands): Record<Story, (b: Bus, t: number, at: number) => void> => {
  const s = (id: SoundId, out: AudioNode, at: number, gain: number, rate = 1, pan = 0) => hit(id, out, at, { gain, rate, pan });
  return {
    /** The engine is dying and the great ship is leaving. */
    adrift(b, t) {
      all('strings', b.hall, [40, 47], t, held(5.8, 0.3, 1.2, 0.3), [[0, 380], [5.8, 1500]]); play('strings', b.hall, 52, t + 1.2, held(4.5, 0.2, 1.5, 0.3)); all('choir', b.far, [64, 66], t + 1.3, held(4.4, 0.24, 1.4, 0.4)); play('pedal', b.hall, 28, t + 1.3, grow(4.4, 0.6, 0.2, 0.2)); s('roar', b.far, t + 1.6, 0.35, 0.45);
      for (const [i, k] of [2.5, 3.1, 4, 4.5, 5.1].entries()) { s('armor', b.fx, t + k, 0.3, 0.4 + i * 0.04, -0.3); s('hurt', b.fx, t + k, 0.35, 0.8); } for (const k of [4.4, 5]) s('heart', b.fx, t + k, 0.8); all('strings', b.hall, [76, 78], t + 3.2, grow(2.5, 0.2, 0.06));
    },
    /** Nothing under your feet but the city. The music lets go too. */
    leap(b, t) { air(b.fx, t, 'bandpass', [[0, 420], [0.5, 1500], [0.95, 700]], [[0, 0], [0.15, 0.34], [0.6, 0.5], [0.92, 0.05], [1, 0]], 0.5); play('flute', b.far, 88, t, held(1.1, 0.12, 0.3, 0.3)); s('armor', b.fx, t + 0.9, 0.9, 0.5); s('impact', b.fx, t + 0.9, 0.5, 1.5); s('breath', b.fx, t + 0.95, 0.5); },
    /** It was asleep. It has been waiting for somebody to ask nicely. */
    waking(b, t) { play('pedal', b.hall, 28, t, grow(1.05, 0.7, 0.05)); all('choir', b.hall, [52, 59, 64], t, grow(1.05, 0.34, 0.05)); flow('flute', b.hall, [64, 71, 76, 83], t + 0.1, t + 1, 0.1, x => 0.08 + x * 0.22); play('strings', b.hall, 52, t, grow(1.05, 0.34, 0.05), { bend: 12 }); s('creak', b.fx, t + 0.2, 0.35, 0.8); },
    /** Straight up, with everything it has. */
    ascend(b, t) {
      braam(b, t, 28, 3.2, 0.55); s('impact', b.fx, t, 0.9, 0.9); s('launch', b.fx, t, 0.9, 0.55); air(b.fx, t, 'bandpass', [[0, 240], [2, 1500], [3.4, 900], [4.6, 200]], [[0, 0], [0.3, 0.42], [2, 0.75], [3, 0.6], [4.6, 0]], 0.5);
      sing('full', b.hall, CALL.slice(0, 7), t, 0.44, 0, 0.34, { last: 0.6, grow: 0.8 }); sing('full', b.hall, CALL.slice(0, 7), t, 0.44, 12, 0.3, { last: 0.6, grow: 0.8 }); sing('strings', b.hall, CALL.slice(0, 7), t, 0.44, 12, 0.34, { last: 0.6, grow: 0.6 });
      ([[0, 1.32, [40, 52, 59, 64]], [1.32, 2.42, [38, 50, 57, 62]], [2.42, 3.74, [36, 52, 55, 60]], [3.74, 4.5, [35, 50, 55, 59]]] as [number, number, number[]][]).forEach(([x, y, ch], i) => { const k = 0.6 + i * 0.15, len = y - x + 0.12; play('pedal', b.hall, ch[0], t + x, held(len, 0.55 * k, 0.04, 0.12)); all('strings', b.hall, ch, t + x, held(len, 0.26 * k, 0.05, 0.12)); all('choir', b.hall, ch.slice(1), t + x, held(len, 0.28 * k, 0.1, 0.15)); });
      for (let i = 0; i < 16; i++) hit('drum', b.dry, t + i * 0.22, { gain: (i % 4 ? 0.4 : 0.75) + i * 0.015, rate: i % 2 ? 1.2 : 0.92 });
    },
    /** The air is gone, and all the noise with it. Then the whole Earth comes into the window. */
    above(b, t) {
      for (const [i, k] of [0.3, 3.2, 5.8].entries()) s('breath', b.fx, t + k, 0.34 - i * 0.05); all('strings', b.far, [76, 83], t, held(7, 0.16, 1.6, 1.2)); play('flute', b.far, 88, t + 0.4, held(5.6, 0.1, 2, 2)); all('choir', b.hall, [59, 64, 67], t + 1.4, held(5, 0.26, 1.8, 0.8)); play('pedal', b.hall, 28, t + 1.4, held(5, 0.5, 1.8, 0.8)); all('full', b.hall, [40, 52, 59, 64], t + 1.6, grow(4.9, 0.32, 0.5, 0.05), [[0, 500], [4.9, 3600]]);
      sing('strings', b.hall, CALL.slice(0, 5), t + 1.4, 0.8, 12, 0.3, { last: 1.2, soft: 0.25 }); sing('flute', b.hall, CALL.slice(0, 5), t + 1.4, 0.8, 12, 0.26, { last: 1.2, soft: 0.2 });
    },
    /** One bar of the chase. `at` counts the bars. */
    gallop(b, t, at) { const ch = BARS[at % 4], k = at % 8 > 3 ? 1 : 0.75; flow('strings', b.dry, ch, t, t + 4 * BEAT, BEAT / 2, () => 0.33 * k, 3400); play('strings', b.hall, ch[0] - 12, t, held(4 * BEAT, 0.3 * k, 0.05, 0.2), { cut: [[0, 900]] }); if (at % 8 > 3) all('choir', b.hall, [ch[1], ch[2]], t, held(4 * BEAT, 0.2, 0.3, 0.3)); },
    /** What they made of our theme, deep in the brass. */
    bent(b, t) { sing('full', b.hall, STOLEN, t, BEAT, -12, 0.32, { cut: 1500, last: 1.8 }); sing('pedal', b.hall, STOLEN.slice(0, 4), t, BEAT, -24, 0.4, { last: 0.6 }); braam(b, t, 28, 2.6, 0.32); },
    /** Something huge has just gone out. `at` 0 to 1: how near the end is. */
    triumph(b, t, at) { const k = 0.75 + at * 0.35; braam(b, t, 28, 2.8, 0.4 * k); sing('full', b.hall, CALL.slice(0, 7), t + 0.25, BEAT, 0, 0.32 * k, { last: 1.4, grow: 0.5 }); sing('strings', b.hall, CALL.slice(0, 7), t + 0.25, BEAT, 12, 0.32 * k, { last: 1.4, grow: 0.5 }); if (at > 0.4) sing('full', b.hall, CALL.slice(0, 7), t + 0.25, BEAT, 12, 0.28 * k, { last: 1.4, grow: 0.5 }); ([[0, [52, 59, 64]], [3, [50, 57, 62]], [5.5, [48, 55, 60]], [7, [47, 55, 62]]] as [number, number[]][]).forEach(([x, ch], i) => all('choir', b.hall, ch, t + 0.25 + x * BEAT, held((i === 3 ? 3 : 2.6) * BEAT, 0.22 * k, 0.15, 0.3))); },
    /** The door wants back what came out of it. Everything climbs, for seven seconds, until it shuts. */
    undone(b, t, len) {
      braam(b, t, 28, 3.4, 0.6); braam(b, t + len * 0.36, 27, 3, 0.55); braam(b, t + len * 0.66, 26, 2.6, 0.6); play('strings', b.hall, 52, t + 0.4, grow(len - 0.42, 0.42, 0.05), { bend: 19 }); play('strings', b.hall, 59, t + 0.4, grow(len - 0.42, 0.34, 0.05), { bend: 17 }); all('choir', b.hall, [52, 58, 64, 65], t + 0.6, grow(len - 0.62, 0.42, 0.05)); all('full', b.hall, [40, 46, 52, 58], t + 1, grow(len - 1.02, 0.36, 0.05), [[0, 400], [len - 1, 7000]]); play('pedal', b.hall, 28, t + 0.5, grow(len - 0.52, 0.8, 0.05));
      air(b.deep, t, 'bandpass', [[0, 90], [len, 420]], grow(len, 1.5, 0.05)); air(b.dry, t + 1.5, 'bandpass', [[0, 260], [len - 1.5, 5200]], grow(len - 1.5, 0.2, 0.05)); s('roar', b.deep, t + 1, 0.9, 0.5); s('shriek', b.deep, t + len * 0.55, 0.8, 0.5); for (let i = 0; i < 18; i++) hit('drum', b.dry, t + len - 4 + i * 0.22, { gain: 0.35 + i * 0.03, rate: i % 2 ? 1.2 : 0.92 });
    },
    /** Shut. For a moment there is no sound anywhere. */
    shut(b, t) { s('impact', b.deep, t, 1.1, 1.1); s('impact', b.far, t, 0.22, 0.9); play('flute', b.dry, 96, t + 0.1, held(3, 0.016, 0.3, 2)); s('heart', b.fx, t + 1, 0.55); s('breath', b.fx, t + 1.3, 0.42); s('heart', b.fx, t + 2, 0.42); },
    /** Alone at the piano again. This time nobody interrupts. */
    tuesday(b, t) {
      const { beat, call } = TUNE, a = t + call, B = (x: number) => a + x * beat; sing('piano', b.hall, CALL, t, beat, 0, 0.7, { last: 1.2 }); sing('piano', b.hall, ANSWER, a, beat, 0, 0.74, { last: 4 }); sing('strings', b.hall, ANSWER, a, beat, 0, 0.26, { last: 4.6, soft: 0.25, grow: 0.5 }); sing('flute', b.far, ANSWER, a, beat, 12, 0.16, { last: 4, soft: 0.2 });
      for (const [x, n] of [[0, 40], [3, 38], [5.5, 36], [7, 35]]) key(n, b.hall, t + x * beat, 0.42); for (const [x, n] of [[0, 36], [1.5, 45], [3, 43], [4, 40], [5, 38], [6.5, 31], [6.5, 43]]) key(n, b.hall, B(x), 0.5);
      all('strings', b.hall, [52, 59], t + 0.4, held(call - 0.2, 0.14, 2.5, 1)); s('breath', b.fx, t + 1.2, 0.2);
      ([[0, 1.5, [48, 55, 60, 64]], [1.5, 3, [45, 57, 60, 64]], [3, 4, [47, 55, 62, 67]], [4, 5, [52, 59, 64, 67]], [5, 6.5, [50, 57, 60, 66]], [6.5, 13, [43, 55, 59, 62, 67]]] as [number, number, number[]][]).forEach(([x, y, ch], i) => { const len = (y - x) * beat + 0.3, k = 0.6 + i * 0.1, last = i === 5; all('strings', b.hall, ch, B(x), held(len, (last ? 0.27 : 0.17) * k, last ? 0.5 : 0.25, last ? 3.4 : 0.35)); all('choir', b.hall, ch.slice(1), B(x), held(len, (last ? 0.26 : 0.16) * k, 0.4, last ? 3.4 : 0.35)); play('pedal', b.hall, ch[0] - 12, B(x), held(len, 0.3 * k, 0.2, last ? 3 : 0.3)); if (last) all('full', b.hall, ch, B(x), [[0, 0], [1.6, 0.27], [2.6, 0.27], [len, 0]], [[0, 700], [1.6, 2600], [len, 600]]); });
    },
  };
};
