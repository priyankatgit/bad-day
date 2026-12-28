import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DECK } from '../src/tour/deck';
import { clusters, crystal } from '../src/tour/frost';

describe('the crystals on the rail', () => {
  it('have six sides and a point, and every face looks outwards', () => { const g = crystal(), p = g.getAttribute('position'), n = g.getAttribute('normal'); g.computeBoundingBox(); expect(g.boundingBox!.max.y).toBeCloseTo(1, 5); expect(g.boundingBox!.min.y).toBe(0); const sides = new Set<number>(); for (let i = 0; i < p.count; i += 3) { const m = new THREE.Vector3(), a = new THREE.Vector3().fromBufferAttribute(n, i); for (let k = 0; k < 3; k++) m.add(new THREE.Vector3().fromBufferAttribute(p, i + k)); m.divideScalar(3); expect(a.x * m.x + a.z * m.z).toBeGreaterThan(0); if (Math.abs(a.y) < 0.1) sides.add(Math.round(Math.atan2(a.z, a.x) / Math.PI * 3 - 0.5)); } expect(sides.size).toBeGreaterThanOrEqual(6); });
  it('grow only at the edges of the deck, never where you walk or on the way to the door', () => { for (const small of [false, true]) { const l = clusters(small); expect(l.length).toBeGreaterThan(150); expect(l.length).toBeLessThan(1500); for (const m of l) { const v = new THREE.Vector3().setFromMatrixPosition(m); expect(v.x).toBeGreaterThan(DECK.x0 + 1.5); expect(v.x > DECK.x1 - 0.7 || v.z < DECK.z0 + 0.4 || v.z > DECK.z1 - 0.4).toBe(true); expect(v.y).toBeGreaterThan(-0.2); expect(v.y).toBeLessThan(1.3); } } });
  it('are the same ones every time', () => { expect(clusters(false)[40].elements).toEqual(clusters(false)[40].elements); });
});
