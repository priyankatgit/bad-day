import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildRelic, RELICS, spotFor, stonesOf } from '../src/tour/finds';
import { height } from '../src/tour/heights';
import { clean } from '../src/tour/map';
import { WORLDS, type WorldId } from '../src/tour/worlds';

const ids = Object.keys(RELICS) as WorldId[], all = ids.flatMap(id => RELICS[id]!.map(r => ({ id, r })));
describe('the real machines that wait on other worlds', () => {
  it('stand where they really landed: the Moon, Mars, Venus and Titan', () => { expect(ids.sort()).toEqual(['mars', 'moon', 'titan', 'venus']); });
  it('have a short true story', () => { for (const { r } of all) { expect(clean(r.name + r.story), r.story).toBe(true); expect(r.story.length, r.story).toBeLessThanOrEqual(110); } });
  it('are as large as the real ones', () => { const size = (id: WorldId, n: string) => { const g = buildRelic(RELICS[id]!.find(r => r.id === n)!, true); g.computeBoundingBox(); const s = new THREE.Vector3(); g.boundingBox!.getSize(s); return s; };
    const eagle = size('moon', 'eagle'), rover = size('mars', 'opportunity'), venera = size('venus', 'venera'), huygens = size('titan', 'huygens'); expect(Math.max(eagle.x, eagle.z)).toBeGreaterThan(9); expect(Math.max(eagle.x, eagle.z)).toBeLessThan(10.6); expect(eagle.y).toBeGreaterThan(3); expect(eagle.y).toBeLessThan(4.2); expect(rover.z).toBeCloseTo(2.3, 0); expect(rover.y).toBeGreaterThan(1.4); expect(rover.y).toBeLessThan(1.75); expect(venera.y).toBeGreaterThan(2.3); expect(venera.y).toBeLessThan(3); expect(huygens.x).toBeGreaterThan(1.25); expect(huygens.x).toBeLessThan(1.7); });
  it('are whole: every point is a real number and knows what it is made of', () => { for (const { r } of all) for (const fine of [true, false]) { const g = buildRelic(r, fine), p = g.getAttribute('position'), n = g.getAttribute('normal'), m = g.getAttribute('aM'); expect(m.count).toBe(p.count); expect(p.count, r.id).toBeLessThan(fine ? 90000 : 60000); for (let i = 0; i < p.count * 3; i++) if (!Number.isFinite(p.array[i]) || !Number.isFinite(n.array[i])) throw new Error(`${r.id} ${i}`); } });
  it('stand on flat ground, a short walk from the ship, dry and never on top of each other', () => { for (const id of ids) { const w = WORLDS[id], at = (x: number, z: number) => height(id, x, z), put = RELICS[id]!.map(r => ({ r, s: spotFor(r, at) })); for (const { r, s } of put) { const far = Math.hypot(s.x, s.z); expect(far, r.id).toBeGreaterThan(24); expect(far, r.id).toBeLessThan(85); expect(s.lean, r.id).toBeLessThan(0.3); expect(s.y).toBeGreaterThan(w.skin.sea?.level ?? -1e9); } for (const a of put) for (const b of put) if (a !== b) expect(Math.hypot(a.s.x - b.s.x, a.s.z - b.s.z)).toBeGreaterThan(a.r.wide + b.r.wide); } });
  it('cannot be walked through, but you can stand right beside them', () => { for (const { id, r } of all) { const w = WORLDS[id], s = spotFor(r, (x, z) => height(id, x, z)), l = stonesOf(r, s); expect(l.length).toBeGreaterThan(0); for (const k of l) { expect(Math.hypot(k.x - s.x, k.z - s.z)).toBeLessThan(r.wide + 0.6); expect(k.r + 0.6).toBeLessThan(r.near); } } });
});
