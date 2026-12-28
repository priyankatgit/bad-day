import type { P3, Solid } from './eva';

const Y = -4.2;
/** Where the ship waits while you are outside, and the place in front of its open hatch. */
export const PARK: P3 = [0, -8.4, 50], HATCH: P3 = [0.6, -5.2, 42.5];
/** The wing that is still rolled up when you come. It grows while it rolls out. */
export const rolled = (k: number): Solid => ({ c: [-32.5, 1.15, 2.6 + 9.1 * k], h: [3.25, 0.12 + 0.4 * (1 - k), 0.3 + 9.1 * k] });
/** The rooms, beams and wings of the station, as your body feels them. The model in drift.ts has the same measures. */
export const STATION: Solid[] = [
  { c: [0, 0, 0], h: [47.2, 1.85, 1.65] },
  ...[-45, -32.5, 32.5, 45].flatMap(x => [1, -1].map(s => ({ c: [x, 0, s * 19.6] as P3, h: [4.9, 0.3, 18] as P3 }))),
  ...[-45, -32.5, 32.5, 45].flatMap(x => [1, -1].filter(s => s < 0 || x !== -32.5).map(s => ({ c: [x, 1.15, s * 11.7] as P3, h: [3.25, 0.12, 9.2] as P3 }))),
  { c: [0, -0.88, -12.75], h: [1.65, 0.65, 10.1] }, { c: [-10.5, 0.62, -12.6], h: [1.65, 0.8, 10.1] }, { c: [10.5, 0.62, -12.6], h: [1.65, 0.8, 10.1] },
  { a: [0, Y, -33], b: [0, Y, 16.2], r: 2.25 }, { a: [0, Y, 17], b: [0, Y, 21.6], r: 1.95 }, { a: [0, Y, -34], b: [0, Y, -40.9], r: 1.4 },
  { a: [-12, Y, 9.6], b: [7.6, Y, 9.6], r: 2.25 }, { a: [-10, -2.6, 9.6], b: [-10, 0.7, 9.6], r: 2.15 }, { a: [-5.8, Y, -5.6], b: [6.2, Y, -5.6], r: 2.1 }, { a: [0, -6, -5.6], b: [0, -9.4, -5.6], r: 1.75 }, { a: [0, -2, 1], b: [0, -1.6, 1], r: 0.95 },
  { a: [0, -6.4, -23], b: [0, -13, -23], r: 1.4 }, { c: [0, -12.8, -23], h: [4.75, 0.2, 0.95] }, { c: [0, Y, -40.6], h: [4.75, 0.2, 0.95] }, { c: [-8.4, Y, -29.5], h: [5.7, 0.2, 1.65] }, { c: [8.4, Y, -29.5], h: [5.7, 0.2, 1.65] },
  { a: [2, 1.8, 2], b: [4, 5.4, 4.5], r: 0.4 }, { a: [4, 5.4, 4.5], b: [9, 7.6, 7], r: 0.4 }, { a: [9, 7.6, 7], b: [13, 4.4, 10.5], r: 0.4 }, { a: [13, 4.4, 10.5], b: [14.6, 1.6, 12.6], r: 0.4 },
  ...[-18, 20, 6].map(x => ({ a: [x, 2, 1.8] as P3, b: [x, 2.7, 1.9] as P3, r: 0.85 })),
];
