import { describe, expect, test } from 'vitest';
import { STEPS } from '../src/tour/map';
import { bend, doppler, gamma, heatColour, oldLight, warpOf } from '../src/tour/warp';

const D = Math.PI / 180, unitsOf = (name: string) => STEPS.find(s => s.name === name)!.units;
describe('what the sky does close to light speed', () => {
  test('a ship at rest sees the sky as it is', () => { for (const c of [-1, -0.3, 0, 0.8, 1]) { expect(bend(0, c)).toBeCloseTo(c, 9); expect(doppler(0, c)).toBeCloseTo(1, 9); } });
  test('stars slide forward: at 99% a star that stood beside you is 8 degrees from the nose', () => { const a = Math.acos(bend(0.99, 0)) / D; expect(a).toBeGreaterThan(7.5); expect(a).toBeLessThan(8.6); });
  test('straight ahead and straight behind stay where they are', () => { for (const b of [0.1, 0.5, 0.99]) { expect(bend(b, 1)).toBeCloseTo(1, 9); expect(bend(b, -1)).toBeCloseTo(-1, 9); } });
  test('light ahead gets quicker, light behind slower, by the same factor', () => { for (const b of [0.1, 0.5, 0.9]) { expect(doppler(b, 1)).toBeGreaterThan(1); expect(doppler(b, 1) * doppler(b, -1)).toBeCloseTo(1, 9); } expect(doppler(0.5, 1)).toBeCloseTo(Math.sqrt(3), 6); });
  test('clocks on board: at 99% one second is seven at home', () => { expect(gamma(0.99)).toBeCloseTo(7.09, 2); });
  test('hot bodies are blue, cool ones red', () => { const cool = heatColour(2800), hot = heatColour(15000), sun = heatColour(5800); expect(cool[0]).toBeGreaterThan(cool[2] * 2); expect(hot[2]).toBeGreaterThan(hot[0]); expect(Math.abs(sun[0] - sun[2])).toBeLessThan(0.35); for (const c of [cool, hot, sun]) expect(Math.max(...c)).toBeCloseTo(1, 6); });
  test('the oldest light in the sky: 2.7 degrees above nothing, until you race into it', () => { expect(oldLight(0)).toBeCloseTo(2.725, 3); /* It glows like a lamp only when a second on board is about 550 at home. */ const b = Math.sqrt(1 - 1 / 550 ** 2); expect(oldLight(b)).toBeGreaterThan(2900); expect(oldLight(b)).toBeLessThan(3100); });
});
describe('how the ship shows its speed', () => {
  test('nothing at all in orbit', () => { const w = warpOf(unitsOf('Orbit speed'), 0); expect(w.beta).toBeLessThan(0.01); expect(w.aura).toBe(0); expect(w.stream).toBe(0); expect(w.core).toBe(0); });
  test('it is the true speed that folds the sky', () => { expect(warpOf(unitsOf('A tenth of light'), 0).beta).toBeCloseTo(0.1, 2); expect(warpOf(unitsOf('Half of light'), 0).beta).toBeCloseTo(0.5, 2); });
  test('every step is more than the one before', () => { let was = warpOf(0, 0); for (const s of STEPS.slice(1)) { const w = warpOf(s.units, 0); for (const k of ['beta', 'aura', 'stream', 'core', 'deep'] as const) expect(w[k], `${s.name} ${k}`).toBeGreaterThanOrEqual(was[k] - 1e-9); was = w; } });
  test('at light speed the sky is one bright place ahead, and the ship glows', () => { const w = warpOf(unitsOf('Light speed'), 0); expect(w.beta).toBeGreaterThan(0.97); expect(w.beta).toBeLessThan(1); expect(w.aura).toBeGreaterThan(0.6); expect(w.core).toBeGreaterThan(0.4); });
  test('beyond light is another place than light speed', () => { const a = warpOf(unitsOf('Light speed'), 0), b = warpOf(unitsOf('Far beyond light'), 0); expect(a.deep).toBeLessThan(0.15); expect(b.deep).toBeGreaterThan(0.9); expect(b.stream).toBeGreaterThan(a.stream); });
  test('a leap between stars is the fastest of all, and comes and goes softly', () => { expect(warpOf(0, 1).deep).toBeGreaterThan(0.95); let was = 0; for (let l = 0; l <= 1; l += 0.02) { const s = warpOf(0, l).stream; expect(Math.abs(s - was)).toBeLessThan(0.12); was = s; } });
  test('everything stays between 0 and 1', () => { for (let v = 0; v < 200; v += 3) for (const l of [0, 0.5, 1]) for (const x of Object.values(warpOf(v, l))) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1); } });
});
