import { describe, expect, it } from 'vitest';
import { createFloat, gap, LINE, type P3 } from '../src/tour/eva';
import { HATCH, STATION } from '../src/tour/outpost';
import { createRope } from '../src/tour/tether';

const far = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), hook: P3 = [0.6, -5.6, 46.2];
describe('the line that holds you', () => {
  it('is tied at both ends, and its parts never part', () => {
    const rope = createRope(48, STATION), f = createFloat(STATION, HATCH); rope.lay(hook, f.me.p); let worst = 0; for (let i = 0; i < 60 * 40; i++) { const t = i / 60; f.step(1 / 60, { x: Math.sin(t * 0.7) * 0.6, y: 1, lookX: 0.004 * Math.sin(t * 0.3), lookY: 0.002 * Math.cos(t * 0.5), run: t > 12, up: false }); rope.step(1 / 60, hook, f.me.p); const l = rope.points; expect(far(l(0), hook)).toBeLessThan(1e-4); expect(far(l(47), f.me.p)).toBeLessThan(1e-4); for (let k = 1; k < 48; k++) worst = Math.max(worst, far(l(k), l(k - 1)) / (rope.long / 47)); } expect(worst).toBeLessThan(1.7); expect(rope.long).toBeLessThan(LINE * 1.8);
  });
  it('hangs loose and comes to rest without a twitch', () => { const rope = createRope(48, STATION), me: P3 = [2, -2, 30]; rope.lay(hook, me); for (let i = 0; i < 900; i++) rope.step(1 / 60, hook, me); const was = Array.from({ length: 48 }, (_, k) => rope.points(k)); let most = 0; for (let i = 0; i < 60; i++) { rope.step(1 / 60, hook, me); for (let k = 0; k < 48; k++) most = Math.max(most, far(rope.points(k), was[k])); } expect(most).toBeLessThan(0.12); expect(rope.long).toBeGreaterThan(far(hook, me)); });
  it('lies on the walls and does not run through them', () => { const rope = createRope(48, STATION), f = createFloat(STATION, HATCH); rope.lay(hook, f.me.p); /* Over the front, down behind the rooms on the left. */ const path: P3[] = [[-5, -1, 30], [-6, 1, 20], [-6.4, -0.6, 15.5]]; let k = 0; for (let i = 0; i < 60 * 30 && k < path.length; i++) { const to = path[k], p = f.me.p, l = far(to, p); if (l < 0.4) { k++; continue; } for (let j = 0; j < 3; j++) p[j] += (to[j] - p[j]) / l * Math.min(l, 3 / 60); rope.step(1 / 60, hook, p); } for (let i = 0; i < 300; i++) rope.step(1 / 60, hook, f.me.p); let deep = 0; for (let j = 1; j < 47; j++) deep = Math.min(deep, gap(rope.points(j), STATION).d); expect(deep).toBeGreaterThan(-0.12); });
  it('survives a slow phone', () => { const rope = createRope(32, STATION), me: P3 = [...HATCH]; rope.lay(hook, me); for (let i = 0; i < 600; i++) { me[2] -= 0.12; me[0] += 0.05 * Math.sin(i / 9); rope.step(1 / 15, hook, me); for (let k = 0; k < 32; k++) expect(Number.isFinite(rope.points(k)[0])).toBe(true); } });
});
