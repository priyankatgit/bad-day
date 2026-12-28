import { describe, expect, it } from 'vitest';
import { createSharp } from '../src/render/sharp';

/** Plays for some seconds on a device whose time per picture depends on how sharp it is. */
const play = (s: ReturnType<typeof createSharp>, seconds: number, cost: (scale: number) => number) => { let t = 0; while (t < seconds * 1000) { const ms = cost(s.scale); t += ms; s.frame(ms); } return s.scale; };

describe('sharpness of the picture', () => {
  it('stays when the device is quick', () => expect(play(createSharp(1.5, 0.8), 30, () => 16.7)).toBe(1.5));
  it('gives way until the game runs smoothly, and no further', () => {
    const cost = (k: number) => 4 + 14 * k * k, end = play(createSharp(1.5, 0.8), 30, cost); expect(cost(end)).toBeLessThan(19); expect(end).toBeGreaterThan(0.85);
  });
  it('never goes below the least', () => expect(play(createSharp(1.5, 0.8), 60, k => 60 * k + 20)).toBeCloseTo(0.8, 5));
  it('is quicker to give way on a very slow device', () => { const slow = createSharp(1.5, 0.8), slower = createSharp(1.5, 0.8); play(slow, 3, k => 14 * k); play(slower, 3, k => 30 * k); expect(slower.scale).toBeLessThan(slow.scale); });
  it('comes back when giving way did not help: a phone that saves its battery draws 30 pictures a second whatever we do', () => {
    const s = createSharp(1.5, 0.8); expect(play(s, 20, () => 33.3)).toBe(1.5); expect(play(s, 20, () => 33.3)).toBe(1.5);
  });
  it('still gives way later if a battery-saving phone becomes slower than that', () => { const s = createSharp(1.5, 0.8); play(s, 20, () => 33.3); expect(play(s, 15, k => Math.max(33.3, 45 * k))).toBeLessThan(1.1); });
  it('shrugs off one hiccup', () => { const s = createSharp(1, 0.6); play(s, 3, () => 16); s.frame(190); s.frame(190); expect(play(s, 3, () => 16)).toBe(1); });
  it('makes the finished picture smaller too, but only when nothing else is left', () => {
    const run = (cost: (scale: number, whole: number) => number, seconds = 30) => { const s = createSharp(0.64, 0.42, 0.6); let t = 0; while (t < seconds * 1000) { const ms = cost(s.scale, s.whole); t += ms; s.frame(ms); } return [s.scale, s.whole]; };
    expect(run(() => 16)).toEqual([0.64, 1]); const mid = run(k => 4 + 45 * k * k); expect(mid[0]).toBeLessThan(0.6); expect(mid[1]).toBe(1);
    const old = run((k, w) => 6 + 22 * w * w + 10 * k * k); expect(old[0]).toBeCloseTo(0.42, 5); expect(old[1]).toBeLessThan(0.8); expect(old[1]).toBeGreaterThanOrEqual(0.6);
    /* Saving its battery: all as it was. */ expect(run(() => 33.3)).toEqual([0.64, 1]);
  });
});
