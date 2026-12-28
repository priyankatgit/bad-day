import { describe, expect, it } from 'vitest';
import { ahead, overWorld } from '../src/tour/fly';

const D = Math.PI / 180, dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
describe('from the end of the launch into free flight without a jump', () => {
  it('keeps the Sun and the ground where they were, seen from the ship, and the ship level', () => {
    for (const [up, round] of [[26, 44], [10, -30], [40, 5], [3, 80], [17, 118], [9, -96], [13, 160]]) for (const a of [0, 1, 2.5, 4, 5.9]) {
      const sun: [number, number, number] = [Math.sin(a), 0, -Math.cos(a)], { u, yaw, pitch } = overWorld(up, round, sun), f = ahead(yaw, pitch), r = [Math.cos(yaw), 0, Math.sin(yaw)];
      expect(Math.hypot(...u)).toBeCloseTo(1, 6); expect(dot(u, f)).toBeCloseTo(0, 6); expect(dot(u, r)).toBeCloseTo(0, 6); expect(u[1]).toBeGreaterThan(0);
      const low = overWorld(up, round, sun, 30), g = ahead(low.yaw, low.pitch); expect(low.u).toEqual(u); expect(dot(g, u)).toBeCloseTo(-0.5, 6); expect(low.yaw).toBe(yaw);
      expect(dot(sun, u)).toBeCloseTo(Math.sin(up * D), 6); expect(dot(sun, f)).toBeCloseTo(Math.cos(round * D) * Math.cos(up * D), 6); expect(dot(sun, r)).toBeCloseTo(Math.sin(round * D) * Math.cos(up * D), 6);
    }
  });
});
