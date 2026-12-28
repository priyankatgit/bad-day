import { describe, expect, test } from 'vitest';
import { createFall, curve, farAt, heightAt, pressAt, speedAt } from '../src/tour/fall';
import { height, middle } from '../src/tour/heights';
import { WORLDS, WORLD_IDS } from '../src/tour/worlds';

const all = WORLD_IDS.map(id => WORLDS[id]);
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
