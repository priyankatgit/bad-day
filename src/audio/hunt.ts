import { BOSS } from '../sim/boss';
import type { Hands } from './finale';
import type { Bus } from './score';

/** The music of the giant: it comes, it hunts you, it falls. */
export type Hunt = 'looming' | 'hunted' | 'timber' | 'fallen';
const BEAT = 60 / 132, BAR = 4 * BEAT;
/** Four bars, each leaning on a note that does not belong. */
const DARK = [[40, 47, 52, 53], [40, 46, 52, 53], [43, 50, 55, 56], [38, 45, 50, 51]];

export const hunt = ({ play, all, sing, air, braam, flow, hit, held, grow, CALL, STOLEN }: Hands): Record<Hunt, (b: Bus, t: number, at: number) => void> => ({
  /** The city holds its breath. With every step one more voice joins, too close to the last. Then nothing at all, while the face comes down. */
  looming(b, t) {
    const walk = BOSS.arrive * BOSS.walk, step = walk / BOSS.steps, left = BOSS.arrive - walk;
    play('pedal', b.hall, 28, t + 0.3, grow(walk - 0.1, 0.9, 0.12, 0.15)); play('strings', b.hall, 40, t + 0.6, grow(walk - 0.4, 0.34, 0.12, 0.1)); play('strings', b.hall, 41, t + step, grow(walk - step, 0.3, 0.12, 0.1)); air(b.dry, t, 'bandpass', [[0, 110], [walk, 520]], grow(walk, 0.4, 0.1));
    [52, 53, 58, 59, 64].forEach((n, i) => { const at = t + step * (i + 1) - 0.1, len = walk + 0.1 - step * (i + 1); if (len > 0.6) all('choir', b.hall, [n, n + 7], at, grow(len, 0.16 + i * 0.03, 0.1, 0.2)); braam(b, at + 0.1, 28 - (i > 2 ? 1 : 0), 1.5 + i * 0.2, 0.16 + i * 0.09); });
    play('strings', b.far, 88, t + walk + 0.1, held(left - 0.2, 0.1, 0.4, 0.3)); play('strings', b.far, 89, t + walk + 0.9, held(left - 1, 0.08, 0.6, 0.3)); for (const k of [0.7, 1.7, 2.5]) hit('heart', b.fx, t + walk + k, { gain: 0.7 });
  },
  /** One bar of the hunt. at: which bar, plus a thousand for every pair of eyes it has lost. */
  hunted(b, t, at) {
    const act = Math.floor(at / 1000), bar = at % 1000, ch = DARK[bar % 4], k = 0.8 + act * 0.12, turn = bar % 8;
    if (bar % 4 === 0) braam(b, t, ch[0] - 12, 2.4, 0.3 + act * 0.07); if (act > 0 && bar % 4 === 2) braam(b, t, ch[0] - 12, 1.5, 0.22);
    flow('strings', b.dry, [ch[0], ch[0], ch[0] + 1, ch[0], ch[1], ch[0], ch[3] - 12, ch[0]], t, t + BAR, BEAT / 2, () => 0.36 * k, 1500 + act * 1100); play('pedal', b.hall, ch[0] - 12, t, held(BAR + 0.1, 0.42 * k, 0.05, 0.2)); play('strings', b.hall, ch[1], t, held(BAR + 0.1, 0.18 * k, 0.1, 0.2));
    if (act > 0) { all('choir', b.hall, [ch[2] + 12, ch[3] + 12], t, held(BAR + 0.15, 0.2 * k, 0.25, 0.25)); if (turn > 3) flow('strings', b.dry, ch.map(n => n + 12), t, t + BAR, BEAT / 4, () => 0.17 * k, 3600); }
    // What they made of our theme, and from the last pair on, ours above it, refusing to stop.
    if (turn === 4) { sing('full', b.hall, STOLEN, t, BEAT, act > 1 ? 0 : -12, 0.24 + act * 0.05, { cut: 1500 + act * 900, last: 1.6 }); if (act > 1) sing('strings', b.hall, CALL.slice(0, 7), t, BEAT, 12, 0.34, { last: 1.4, grow: 0.5 }); }
    if (act > 1) all('full', b.hall, [ch[0], ch[1], ch[2]], t, held(BAR + 0.1, 0.17, 0.05, 0.2), [[0, 900], [BAR, 2400]]);
  },
  /** The last eye is out. No drums. One high note, while it leans. */
  timber(b, t) {
    const lands = BOSS.lands - 0.1; play('strings', b.far, 88, t, held(lands, 0.14, 0.5, 0.05)); play('flute', b.far, 100, t + 0.4, held(lands - 0.4, 0.05, 1, 0.05)); all('choir', b.hall, [52, 59], t + 1, grow(lands - 1, 0.26, 0.03, 0.1)); play('strings', b.hall, 64, t + BOSS.topples, grow(lands - BOSS.topples, 0.34, 0.03, 0.05), { bend: -14 }); play('pedal', b.hall, 40, t + BOSS.topples, grow(lands - BOSS.topples, 0.8, 0.03, 0.05), { bend: -12 });
  },
  /** It is down. The hero's call, wide and slow, and it runs on into the sound of rotors. */
  fallen(b, t) {
    braam(b, t, 28, 3.6, 0.5); play('pedal', b.hall, 28, t, held(6.4, 0.6, 0.05, 1.8)); const at = t + 0.9, beat = 0.56, tune = CALL.slice(0, 7); sing('full', b.hall, tune, at, beat, 0, 0.3, { last: 2.2, grow: 0.7 }); sing('strings', b.hall, tune, at, beat, 12, 0.32, { last: 2.2, grow: 0.6 }); sing('full', b.hall, tune, at, beat, 12, 0.2, { last: 2.2, grow: 0.9 });
    ([[0, 3, [52, 59, 64]], [3, 5.5, [50, 57, 62]], [5.5, 7, [48, 55, 60]], [7, 11, [47, 54, 59, 63]]] as [number, number, number[]][]).forEach(([x, y, ch], i) => { const len = (y - x) * beat + 0.3; all('choir', b.hall, ch, at + x * beat, held(len, 0.2 + i * 0.03, 0.2, i === 3 ? 1.6 : 0.3)); all('strings', b.hall, ch, at + x * beat, held(len, 0.16 + i * 0.02, 0.1, i === 3 ? 1.6 : 0.3)); });
  },
});
