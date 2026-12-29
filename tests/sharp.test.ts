import { describe, expect, it } from 'vitest';
import { chipOf, createSharp, filmSize } from '../src/render/sharp';

/** Plays for some seconds on a device whose time per picture depends on how sharp it is. */
const play = (s: ReturnType<typeof createSharp>, seconds: number, cost: (scale: number) => number) => { let t = 0; while (t < seconds * 1000) { const ms = cost(s.scale); t += ms; s.frame(ms); } return s.scale; };

it('knows a graphics card from a small chip', () => {
  const is = (n: string, phone = false) => chipOf(n, phone);
  for (const n of ['ANGLE (NVIDIA, NVIDIA T600 Laptop GPU (0x00001FB7) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'NVIDIA GeForce GTX 980, or similar', 'ANGLE (AMD, AMD Radeon RX 6800 XT (0x000073BF) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics (0x000056A0) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'AMD Radeon Pro 5500M OpenGL Engine']) expect(is(n), n).toBe('card');
  for (const n of ['ANGLE (Intel, Intel(R) UHD Graphics (0x00009A60) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Google SwiftShader', 'Microsoft Basic Render Driver']) expect(is(n), n).toBe('weak');
  for (const n of ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)', '']) expect(is(n), n).toBe('strong'); expect(is('Apple GPU', true)).toBe('phone');
});
it('gives the film every point of a large screen on a graphics card, and fewer where that would be too much', () => {
  expect(filmSize(3840, 2160, 1, 'card')).toEqual({ w: 3840, h: 2160, dots: 1 }); expect(filmSize(1920, 1080, 1, 'weak')).toEqual({ w: 1920, h: 1080, dots: 1 });
  for (const [k, most] of [['phone', 3.4e6], ['weak', 4.2e6], ['strong', 4.2e6]] as const) { const s = filmSize(3840, 2160, 2, k); expect(s.w * s.h).toBeLessThan(most * 1.001); expect(s.w / s.h).toBeCloseTo(16 / 9, 2); expect(s.dots).toBeCloseTo(2 * s.w / 3840, 2); } expect(filmSize(0, 0, 1, 'phone').w).toBe(2);
});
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
  it('comes all the way back after a stutter that was not its fault', () => {
    const s = createSharp(1, 0.6); play(s, 5, () => 16); for (let i = 0; i < 30; i++) s.frame(110); expect(s.scale).toBeLessThan(0.9); play(s, 45, () => 16); expect(s.scale).toBe(1); expect(s.whole).toBe(1);
  });
  it('does not try again and again where the device cannot do more', () => {
    const s = createSharp(1, 0.4), cost = (k: number) => 4 + 24 * k * k; let t = 0, changes = 0, slow = 0; while (t < 300e3) { const ms = cost(s.scale); t += ms; if (s.frame(ms) && t > 20e3) changes++; if (t > 20e3 && ms > 19) slow += ms; } expect(changes).toBeLessThan(10); expect(slow / 280e3).toBeLessThan(0.02); expect(cost(s.scale)).toBeLessThan(19);
  });
  it('does not seesaw on a device that keeps up for some seconds and then gets slow', () => {
    const s = createSharp(1, 0.5); let t = 0, at = 0, was = s.scale, changes = 0; while (t < 600e3) { const ms = s.scale > 0.75 && t - at > 4000 ? 24 : 16; t += ms; if (s.frame(ms)) { if (t > 30e3) changes++; if (s.scale !== was) { was = s.scale; at = t; } } } expect(changes).toBeLessThan(16);
  });
  it('tries again soon where another place begins', () => { const s = createSharp(1, 0.5); play(s, 200, k => 4 + 24 * k * k); expect(s.scale).toBeLessThan(0.85); s.hope(); expect(play(s, 20, () => 10)).toBe(1); });
  it('makes the finished picture smaller too, but only when nothing else is left', () => {
    const run = (cost: (scale: number, whole: number) => number, seconds = 30) => { const s = createSharp(0.64, 0.42, 0.6); let t = 0; while (t < seconds * 1000) { const ms = cost(s.scale, s.whole); t += ms; s.frame(ms); } return [s.scale, s.whole]; };
    expect(run(() => 16)).toEqual([0.64, 1]); const mid = run(k => 4 + 45 * k * k); expect(mid[0]).toBeLessThan(0.6); expect(mid[1]).toBe(1);
    const old = run((k, w) => 6 + 22 * w * w + 10 * k * k); expect(old[0]).toBeCloseTo(0.42, 5); expect(old[1]).toBeLessThan(0.8); expect(old[1]).toBeGreaterThanOrEqual(0.6);
    /* Saving its battery: all as it was. */ expect(run(() => 33.3)).toEqual([0.64, 1]);
  });
});
