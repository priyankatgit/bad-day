import { describe, expect, it } from 'vitest';
import { direction } from '../src/tour/air';
import { sightsOf } from '../src/tour/home';
import { FOUNTAINS, strands } from '../src/tour/jets';
import { clean } from '../src/tour/map';
import { WORLDS, type WorldId } from '../src/tour/worlds';

const D = Math.PI / 180;
describe('the fountains', () => {
  it('stand on the two worlds that really have them, clear of the Sun and of the great planet', () => { expect(Object.keys(FOUNTAINS).sort()).toEqual(['enceladus', 'io']); for (const [id, f] of Object.entries(FOUNTAINS)) { const w = WORLDS[id as WorldId], at = direction(f!.up, f!.round); expect(at.angleTo(direction(w.light.up, w.light.round)) / D, id).toBeGreaterThan(14); for (const b of w.bodies) expect(at.angleTo(direction(b.up, b.round)) / D, id).toBeGreaterThan(b.size / 2 + 10); } });
  it('tell their story when you look at them', () => { for (const id of Object.keys(FOUNTAINS) as WorldId[]) { const s = sightsOf(id, new Date('2026-12-28T17:30:00Z')).find(x => x.id === 'fountain')!; expect(clean(s.name)).toBe(true); expect(clean(s.story)).toBe(true); expect(s.story.length).toBeLessThanOrEqual(110); } });
  it('throw lava on arcs that no air slows down: none higher than the picture, all of them slow because they are huge', () => { const l = strands(44); expect(l).toHaveLength(44); for (const s of l) { const high = s.y * s.y / (2 * 0.016), long = 2 * s.y / 0.016; expect(high).toBeGreaterThan(3); expect(high).toBeLessThan(15); expect(long).toBeGreaterThan(30); expect(long).toBeLessThan(90); expect(Math.abs(s.z + s.x * long)).toBeLessThan(26); } });
});
