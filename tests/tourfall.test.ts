import { describe, expect, test } from 'vitest';
import { barsOver, createFall, curve, farAt, heatDial, heightAt, powerOf, pressAt, speedAt } from '../src/tour/fall';
import { height, middle } from '../src/tour/heights';
import { WORLDS, WORLD_IDS } from '../src/tour/worlds';

const all = WORLD_IDS.map(id => WORLDS[id]);
describe('what the heat dial says', () => {
  test('the shield gets as hot on Mars as the line on screen says', () => { const w = WORLDS.mars, b = w.entry.beats.find(x => x.kind === 'heat')!; expect(b.line).toContain('1,300 °C'); let most = 0; for (let p = 0; p <= 1; p += 0.002) { const [name, c] = heatDial(w, powerOf(b, p)); if (name === 'Heat shield') most = Math.max(most, parseInt(c.replace(',', ''))); } expect(most).toBeGreaterThan(1250); expect(most).toBeLessThan(1350); });
  test('without fire it tells what waits below, and never calls that the outside', () => { expect(heatDial(WORLDS.venus, 0)).toEqual(['On the ground', '464 to 467 °C']); expect(heatDial(WORLDS.moon, 0)).toEqual(['On the ground', '-173 to 127 °C']); expect(heatDial(WORLDS.titan, 0)).toEqual(['On the ground', '-179 °C']); expect(heatDial(WORLDS.jupiter, 0)[0]).toBe('At the cloud tops'); });
});
describe('how much air there is, by height', () => {
  const E = WORLDS.earth, near = (a: number, b: number, off: number) => { expect(a / b).toBeGreaterThan(1 - off); expect(a / b).toBeLessThan(1 + off); };
  // The standard atmosphere of the Earth: 540 hPa at 5 km, 264 at 10 km, 55 at 20 km.
  test('on Earth it is what every pilot knows', () => { near(barsOver(E, 5000) / E.bar, 0.533, 0.05); near(barsOver(E, 10000) / E.bar, 0.261, 0.08); near(barsOver(E, 20000) / E.bar, 0.0546, 0.15); });
  test('50 km over Venus it is about as thick as at home, and at 120 km there is almost none', () => { expect(barsOver(WORLDS.venus, 50000)).toBeGreaterThan(0.7); expect(barsOver(WORLDS.venus, 50000)).toBeLessThan(1.7); expect(barsOver(WORLDS.venus, 120000)).toBeLessThan(0.005); });
  test('it starts as the ground has it and only gets thinner', () => { for (const w of all) { expect(barsOver(w, 0)).toBeCloseTo(w.bar, 6); let last = w.bar * 1.000001; for (let h = 0; h < 4e5; h += 900) { const b = barsOver(w, h); expect(b, w.id).toBeLessThanOrEqual(last); last = b; } } });
});
describe('the fall', () => {
  test('a line through points never leaves their range', () => { for (let t = -0.1; t < 1.1; t += 0.01) { const v = curve([[0, 0], [0.3, 5], [0.31, 5.1], [1, 9]], t); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(9); } });
  test('height, distance and speed only ever sink, from the black sky to the ground', () => {
    for (const w of all) { expect(heightAt(w, 0)).toBeCloseTo(w.entry.from * 1000, -1); expect(heightAt(w, 1)).toBeCloseTo(0, 3); expect(farAt(w, 1)).toBeCloseTo(0, 3); let h = 1e12, d = 1e12; for (let p = 0; p <= 1; p += 0.005) { const a = heightAt(w, p), b = farAt(w, p); expect(a, `${w.id} ${p}`).toBeLessThanOrEqual(h + 1e-6); expect(b).toBeLessThanOrEqual(d + 1e-6); h = a; d = b; } expect(speedAt(w, 0)).toBeCloseTo(w.entry.speed, -2); expect(speedAt(w, 1)).toBeLessThan(5); }
  });
  test('the last metres are gentle', () => { for (const w of all) { const v = (heightAt(w, 0.995) - heightAt(w, 1)) / (0.005 * w.entry.seconds); expect(v, w.id).toBeLessThan(12); } });
  test('no mountain stands in the way', () => { const bad: string[] = []; for (const w of all.filter(x => x.ground)) for (let p = 0.4; p < 0.97; p += 0.01) { const z = farAt(w, p), over = middle(w.id) + heightAt(w, p) - height(w.id, 0, z, 60); if (over < Math.min(25, heightAt(w, p) * 0.4)) bad.push(`${w.id} ${p.toFixed(2)} ${over.toFixed(0)}`); } expect(bad).toEqual([]); });
  test('let go, and the autopilot lands every world in its ring', () => { for (const w of all) { const { f, step } = createFall(w, 3); let n = 0, out = 0; while (!f.down && n++ < 9000) { step(1 / 60, { x: 0, y: 0 }); out = Math.max(out, Math.hypot(f.x, f.y)); } expect(f.down, w.id).toBe(true); expect(out, w.id).toBeLessThan(0.75); expect(Math.abs(n / 60 - w.entry.seconds)).toBeLessThan(2); } });
  test('the worst flying in the world still lands, only shaken', () => { for (const w of all) { const { f, step } = createFall(w, 5); let n = 0, rough = 0; while (!f.down && n++ < 9000) { step(1 / 60, { x: 1, y: -1 }); rough = Math.max(rough, f.rough); expect(Math.hypot(f.x, f.y)).toBeLessThanOrEqual(2.41); } expect(f.down).toBe(true); expect(Math.hypot(f.x, f.y)).toBe(0); expect(rough, w.id).toBeGreaterThan(0.4); } });
  test('the hand is stronger than the wind', () => { for (const w of all) { const { f, step } = createFall(w, 2); let n = 0, inside = 0; while (!f.down && n++ < 9000) { step(1 / 60, { x: Math.max(-1, Math.min(1, -f.x * 3 - f.vx)) || 0.05, y: Math.max(-1, Math.min(1, -f.y * 3 - f.vy)) || 0.05 }); if (Math.hypot(f.x, f.y) < 1) inside++; } expect(inside / n, w.id).toBeGreaterThan(0.93); } });
  test('a hand on the stick takes over at once, and one second of rest gives it back', () => { const { f, step } = createFall(WORLDS.mars); step(1 / 60, { x: 0, y: 0 }); expect(f.auto).toBe(true); step(1 / 60, { x: 0.5, y: 0 }); expect(f.auto).toBe(false); for (let i = 0; i < 80; i++) step(1 / 60, { x: 0, y: 0 }); expect(f.auto).toBe(true); });
  test('you are pressed hardest where the air is hit', () => { const w = WORLDS.earth, heat = w.entry.beats.find(b => b.kind === 'heat')!; const mid = pressAt(w, (heat.from + heat.to) / 2); expect(mid).toBeGreaterThan(2.5); expect(pressAt(w, 0)).toBeLessThan(0.6); expect(pressAt(WORLDS.moon, 0.99)).toBeCloseTo(0.165, 1); });
});
