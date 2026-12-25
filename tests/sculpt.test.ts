import { expect, test } from 'vitest';
import { sculpt } from '../src/cinema/sculpt';

test('turns a shape formula into a closed, outward-facing skin', () => {
  const m = sculpt((x, y, z) => Math.hypot(x, y, z) - 0.5, [-0.7, -0.7, -0.7], [0.7, 0.7, 0.7], 0.1), p = m.position, n = m.normal, edges = new Map<string, number>();
  expect(m.index.length).toBeGreaterThan(300);
  for (let i = 0; i < p.length; i += 3) { const r = Math.hypot(p[i], p[i + 1], p[i + 2]); expect(Math.abs(r - 0.5)).toBeLessThan(0.03); expect((p[i] * n[i] + p[i + 1] * n[i + 1] + p[i + 2] * n[i + 2]) / r).toBeGreaterThan(0.95); }
  let volume = 0;
  for (let t = 0; t < m.index.length; t += 3) {
    const [a, b, c] = [m.index[t] * 3, m.index[t + 1] * 3, m.index[t + 2] * 3]; volume += (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) / 6;
    for (const [u, v] of [[a, b], [b, c], [c, a]]) { const k = u < v ? `${u},${v}` : `${v},${u}`; edges.set(k, (edges.get(k) ?? 0) + 1); }
  }
  expect([...edges.values()].every(k => k === 2)).toBe(true); expect(volume).toBeGreaterThan(0.45); expect(volume).toBeLessThan(0.56);
});
