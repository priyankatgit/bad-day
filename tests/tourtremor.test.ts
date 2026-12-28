import { describe, expect, it } from 'vitest';
import { rumble, shudder, steps, sway, type Tremor } from '../src/tour/tremor';
import { createFlight } from '../src/tour/fly';
import { placesFor } from '../src/tour/map';

const size = (o: Tremor) => Math.hypot(o.x, o.y, o.z) + 8 * Math.hypot(o.pitch, o.yaw, o.roll);
/** How far each picture lies from the middle of its two neighbours, against how far the whole thing swings. A flicker is about 2, a calm swing far below 1. */
const nervous = (f: (t: number) => number, rate: number) => { let bend = 0, most = 0; for (let i = 1; i < rate * 20; i++) { const a = f((i - 1) / rate), b = f(i / rate), c = f((i + 1) / rate); bend += Math.abs(b - (a + c) / 2); most = Math.max(most, Math.abs(b)); } return bend / (rate * 20) / most; };

describe('what shakes', () => {
  it('nothing, when there is no force', () => { for (const f of [shudder, sway, rumble]) expect(size(f(3.3, 0))).toBe(0); });
  it('the ship by some centimetres, never more, and far less when you sit in it', () => { let out = 0, inside = 0; for (let t = 0; t < 60; t += 0.05) { out = Math.max(out, size(shudder(t, 1))); inside = Math.max(inside, size(shudder(t, 1, true))); } expect(out).toBeGreaterThan(0.08); expect(out).toBeLessThan(0.3); expect(inside).toBeLessThan(0.04); });
  it('is a movement, not a flicker, even at thirty pictures a second', () => { for (const f of [(t: number) => shudder(t, 1).y, (t: number) => shudder(t, 1).pitch, (t: number) => rumble(t, 1).pitch]) expect(nervous(f, 30)).toBeLessThan(0.16); });
  it('the world behind stays almost still: less than a third of a point from one picture to the next', () => { for (const f of [(t: number) => sway(t, 1).pitch, (t: number) => sway(t, 1).yaw]) { let most = 0; for (let i = 1; i < 1200; i++) most = Math.max(most, Math.abs(f(i / 30) - (f((i - 1) / 30) + f((i + 1) / 30)) / 2)); expect(most * 1000).toBeLessThan(0.33); } });
});

describe('time in equal steps', () => {
  it('leaves nothing over', () => { expect(steps(1 / 60, 1 / 120)).toBe(2); expect(steps(1 / 58, 1 / 120)).toBe(3); expect(steps(1 / 240, 1 / 120)).toBe(1); expect(steps(1 / 30, 1 / 120)).toBe(4); expect(steps(9, 1 / 120)).toBe(260); });
  it('so the way through space is smooth although the pictures never come at quite the same distance', () => {
    const f = createFlight(placesFor('home', new Date('2026-12-28T12:00:00Z')), 'earth'), none = { x: 0, y: 0, faster: false, slower: false }; f.goTo('jupiter'); let seed = 7; const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647; const row: [number, number, number, number][] = []; let t = 0;
    for (let i = 0; i < 900 && !f.arrived; i++) { const dt = (0.9 + 0.2 * dice()) / 30; f.step(dt, none); t += dt; row.push([t, ...f.s.p]); }
    let worst = 0; for (let i = 60; i < row.length - 1; i++) { const [a, b, c] = [row[i - 1], row[i], row[i + 1]], v0 = [1, 2, 3].map(k => (b[k] - a[k]) / (b[0] - a[0])), v1 = [1, 2, 3].map(k => (c[k] - b[k]) / (c[0] - b[0])), v = Math.hypot(...v1); if (v > 0.6) worst = Math.max(worst, Math.hypot(v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]) / v); } expect(worst).toBeLessThan(0.16);
  });
});
