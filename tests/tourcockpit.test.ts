import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cabin, lightAt, quiet, WALLS } from '../src/tour/cockpit';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), eye = V(0, 0, 0);
describe('the cockpit', () => {
  it('has windows that lie inside their walls, and walls that look inwards', () => { for (const w of WALLS) { expect(w.n.dot(V(0.46, 0, -0.1).sub(w.o))).toBeGreaterThan(0); const xs = w.edge.map(p => p[0]), ys = w.edge.map(p => p[1]); for (const h of w.holes) for (const [x, y] of h) { expect(x).toBeGreaterThan(Math.min(...xs) + 0.03); expect(x).toBeLessThan(Math.max(...xs) - 0.03); expect(y).toBeGreaterThan(Math.min(...ys) + 0.03); expect(y).toBeLessThan(Math.max(...ys) - 0.03); } } });
  it('lets you look out: straight ahead, up, down to the ground in front, and to the left', () => { for (const [yaw, pitch] of [[0, 0], [0, 20], [0, -8], [-10, 10], [50, 0], [-45, 5]]) { const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180; expect(lightAt(eye, V(-Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b))), `${yaw} ${pitch}`).toBe(1); } });
  it('keeps the Sun out through the roof, the floor and from behind', () => { for (const d of [V(0, 1, 0), V(0, -1, 0), V(0, 0.2, 1), V(0, -0.6, -0.8)]) expect(lightAt(eye, d.normalize())).toBe(0); });
  it('has the same windows on both sides', () => { for (const [x, y, z] of [[-0.5, 0.1, -0.8], [-0.9, 0.05, -0.3], [-0.2, 0.3, -0.9]]) expect(lightAt(V(0.46, 0, -0.1), V(x, y, z).normalize())).toBe(lightAt(V(0.46, 0, -0.1), V(-x, y, z).normalize())); });
  it('can be built for a computer and for a phone', () => { for (const fine of [true, false]) { const p = cabin(fine).attributes.position; expect(p.count).toBeGreaterThan(20000); expect((p.array as Float32Array).every(Number.isFinite)).toBe(true); } });
  it('starts with empty screens', () => { const t = quiet(); expect(t.speed + t.goal + t.place).toBe(''); expect(t.pull.length()).toBe(0); });
});
