import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { direction } from '../src/tour/air';
import { createGaze, free, type Find } from '../src/tour/gaze';
import { WORLDS } from '../src/tour/worlds';

const DAY = new Date('2026-12-28T17:30:00Z'), flat = () => 0, eye = { x: 9, y: 1.7, z: 0 }, ship = { x: 0, y: 0, z: 0 };
const lens = (up: number, round: number) => { const c = new THREE.PerspectiveCamera(62, 1.78, 0.1, 1600); c.lookAt(direction(up, round)); return c; };
describe('what stands in the way', () => {
  it('a hill hides what is low behind it, not what is high above', () => { const hill = (x: number) => (x > 300 && x < 900 ? 200 : 0); expect(free(eye, direction(8, 90), hill, null)).toBe(false); expect(free(eye, direction(50, 90), hill, null)).toBe(true); expect(free(eye, direction(8, -90), hill, null)).toBe(true); });
  it('the ship hides what is behind it', () => { expect(free(eye, direction(12, -90), flat, ship)).toBe(false); expect(free(eye, direction(12, 90), flat, ship)).toBe(true); expect(free(eye, direction(70, -90), flat, ship)).toBe(true); });
});
describe('resting your eyes on something', () => {
  it('opens home on the Moon, once as something new, and tells its story', () => { const g = createGaze(WORLDS.moon, DAY, flat), h = g.home!, c = lens(h.up, h.round); let news = 0; for (let i = 0; i < 40; i++) { g.step(0.05, c, eye, null); if (g.fresh) news++; } expect(news).toBe(1); expect(g.story).toContain('home'); const s = g.spots.find(x => x.id === 'home')!; expect(s.open).toBe(true); expect(Math.abs(s.x)).toBeLessThan(0.01); expect(Math.abs(s.y)).toBeLessThan(0.01); });
  it('shows home through the ship when you ask for it, and only then', () => { const g = createGaze(WORLDS.venus, DAY, flat), h = g.home!, c = lens(h.up, h.round), d = direction(0, h.round), at = { x: d.x * -9, y: 1.7, z: d.z * -9 }; for (let i = 0; i < 20; i++) g.step(0.05, c, at, { ...ship, y: 0 }); const before = g.spots.length; g.ask(); for (let i = 0; i < 40; i++) g.step(0.05, c, at, { ...ship, y: 0 }); expect(before).toBe(free(at, h.d, flat, ship) ? 1 : 0); expect(g.spots.length).toBe(1); expect(g.story).toContain('behind the clouds'); });
  it('a thing on the ground opens only when you have walked to it', () => { const f: Find = { id: 'x', name: 'X', story: 'Here it is.', at: { x: 60, y: 1, z: 0 }, near: 12 }, g = createGaze(WORLDS.moon, DAY, flat, [f]), c = lens(-1, 90); for (let i = 0; i < 40; i++) g.step(0.05, c, eye, null); expect(g.story).toBe(''); expect(g.spots.find(s => s.id === 'x')!.far).toBeCloseTo(51, 0); for (let i = 0; i < 40; i++) g.step(0.05, c, { x: 50, y: 1.7, z: 0 }, null); expect(g.story).toBe('Here it is.'); });
});
