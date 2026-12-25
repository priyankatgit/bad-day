import { Quaternion, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { ASCENT, createAscent, type AscentFrom } from '../src/cinema/ascent';
import { CRAFT, createSpace } from '../src/sim/space';

const starts: AscentFrom[] = [
  { pos: { x: 0, y: 60, z: -40 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, roll: 0, room: 999, over: false },
  { pos: { x: 120, y: 20, z: 90 }, vel: { x: 30, y: 4, z: -28 }, yaw: 2.4, pitch: -0.5, roll: 0.3, room: 999, over: false },
  { pos: { x: -60, y: 110, z: -160 }, vel: { x: -38, y: -6, z: 0 }, yaw: 7.9, pitch: 0.8, roll: -0.3, room: 14, over: false },
  { pos: { x: 1, y: -9, z: -80 }, vel: { x: 0, y: 0, z: -20 }, yaw: -3.1, pitch: 0.2, roll: 0, room: 999, over: true },
];
const all = (s: AscentFrom) => { const at = createAscent(s); return Array.from({ length: Math.round(ASCENT.seconds * 60) + 1 }, (_, i) => at(i / 60)); };
const gap = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

test('it begins exactly where the last fight ended, still moving', () => {
  for (const s of starts) { const at = createAscent(s), a = at(0), b = at(1 / 60); expect(gap(a.cam.pos, s.pos)).toBeLessThan(0.01); expect(gap(a.heli.pos, s.pos)).toBeLessThan(0.01); const ahead = new Vector3(0, 0, -1).applyQuaternion(a.cam.turn), want = new Vector3(-Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), -Math.cos(s.yaw) * Math.cos(s.pitch)); expect(ahead.angleTo(want)).toBeLessThan(0.01); for (const k of ['x', 'z'] as const) expect((b.heli.pos[k] - a.heli.pos[k]) * 60).toBeCloseTo(s.vel[k], -1); }
});
test('it stops before a wall, and goes round what is overhead', () => {
  const near = starts[2], l = all(near).filter(a => !a.space); for (const a of l) if (!a.inside) expect(Math.hypot(a.heli.pos.x - near.pos.x, a.heli.pos.z - near.pos.z)).toBeLessThan(near.room - 3);
  for (const a of all(starts[3]).filter(x => !x.space)) if (a.heli.pos.y > -5 && a.heli.pos.y < 4) expect(Math.abs(a.heli.pos.x)).toBeGreaterThan(8);
});
test('one unbroken move: the eye never jumps and the view never snaps', () => {
  for (const s of starts) { const l = all(s); for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; expect(new Quaternion().copy(a.cam.turn).angleTo(b.cam.turn), `turn at ${i / 60}`).toBeLessThan(0.075); expect(Math.abs(a.cam.fov - b.cam.fov)).toBeLessThan(1.2); if (a.space !== b.space) continue; expect(gap(a.cam.pos, b.cam.pos), `move at ${i / 60}`).toBeLessThan(3.4); expect(gap(a.craft.pos, b.craft.pos)).toBeLessThan(3.4); } }
});
test('the leap is short, and only then does the strange ship wake up', () => {
  for (const s of starts) { const at = createAscent(s), a = at(ASCENT.leap); expect(gap(a.heli.pos, a.craft.pos)).toBeLessThan(7); expect(gap(a.cam.pos, a.heli.pos)).toBeLessThan(1.5); expect(a.wake).toBe(0); expect(a.inside).toBe(false); const b = at(ASCENT.seat); expect(b.inside).toBe(true); expect(gap(b.cam.pos, b.craft.pos)).toBeLessThan(0.01); expect(at(ASCENT.seat + 1.5).wake).toBeGreaterThan(0.95); }
});
test('the helicopter falls behind after the leap', () => { for (const s of starts) { const at = createAscent(s), a = at(ASCENT.seat), b = at(ASCENT.swap - 0.2); expect(gap(b.heli.pos, b.craft.pos)).toBeGreaterThan(gap(a.heli.pos, a.craft.pos) + 60); } });
test('space begins inside the thickest cloud', () => { for (const s of starts) { const at = createAscent(s); expect(at(ASCENT.swap - 0.02).space).toBe(false); expect(at(ASCENT.swap + 0.02).space).toBe(true); for (const t of [-0.02, 0.02]) { const a = at(ASCENT.swap + t); expect(a.cloud).toBeGreaterThan(0.98); expect(a.open).toBeLessThan(0.02); } expect(at(ASCENT.swap + 2).cloud).toBeLessThan(0.05); } });
test('the air is gone at the end, and the player has the stick exactly where the battle starts', () => {
  for (const s of starts) { const l = all(s), a = l[l.length - 1], b = l[l.length - 2], start = createSpace().craft; expect(a.air).toBeLessThan(0.01); expect(gap(a.cam.pos, start.pos)).toBeLessThan(0.01); expect(new Quaternion().angleTo(a.cam.turn)).toBeLessThan(0.01); expect((b.craft.pos.z - a.craft.pos.z) * 60).toBeCloseTo(CRAFT.drift, 0); }
});
