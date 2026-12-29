import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ahead } from '../src/tour/fly';
import { offers } from '../src/tour/menu';
import { SCENES, standing } from '../src/tour/still';

const at: [number, number, number] = [30, 0, -40], r = 2, sun = new THREE.Vector3(-30, 0, 40).normalize(), steps = Array.from({ length: 401 }, (_, i) => i / 400);
describe('drifting past the worlds', () => {
  it.each(SCENES.map(s => [`${s.id} ${s.from}`, s] as const))('%s: one slow move without a jump, and never into the ground', (_, s) => {
    let was = standing(s, 0, at, r); for (const w of steps.slice(1)) { const p = standing(s, w, at, r), d = Math.hypot(p.p[0] - at[0], p.p[1] - at[1], p.p[2] - at[2]) / r, a = ahead(p.yaw, p.pitch), b = ahead(was.yaw, was.pitch); expect(d).toBeGreaterThan(1.29); expect(d).toBeLessThan(6); expect(Math.hypot(p.p[0] - was.p[0], p.p[1] - was.p[1], p.p[2] - was.p[2])).toBeLessThan(0.12 * r); expect(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]).toBeGreaterThan(0.999); expect(Math.abs(Math.atan2(Math.sin(p.roll - was.roll), Math.cos(p.roll - was.roll)))).toBeLessThan(0.05); was = p; }
    expect(s.long).toBeGreaterThanOrEqual(60); expect(Math.min(s.from, s.to)).toBeGreaterThanOrEqual(0); expect((Math.abs(s.to - s.from)) / s.long).toBeLessThan(2.4);
  });
  it('low over a world its edge lies level under you', () => {
    for (const s of SCENES.filter(x => x.low)) for (const w of [0, 0.3, 0.6, 1]) { const p = standing(s, w, at, r), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.pitch, -p.yaw, p.roll, 'YXZ')), up = new THREE.Vector3(...p.p).sub(new THREE.Vector3(...at)).normalize(), right = new THREE.Vector3(1, 0, 0).applyQuaternion(q), top = new THREE.Vector3(0, 1, 0).applyQuaternion(q); expect(Math.abs(right.dot(up))).toBeLessThan(0.02); expect(top.dot(up)).toBeGreaterThan(0.4); }
  });
  it('begins over the lit Earth, and later the Sun comes up there', () => {
    const [day, dawn] = SCENES.filter(s => s.id === 'earth'), lit = (s: typeof day, w: number) => new THREE.Vector3(...standing(s, w, at, r).p).sub(new THREE.Vector3(...at)).normalize().dot(sun); expect(SCENES[0]).toBe(day); expect(lit(day, 0)).toBeGreaterThan(0.8); expect(lit(dawn, 0)).toBeLessThan(-0.95);
    // At first the Sun is hidden behind the Earth, at the end it stands over the edge in front of you.
    const over = (w: number) => { const p = standing(dawn, w, at, r), up = new THREE.Vector3(...p.p).sub(new THREE.Vector3(...at)), edge = Math.asin(r / up.length()), away = Math.acos(-up.normalize().dot(sun)); return away - edge; }; expect(over(0)).toBeLessThan(-0.3); expect(over(1)).toBeGreaterThan(0.1);
    const p = standing(dawn, 1, at, r), a = ahead(p.yaw, p.pitch); expect(a[0] * sun.x + a[1] * sun.y + a[2] * sun.z).toBeGreaterThan(0.9);
  });
  it('neighbours are different worlds, also when it begins again', () => { SCENES.forEach((s, i) => expect(s.id).not.toBe(SCENES[(i + 1) % SCENES.length].id)); });
  it('is in the menu wherever you are, but not while you drift', () => { const h = { stage: 'space', place: 'earth' as const, act: '', also: '', leaning: false, high: false, film: true, home: false }; for (const stage of ['space', 'visit', 'outside', 'tonight', 'hole']) expect(offers({ ...h, stage }).some(o => o.id === 'drift')).toBe(true); expect(offers({ ...h, still: true }).some(o => o.id === 'drift')).toBe(false); });
});
