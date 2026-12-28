import { describe, expect, it } from 'vitest';
import { FOOT } from '../src/tour/aboard';
import { HUNG, STAND, leash, onDeck, petal } from '../src/tour/deck';

describe('the round stand under the balloon', () => {
  it('carries the whole ship: its feet, its engines, its nose and its tail, and leaves room to walk all round', () => {
    for (const [x, z] of [[2.47, -3.2], [-2.47, -3.2], [2.94, 3.9], [-2.94, 3.9], [4.35, 5], [-4.35, 5], [3.35, -2.7], [-3.35, -2.7], [0, -7.5], [1.8, 9.3], [-1.8, 9.3], [FOOT.x, FOOT.z]]) { expect(onDeck(x, z)).toBe(true); expect(STAND.r - Math.hypot(x - STAND.x, z - STAND.z)).toBeGreaterThan(3); }
    // The ship stands in the middle, not at the edge.
    expect(Math.hypot(STAND.x, STAND.z)).toBeLessThan(1); expect(onDeck(STAND.x + STAND.r, STAND.z)).toBe(false);
  });
  it('folds out like a flower: packed under the belly, then twelve petals that close the circle', () => {
    const open = Array.from({ length: STAND.n }, (_, i) => petal(i, 1)); open.forEach(p => { expect(p.out).toBeCloseTo(1, 6); expect(p.lift).toBeCloseTo(0, 6); expect(p.rail).toBeCloseTo(1, 6); });
    const turns = open.map(p => ((p.turn % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)).sort((a, b) => a - b); turns.forEach((t, i) => { if (i) expect(t - turns[i - 1]).toBeCloseTo(2 * Math.PI / STAND.n, 6); });
    for (let i = 0; i < STAND.n; i++) { const p = petal(i, 0); expect(Math.abs(p.turn)).toBeLessThan(0.2); expect(p.out * STAND.r).toBeLessThan(6); expect(p.lift).toBeGreaterThan(1); expect(p.lift).toBeLessThan(1.75); expect(p.rail).toBe(0); }
  });
  it('moves evenly, and two petals never lie in the same plane while they pass each other', () => {
    for (let i = 0; i < STAND.n; i++) for (let k = 0.01; k <= 1; k += 0.01) { const a = petal(i, k - 0.01), b = petal(i, k); expect(Math.abs(b.turn - a.turn)).toBeLessThan(0.1); expect(Math.abs(b.out - a.out)).toBeLessThan(0.05); expect(b.lift).toBeLessThanOrEqual(a.lift + 1e-9); }
    for (let k = 0; k < 0.9; k += 0.1) for (let i = 1; i < STAND.n; i++) { const a = petal(i - 1, k), b = petal(i, k); if (Math.abs(b.turn - a.turn) < 2 * Math.PI / STAND.n - 0.02) expect(Math.abs(b.lift - a.lift)).toBeGreaterThan(0.004); }
  });
  it('keeps you and the lens inside the rail', () => {
    const p = leash({ x: 40, z: 3 }, 0.6); expect(Math.hypot(p.x - STAND.x, p.z - STAND.z)).toBeCloseTo(STAND.r - 0.6, 5); const q = leash({ x: 5, z: 1 }, 0.6); expect(q).toEqual({ x: 5, z: 1 });
  });
  it('is known to fly as one with the ship, so that its rails and ropes stay whole on the way down', () => {
    const near = (x: number, y: number, z: number) => { const ab = HUNG.b.y - HUNG.a.y, k = Math.min(1, Math.max(0, (y - HUNG.a.y) / ab)); return Math.hypot(x - HUNG.a.x, y - HUNG.a.y - k * ab, z - HUNG.a.z) < HUNG.r; };
    for (let a = 0; a < 6.3; a += 0.2) for (const [r, y] of [[STAND.r, -0.3], [STAND.r + 0.1, 1.2], [6.4, 40]]) expect(near(STAND.x + Math.sin(a) * r, y, STAND.z + Math.cos(a) * r)).toBe(true); expect(near(0, 3, 9)).toBe(true); expect(near(0, 3, -7.5)).toBe(true); expect(near(40, 0, 0)).toBe(false);
  });
});
