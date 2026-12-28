/** The way from the pad to orbit, in numbers. Times are those of Artemis II, 1 April 2026; heights and speeds between them are close, not exact. */
export const MARKS = { ignition: -6.36, liftoff: 0, tower: 7, sound: 56, maxq: 72, boosters: 129, cutoff: 482, core: 494 };
const S = (t: number) => t * t * (3 - 2 * t), table = (k: [number, number][], x: number, round = false): number => { if (x <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (x <= k[i][0]) { const t = (x - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * (round ? S(t) : t); } return k[k.length - 1][1]; };
/** Seconds on screen, and seconds of the mission. The moments worth seeing run at their real speed. */
const SHOW: [number, number][] = [[0, -11], [4.64, -6.36], [11, 0], [24, 13], [36, 56], [41, 72], [48, 123], [54, 129], [68, 143], [79, 474], [87, 482], [95.5, 494], [109, 512]];
export const END = SHOW[SHOW.length - 1][0];
export const missionAt = (s: number): number => table(SHOW, Math.max(0, Math.min(END, s)));
export const screenAt = (m: number): number => table(SHOW.map(([a, b]) => [b, a]), m);
/** The last seconds: the ship's own engines carry it out, from the lowest orbit until the Earth is round. Kilometres on top of the mission's own height. */
export const OUT = 2300;
/** At the end the nose points down towards home, in degrees under level. */
export const NOSE = 33;
export const climbAt = (s: number): number => { const k = Math.max(0, Math.min(1, (s - END + 9) / 9)), e = k * k * k * (k * (6 * k - 15) + 10); return 163 * (Math.pow(OUT / 163, e) - 1); };
/** Kilometres over the pad. */
const ALT: [number, number][] = [[0, 0], [3, 0.012], [7, 0.1], [13, 0.42], [25, 1.7], [40, 4.4], [56, 8.4], [72, 13.6], [100, 28], [129, 47], [141, 56], [200, 92], [300, 133], [400, 152], [482, 161], [512, 163]];
export const altAt = (m: number): number => { if (m <= 0) return 0; if (m < 13) return 0.42 * (m / 13) ** 2.35; return table(ALT, m); };
export const kmhAt = (m: number): number => (m <= 0 ? 0 : table([[0, 0], [7, 130], [13, 270], [25, 540], [40, 860], [56, 1235], [72, 1720], [100, 3300], [129, 5100], [141, 5300], [200, 7600], [300, 13200], [400, 21000], [482, 28000], [512, 28000]], m));
/** How far it has leaned over: 0 straight up, a quarter turn is level with the ground. */
export const noseAt = (m: number): number => table([[0, 0], [10, 0], [25, 0.14], [72, 0.5], [129, 0.86], [200, 1.16], [300, 1.38], [420, 1.53], [494, Math.PI / 2]], m);
/** Times your own weight. */
export const gAt = (m: number): number => table([[-0.3, 1], [0.4, 1.35], [20, 1.55], [56, 1.7], [72, 1.65], [100, 2.2], [124, 2.4], [130, 1.05], [200, 1.4], [330, 2.1], [450, 3.2], [481, 3.4], [482.6, 0]], m);
/** How hard the air pushes: nothing at the bottom, most at max q, nothing again in space. */
export const pushAt = (m: number): number => table([[0, 0], [20, 0.12], [56, 0.75], [72, 1], [90, 0.7], [115, 0.18], [135, 0.02], [150, 0]], m, true);
export const LINES: { from: number; to: number; text: string }[] = [
  { from: -10.6, to: -6.6, text: '98 metres of rocket, and you sit at the very top.' }, { from: -6, to: -0.6, text: 'Four engines start. The rocket is still held down.' }, { from: 0.2, to: 5.6, text: 'The two boosters light. Nobody can switch them off.' }, { from: 7, to: 12.4, text: 'Clear of the tower.' },
  { from: 46, to: 60, text: 'Faster than sound.' }, { from: 66, to: 110, text: 'Max q. Here the air pushes hardest.' }, { from: 128.6, to: 134.5, text: 'The boosters are empty. They fall back to the sea.' }, { from: 180, to: 400, text: 'Above nearly all the air. The sky is black by day.' }, { from: 482.2, to: 490, text: 'Engines off. You weigh nothing.' }, { from: 495, to: 506, text: 'The core stage has done its work.' },
];
export const lineAt = (m: number): string => LINES.find(l => m >= l.from && m <= l.to)?.text ?? '';
export function countText(m: number): string { if (m < 0) return `T minus ${Math.ceil(-m)}`; const s = Math.floor(m); return `T plus ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
