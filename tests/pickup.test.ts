import { expect, test } from 'vitest';
import { COVER } from '../src/data/arena';
import { createPickup, PICKUP } from '../src/cinema/pickup';

const starts = [{ x: 0, z: 10, yaw: 0, pitch: 0 }, { x: -9, z: -3, yaw: 2.6, pitch: -0.4 }, { x: 18, z: 18, yaw: -2, pitch: 0.3 }, { x: -17, z: -17, yaw: 3, pitch: 0 }, { x: 2, z: -18, yaw: 9.2, pitch: 0.9 }, { x: -10, z: 15, yaw: -7, pitch: 0 }];
const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const all = (s: typeof starts[number]) => { const at = createPickup(s); return Array.from({ length: Math.round(PICKUP.seconds * 60) + 1 }, (_, i) => at(i / 60)); };

test('it begins in the hero\'s eyes, looking where the player looked', () => {
  for (const s of starts) { const a = createPickup(s)(0).cam; expect(a.pos.x).toBeCloseTo(s.x, 3); expect(a.pos.z).toBeCloseTo(s.z, 3); expect(a.pos.y).toBeCloseTo(1.7, 3); expect(turn(a.yaw, s.yaw)).toBeLessThan(0.01); expect(a.pitch).toBeCloseTo(s.pitch, 2); }
});
test('it ends in the pilot\'s seat, flying forward between the towers, level and fast', () => {
  for (const s of starts) { const l = all(s), a = l[l.length - 1], b = l[l.length - 2]; expect(a.inside).toBe(true); for (const k of ['x', 'y', 'z'] as const) expect(a.cam.pos[k]).toBeCloseTo(a.heli.pos[k], 3); expect(turn(a.cam.yaw, 0)).toBeLessThan(0.02); expect(Math.abs(a.cam.pitch)).toBeLessThan(0.12); expect((b.heli.pos.z - a.heli.pos.z) * 60).toBeGreaterThan(25); expect(Math.abs(a.heli.pos.x)).toBeLessThan(20); }
});
test('one unbroken move: no jumps in place or in view', () => {
  for (const s of starts) { const l = all(s); for (let i = 1; i < l.length; i++) { const a = l[i - 1].cam, b = l[i].cam; expect(Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y, a.pos.z - b.pos.z), `move at ${i / 60}`).toBeLessThan(0.75); expect(turn(a.yaw, b.yaw), `turn at ${i / 60}`).toBeLessThan(0.11); expect(Math.abs(a.pitch - b.pitch), `tilt at ${i / 60}`).toBeLessThan(0.08); } }
});
test('the hero runs round the tanks, not through them, and stays on the roof until the leap', () => {
  for (const s of starts) for (const { cam, inside } of all(s)) { if (inside || cam.pos.y > 2.3) continue; for (const c of COVER) if (Math.hypot(s.x - c.x, s.z - c.z) > c.r + 0.5) expect(Math.hypot(cam.pos.x - c.x, cam.pos.z - c.z)).toBeGreaterThan(c.r + 0.25); expect(Math.abs(cam.pos.x)).toBeLessThan(20); expect(cam.pos.z).toBeGreaterThan(-23); }
});
test('the machine never cuts through the roof or the bridge', () => {
  for (const s of starts) for (const { heli: h } of all(s)) { const p = h.pos; if (p.y < 2.4) expect(Math.abs(p.x) > 21.5 || p.z < -21.5, `roof ${p.x} ${p.y} ${p.z}`).toBe(true); if (p.y > -3.5 && p.y < 3) expect(Math.abs(p.x)).toBeGreaterThan(10); }
});
