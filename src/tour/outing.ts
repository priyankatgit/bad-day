import { gap, type P3, type Solid } from './eva';
import type { Tale } from './tales';

/** Something to look at from close by. at: its middle, size: how far it reaches from there, stand: a good place to see it from, near: how close you have to be for its story. */
export interface Thing extends Tale { at: P3; size: number; stand: P3; near: number; /** Its name stands there from the start. */ called?: boolean }
/** The bag that got away, the wing that is still rolled up, and how long and wide it becomes. */
export const BAG: P3 = [-11.5, -8.6, 27], ROLL = { at: [-32.5, 1.15, 2.6] as P3, long: 18.2, wide: 6 };
/** What the station and those who built it have to tell. Everything is checked; the sources stand in the notes on the tour. */
export const OUTSIDE: Thing[] = [
  { id: 'line', name: 'Your line', story: 'In 1965 Alexei Leonov was the first person to float outside, on a line five metres long, for about 12 minutes.', at: [0.6, -6.1, 46.6], size: 1.3, stand: [0.6, -5.2, 41], near: 24 },
  { id: 'bag', name: 'The lost tool bag', story: 'In November 2023 a bag of tools got away from two astronauts. People saw it from the ground with binoculars.', at: BAG, size: 0.5, stand: [-9.6, -7.6, 28.4], near: 14, called: true },
  { id: 'cupola', name: 'The Cupola', story: 'The Cupola, the best window there is. Six panes look to the sides, and one straight down at the Earth.', at: [0, -10.1, -5.6], size: 1.6, stand: [-2.6, -13.2, -0.6], near: 22, called: true },
  { id: 'roll', name: 'The wing that rolls out', story: 'New wings came up rolled like carpets. The eighth and last was fitted in November 2026. They give a third more power.', at: [-32.5, 1.15, 2.8], size: 1.4, stand: [-27.4, 3.4, 8.4], near: 20, called: true },
  { id: 'arm', name: 'The robot arm', story: 'This arm is more than 17 metres long, with a hand at each end. It walks along the station, end over end.', at: [9, 7.6, 7], size: 1.2, stand: [10.4, 6.6, 15], near: 22 },
  { id: 'oldest', name: 'The first piece', story: 'This room flew up first, all alone, in November 1998. Everything else was joined to it, piece by piece.', at: [0, -4.2, -15], size: 2.6, stand: [-7.6, -8.4, -14.4], near: 18 },
  { id: 'cold', name: 'Hot and cold', story: 'These white wings throw the warmth away. In the sunshine it is 121 °C out here, and minus 157 in the shade.', at: [10.5, 0.4, -12.8], size: 2.4, stand: [16.4, 4.4, -8.6], near: 18 },
];
/** Is the way from the eye free? */
export function seesIt(eye: P3, t: { at: P3; size: number }, solids: readonly Solid[]): boolean {
  const d: P3 = [t.at[0] - eye[0], t.at[1] - eye[1], t.at[2] - eye[2]], l = Math.hypot(...d), end = l - t.size - 0.5; for (let s = 0.7; s < end;) { const g = gap([eye[0] + d[0] * s / l, eye[1] + d[1] * s / l, eye[2] + d[2] * s / l], solids).d; if (g < 0.04) return false; s += Math.max(0.25, g); } return true;
}
/** Where the pack takes you while you lean back, what you look at there, and for how long. what: something to do. */
export const ROUND: { p: P3; look: P3; stay: number; what?: 'bag' | 'roll' }[] = [
  { p: [-9.6, -7.4, 28.6], look: BAG, stay: 7, what: 'bag' },
  { p: [-26.6, 3.8, 9.6], look: [-32.5, 1.2, 9], stay: 15, what: 'roll' },
  { p: [-7.4, 5.8, 17], look: [2, -3, -2], stay: 7 },
  { p: [-3.4, -13.4, 0.4], look: [0, -10.2, -5.6], stay: 9 },
  { p: [3.4, -15.4, 22], look: [2, -26, 44], stay: 8 },
];

const LANDS: [string, [number, number][]][] = [
  ['India', [[7.6, 77.2], [8.2, 78.4], [11, 80], [15.6, 80.4], [17.5, 83], [20.5, 87], [21.7, 89], [26, 89.6], [26.6, 88.2], [27.4, 84.4], [28.7, 80.4], [30.6, 79.2], [32.6, 78.6], [34.6, 77.4], [34.4, 74.2], [31, 74.4], [28, 72], [24.6, 71], [23.6, 68.3], [20.8, 70.4], [21, 72.6], [15.4, 73.6], [11, 75.6]]],
];
/** In plain words what you fly over. */
export function below(lat: number, lon: number): string {
  for (const [name, l] of LANDS) { let in1 = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [a, b] = l[i], [c, d] = l[j]; if (a > lat !== c > lat && lon < (d - b) * (lat - a) / (c - a) + b) in1 = !in1; } if (in1) return name; }
  if (lat > 25 && lat < 40 && lon > 72 && lon < 104) return 'The Himalaya and Tibet'; if (lat > 25 && lat < 40 && lon >= 104 && lon < 122) return 'China'; if (lat < 25 && lat > -45 && lon > 43 && lon < 98) return 'Indian Ocean'; if (lon > 122 || lon < -80) return 'The Pacific'; if (lon > -60 && lon < -8) return 'The Atlantic'; return lat > 40 ? 'Asia' : 'The sea';
}
