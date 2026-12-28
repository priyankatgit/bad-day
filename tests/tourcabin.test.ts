import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { COCKPIT, FLOOR, ROOMS, SILL } from '../src/tour/aboard';
import { furnish, sunInside } from '../src/tour/cabin';
import { angleAtHeight, skinAt } from '../src/tour/hull';
import { fittings } from '../src/tour/ship';
import { DOOR } from '../src/tour/skin';

const { room, gate, solids } = furnish(true), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const points = (f: (x: number, y: number, z: number) => void) => { for (const g of room) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) f(p.getX(i), p.getY(i), p.getZ(i)); } };

describe('the room behind the door', () => {
  it('fits into the ship: nothing pokes through the hull', () => {
    let worst = 0, where = ''; points((x, y, z) => { const top = skinAt(z, Math.PI / 2, 1).y, w = y > top ? 0 : skinAt(z, angleAtHeight(z, Math.max(y, 1.95)), 1).x, out = y > top ? y - top : Math.abs(x) - w; if (out > worst) { worst = out; where = [x, y, z].map(v => v.toFixed(2)).join(' '); } }); expect(worst, where).toBeLessThan(0.004);
  });
  it('has nothing in it that belongs on the outside', () => {
    let worst = 0, where = ''; for (const g of Object.values(fittings(true))) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (z < -4 || z > 2.42 || y < FLOOR) continue; const top = skinAt(z, Math.PI / 2, 1).y; if (y > top) continue; const deep = Math.min(top - y, skinAt(z, angleAtHeight(z, y), 1).x - Math.abs(x)); if (deep > worst) { worst = deep; where = [x, y, z].map(v => v.toFixed(2)).join(' '); } } } expect(worst, where).toBeLessThan(0.08);
  });
  it('leaves the way free: from the door along the aisle to the pilots, for a person in a suit', () => {
    const BODY = 0.13; let hit = ''; points((x, y, z) => { for (const [a, b, c, d] of ROOMS) { if (z < SILL - 0.05) continue; const low = (z < SILL + 0.1 ? COCKPIT : FLOOR) + 0.16; if (x > a - BODY && x < Math.min(b, 2) + BODY && z > c - BODY + 0.02 && z < d + BODY - 0.02 && y > low && y < FLOOR + 1.55) hit = [x, y, z].map(v => v.toFixed(2)).join(' '); } }); expect(hit).toBe('');
    for (const [x0, x1, y0, y1, z0, z1] of solids) { expect(x1).toBeGreaterThan(x0); expect(y1).toBeGreaterThan(y0); expect(z1).toBeGreaterThan(z0); }
  });
  it('is not too heavy for a phone', () => { let n = 0; for (const g of furnish(false).room) n += g.attributes.position.count; expect(n).toBeLessThan(150000); expect(gate.length).toBeGreaterThan(1); });
  it('lets the Sun in only through the door and the windows', () => {
    const floor = V(1.6, FLOOR, 0.6), low = V(0.95, 0.3, 0).normalize(); expect(sunInside(floor, low, 1)).toBe(true); expect(sunInside(floor, low, 0)).toBe(false); expect(sunInside(floor, V(-0.95, 0.3, 0).normalize(), 1)).toBe(false); /* The upper half of the door is a roof over the steps. */ expect(sunInside(floor, V(0.35, 0.94, 0).normalize(), 1)).toBe(false);
    const w = V(2.2, 3.44, -1.93), p = V(-0.4, 2.6, -1.2), s = w.clone().sub(p).normalize(); expect(sunInside(p, s, 0)).toBe(true); expect(sunInside(p, V(s.x, s.y + 0.25, s.z).normalize(), 0)).toBe(false); expect(sunInside(V(-2, 3, 2), V(0.9, 0.2, 0.1).normalize(), 1)).toBe(false); expect(DOOR.y1).toBeGreaterThan(DOOR.y0);
  });
});
