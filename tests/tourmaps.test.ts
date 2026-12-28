import { DataUtils } from 'three';
import { expect, test } from 'vitest';
import { height } from '../src/tour/heights';
import { mean } from '../src/tour/ground';
import { drawn, half, inside, makeMap, readMap, snap, weight, type MapAsk } from '../src/tour/maps';

const ask = (o: Partial<MapAsk> = {}): MapAsk => ({ id: 'moon', x: 0, z: 0, t: 8, n: 64, sun: [1, 0, 0.3], ...o });
test('short numbers are the ones graphics chips read', () => { for (const v of [0, 1, -1, 0.37, 15.99, -8192, 2032, 1e-3, -0.0421]) expect(Math.abs(DataUtils.fromHalfFloat(half(v)) - v)).toBeLessThanOrEqual(Math.abs(v) * 0.001 + 1e-6); });
test('the picture of the height, put together again, is the height to a centimetre', () => { const m = makeMap(ask()); for (let k = 0; k < m.h.length; k += 37) expect(DataUtils.fromHalfFloat(m.shape[k * 4]) + DataUtils.fromHalfFloat(m.shape[k * 4 + 1])).toBeCloseTo(m.h[k], 1); });
test('reading a map gives the ground of that place', () => { const m = makeMap(ask({ t: 2 })); for (const [x, z] of [[0, 0], [10, -22], [-40, 30]]) expect(readMap(m.h, m, x, z)).toBeCloseTo(height('moon', x, z, 2), 3); expect(inside(m, 60, 0)).toBe(true); expect(inside(m, 70, 0)).toBe(false); });
test('a map made again a little farther on fits the old one point for point', () => { const a = makeMap(ask()), b = makeMap(ask({ x: 83, z: -41 })); expect(b.x).toBe(snap(83, 8)); expect(readMap(b.h, b, 40, 8)).toBe(readMap(a.h, a, 40, 8)); });
test('mountains throw shadows away from the Sun, and none fall when it is overhead', () => {
  const low = makeMap(ask({ t: 200, n: 128, sun: [1, 0, 0.05] })), high = makeMap(ask({ t: 200, n: 128, sun: [1, 0, 9] })), part = (m: { light: Uint8Array }) => { let s = 0; for (let k = 0; k < m.light.length; k += 2) s += m.light[k] / 255; return s / (m.light.length / 2); }; expect(part(low)).toBeLessThan(0.75); expect(part(low)).toBeGreaterThan(0.05); expect(part(high)).toBeGreaterThan(0.95);
  // The dark side is the one turned away.
  let lit = 0, shut = 0; for (let j = 4; j < 124; j++) for (let i = 4; i < 124; i++) { const k = j * 128 + i, s = low.h[k + 1] - low.h[k - 1]; if (s < -60) lit += low.light[k * 2] / 255 - 0.5; if (s > 60) shut += low.light[k * 2] / 255 - 0.5; } expect(lit).toBeGreaterThan(shut);
});
test('a small map takes the shadows of far mountains from the wide one', () => {
  const sun: [number, number, number] = [1, 0, 0.03], wide = makeMap(ask({ t: 200, n: 128, sun })); let at = 0; for (let k = 0; k < wide.dark.length; k++) if (wide.dark[k] - wide.h[k] > 60 && Math.abs(k % 128 - 64) < 40 && Math.abs((k >> 7) - 64) < 40) { at = k; break; } expect(at).toBeGreaterThan(0);
  const x = wide.x + (at % 128 - 64) * 200, z = wide.z + ((at / 128 | 0) - 64) * 200, near = makeMap(ask({ x, z, t: 4, n: 32, sun }), wide), alone = makeMap(ask({ x, z, t: 4, n: 32, sun })), sum = (m: { light: Uint8Array }) => m.light.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0); expect(sum(near)).toBeLessThan(sum(alone) * 0.6);
});
test('the edge of a mountain shadow is soft on steep ice as well, not cut into teeth', () => {
  const n = 160, m = makeMap(ask({ id: 'europa', x: 23254, z: -13284, t: 16, n, sun: [-0.99, 0.14, 0.158] })), l = (i: number, j: number) => m.light[(j * n + i) * 2] / 255; let hard = 0, edge = 0;
  for (let j = 4; j < n - 4; j++) for (let i = 4; i < n - 4; i++) { const d = Math.max(Math.abs(l(i + 1, j) - l(i, j)), Math.abs(l(i, j + 1) - l(i, j))); if (d > 0.05) edge++; if (d > 0.62) hard++; }
  expect(edge).toBeGreaterThan(50); expect(hard / edge).toBeLessThan(0.02);
});
test('you stand on the ground as it is drawn: blended from the maps there are, without a step at any edge', () => {
  const wide = makeMap(ask({ t: 16, n: 64 })), fine = makeMap(ask({ t: 2, n: 64 })), rest = () => 5; expect(weight(fine, 0, 0)).toBe(1); expect(weight(fine, 63, 0)).toBe(0); expect(drawn([null, null, null], 0, 0, rest)).toBe(5);
  expect(drawn([null, wide, fine], 3, 3, rest)).toBeCloseTo(readMap(fine.h, fine, 3, 3), 6); expect(drawn([null, wide, fine], 90, 0, rest)).toBeCloseTo(readMap(wide.h, wide, 90, 0), 6); expect(drawn([null, wide, null], 3, 3, rest)).toBeCloseTo(readMap(wide.h, wide, 3, 3), 6);
  let last = drawn([null, wide, fine], 40, 0, rest); for (let x = 40.1; x < 80; x += 0.1) { const h = drawn([null, wide, fine], x, 0, rest); expect(Math.abs(h - last)).toBeLessThan(0.4); last = h; }
});
test('the average height of a map is what the ground beyond it is built on', () => { const m = makeMap(ask({ id: 'ember', t: 2500, n: 64 })); let s = 0; for (const h of m.h) s += h; expect(Math.abs(mean(m.h) - s / m.h.length)).toBeLessThan(120); expect(mean([])).toBe(0); expect(mean([5, 5, 5])).toBe(5); });
