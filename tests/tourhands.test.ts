import { describe, expect, it } from 'vitest';
import { createStick, gazeOf, KEYS } from '../src/tour/hands';

describe('the hands of the tour', () => {
  it('lets a mouse lean the ship like a stick that comes back by itself', () => {
    const s = createStick(); s.push(120, 0); const a = s.read(0.016); expect(a.x).toBeGreaterThan(0.3); expect(a.y).toBeCloseTo(0, 5); let b = a; for (let i = 0; i < 90; i++) b = s.read(1 / 60); expect(Math.abs(b.x)).toBeLessThan(0.12);
  });
  it('never leans further than all the way, and mouse up means nose up', () => { const s = createStick(); s.push(9000, -9000); const a = s.read(0.001); expect(Math.hypot(a.x, a.y)).toBeLessThanOrEqual(1.0001); expect(a.y).toBeGreaterThan(0); });
  it('knows where a phone looks when it is held up and turned', () => {
    const north = gazeOf(0, 90, 0), up = gazeOf(0, 120, 0), east = gazeOf(270, 90, 0); expect(north.yaw).toBeCloseTo(0, 5); expect(north.pitch).toBeCloseTo(0, 5); expect(up.pitch).toBeCloseTo(Math.PI / 6, 5); expect(east.yaw).toBeCloseTo(Math.PI / 2, 5);
    // Held sideways it lies on its edge: gamma stands for up and down there.
    const side = gazeOf(90, 0, -90), low = gazeOf(90, 0, -60); expect(side.pitch).toBeCloseTo(0, 5); expect(low.pitch).toBeCloseTo(-Math.PI / 6, 5);
  });
  it('needs only a few keys, each with one meaning', () => { const all = Object.values(KEYS).flat(); expect(new Set(all).size).toBe(all.length); expect(KEYS.act).toContain('KeyE'); expect(KEYS.map).toContain('KeyM'); expect(KEYS.view).toContain('KeyV'); });
});
