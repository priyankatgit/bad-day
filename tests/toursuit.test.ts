import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bendAt, createSleeve, folds } from '../src/tour/cloth';

const spec = { long: 0.54, cap: 0.08, r: () => 0.08, zone: [0.2, 0.34] as [number, number], pleat: 0.006, loose: () => 1, seed: 3 };
describe('the cloth of the suit', () => {
  it('bends an arm without making it longer', () => { for (const w of [0, 0.4, 1.2, -1.4]) { let d = 0, p = bendAt(0, w, 0.2, 0.34); for (let i = 1; i <= 540; i++) { const q = bendAt(i / 1000, w, 0.2, 0.34); d += Math.hypot(q.y - p.y, q.z - p.z); p = q; } expect(d).toBeCloseTo(0.54, 3); expect(p.turn).toBeCloseTo(w, 6); } });
  it('bends forward for a plus and backward for a minus', () => { expect(bendAt(0.54, 0.8, 0.2, 0.34).z).toBeLessThan(-0.1); expect(bendAt(0.54, -0.8, 0.2, 0.34).z).toBeGreaterThan(0.1); });
  it('hangs straight when it is not bent, and its end is where the hand is', () => { const s = createSleeve(spec, 24, 30), p = s.geometry.attributes.position; s.bend(0); s.geometry.computeBoundingBox(); expect(s.geometry.boundingBox!.min.y).toBeCloseTo(-0.54, 2); s.bend(1.1); const e = bendAt(0.54, 1.1, 0.2, 0.34), c = new THREE.Vector3(); const n = 25, last = p.count - n; for (let i = 0; i < n - 1; i++) c.add(new THREE.Vector3().fromBufferAttribute(p, last + i)); c.multiplyScalar(1 / (n - 1)); expect(c.y).toBeCloseTo(e.y, 2); expect(c.z).toBeCloseTo(e.z, 2); });
  it('has skin that looks outward everywhere, and no broken numbers', () => { const s = createSleeve(spec, 24, 30); for (const w of [0, 1.3]) { s.bend(w); const p = s.geometry.attributes.position, n = s.geometry.attributes.normal; let bad = 0; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > -0.02 || (w && y < -0.18)) continue; if (p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i) <= 0) bad++; } expect(bad).toBe(0); for (const a of [p, n]) expect((a.array as Float32Array).every(Number.isFinite)).toBe(true); } });
  it('turns the right side of every little face outward', () => { const s = createSleeve(spec, 24, 30), g = s.geometry, p = g.attributes.position, n = g.attributes.normal, ix = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3(); s.bend(0.9); let bad = 0, all = 0; for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)).sub(a); c.fromBufferAttribute(p, ix.getX(i + 2)).sub(a); b.cross(c); if (b.length() < 1e-8) continue; all++; if (b.normalize().dot(m.fromBufferAttribute(n, ix.getX(i))) < 0) bad++; } expect(all).toBeGreaterThan(1000); expect(bad / all).toBeLessThan(0.03); });
  it('folds without a seam: the fold is the same after one turn', () => { for (let i = 0; i < 40; i++) { const f = folds(i * 0.013, 0.7, 5); expect(folds(i * 0.013, 0.7 + Math.PI * 2, 5)).toBeCloseTo(f, 6); expect(Math.abs(f)).toBeLessThan(1.6); } });
});
import { EMBLEM } from '../src/tour/patch';
describe('the patch', () => { it('is one word that can be changed: the emblem, the flag or our own badge', () => { expect(['isro', 'flag', 'badge']).toContain(EMBLEM); }); });
import { upright } from '../src/tour/suit';
describe('standing on the ground', () => {
  it('is upright whatever way you floated before, and faces where you look', () => {
    const o = new THREE.Object3D(), up = new THREE.Vector3(), front = new THREE.Vector3(); for (const [x, y, z, w] of [[0, 0, 0, 1], [0.7, 0.1, -0.4, 0.3], [-0.2, 0.9, 0.3, -0.1], [1, 0, 0, 0]]) for (const yaw of [0, 1.3, -2.8]) {
      o.quaternion.set(x, y, z, w).normalize(); upright(o, yaw); up.set(0, 1, 0).applyQuaternion(o.quaternion); expect(up.y).toBeCloseTo(1, 6); front.set(0, 0, -1).applyQuaternion(o.quaternion); expect(front.x).toBeCloseTo(Math.sin(yaw), 6); expect(front.z).toBeCloseTo(-Math.cos(yaw), 6);
    }
  });
});
import { follows } from '../src/tour/visit';
describe('what the steady picture goes along with on a world', () => {
  it('is the astronaut whenever you see them, on the way out and back in too', () => { for (const p of ['out', 'walk', 'in'] as const) expect(follows(p, true)).toBe('suit'); });
  it('is the ship while it flies and before the door opens, and nothing while you only look', () => { for (const p of ['fall', 'lift', 'gone', 'out', 'in'] as const) expect(follows(p, false)).toBe('ship'); expect(follows('fall', true)).toBe('ship'); expect(follows('walk', false)).toBeNull(); });
});
