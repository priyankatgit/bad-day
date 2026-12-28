import { describe, expect, test } from 'vitest';
import { clearOfShip, createWalk, goRound, type Legs } from '../src/tour/walk';
import { WORLDS, WORLD_IDS } from '../src/tour/worlds';

const rest: Legs = { x: 0, z: 0, run: false, jump: false }, flat = () => 0;
const jump = (id: keyof typeof WORLDS) => { const k = createWalk(WORLDS[id], () => 5); k.place(0, 0, 0); let top = 0, t = 0; k.step(1 / 60, { ...rest, jump: true }); while (!k.me.ground && t < 60) { k.step(1 / 60, rest); top = Math.max(top, k.me.y - 5); t += 1 / 60; } return { top, t }; };
describe('walking on other worlds', () => {
  test('on the Moon you jump higher and hang far longer than on Earth', () => { const m = jump('moon'), e = jump('earth'); expect(e.top).toBeGreaterThan(0.25); expect(e.top).toBeLessThan(0.6); expect(m.top).toBeGreaterThan(e.top); expect(m.t / e.t).toBeGreaterThan(3); });
  test('Enceladus lets you float for ages, and you always come down', () => { const n = jump('enceladus'); expect(n.t).toBeGreaterThan(5); expect(n.t).toBeLessThan(60); });
  test('the pack carries you as long as the key is held, then sets you down', () => { for (const id of WORLD_IDS) { const k = createWalk(WORLDS[id], () => 5); k.place(0, 0, 0); for (let i = 0; i < 240; i++) k.step(1 / 60, { ...rest, jump: true }); expect(k.me.y - 5, id).toBeGreaterThan(4); let n = 0; while (!k.me.ground && n++ < 60 * 60) k.step(1 / 60, rest); expect(k.me.ground, id).toBe(true); expect(k.me.y).toBeCloseTo(5); } });
  test('forward is where you look', () => { const k = createWalk(WORLDS.mars, flat); k.place(0, 0, Math.PI / 2); for (let i = 0; i < 120; i++) k.step(1 / 60, { ...rest, z: -1 }); expect(k.me.x).toBeGreaterThan(2); expect(Math.abs(k.me.z)).toBeLessThan(0.1); });
  test('light worlds start and stop slowly', () => { const go = (id: 'moon' | 'earth') => { const k = createWalk(WORLDS[id], () => 5); k.place(0, 0, 0); let n = 0; while (Math.hypot(k.me.vx, k.me.vz) < 2 && n++ < 600) k.step(1 / 60, { ...rest, z: -1 }); return n; }; expect(go('moon')).toBeGreaterThan(go('earth') * 1.8); });
  test('every step leaves a print, left and right in turn', () => { const k = createWalk(WORLDS.earth, () => 5); k.place(0, 0, 0); for (let i = 0; i < 300; i++) k.step(1 / 60, { ...rest, z: -1 }); expect(k.steps.length).toBeGreaterThan(6); for (let i = 1; i < k.steps.length; i++) expect(k.steps[i].left).not.toBe(k.steps[i - 1].left); });
  test('a wall stops you, a hill does not', () => { const wall = createWalk(WORLDS.earth, (_x, z) => (z < -5 ? 40 : 5)); wall.place(0, 0, 0); for (let i = 0; i < 400; i++) wall.step(1 / 60, { ...rest, z: -1 }); expect(wall.me.z).toBeGreaterThan(-5.6); const hill = createWalk(WORLDS.earth, (_x, z) => 5 + Math.max(0, -z) * 0.6); hill.place(0, 0, 0); for (let i = 0; i < 400; i++) hill.step(1 / 60, { ...rest, z: -1 }); expect(hill.me.y).toBeGreaterThan(9); });
  test('a stone is walked round, or stood upon', () => { const s = [{ x: 0, z: -6, r: 1.2, top: 1 }], k = createWalk(WORLDS.mars, flat, () => s); k.place(0, 0, 0); for (let i = 0; i < 500; i++) { k.step(1 / 60, { ...rest, z: -1 }); if (k.me.y < 0.5) expect(Math.hypot(k.me.x - s[0].x, k.me.z - s[0].z)).toBeGreaterThan(1.1); } });
  test('the sea lets you wade and holds you at the edge of the deep', () => { const k = createWalk(WORLDS.earth, (_x, z) => 1 + z * 0.1); k.place(0, 0, 0); for (let i = 0; i < 3000; i++) k.step(1 / 60, { ...rest, z: -1 }); expect(k.me.wet).toBeGreaterThan(0.6); expect(k.me.wet).toBeLessThan(1.3); });
  test('a slow picture gives the same walk as a fast one', () => { const go = (dt: number) => { const k = createWalk(WORLDS.venus, () => 5); k.place(0, 0, 0.3); for (let t = 0; t < 4; t += dt) k.step(dt, { ...rest, z: -1, run: true }); return k.me; }; const a = go(1 / 60), b = go(1 / 24); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.8); });
});

describe('walking round an old machine', () => {
  // The lens may look a little past it, and on the Moon you slide: the distance has to hold all the same.
  test('keeps its distance, wherever you look and however light you are', () => { for (const id of ['moon', 'mars', 'venus', 'titan'] as const) for (const aside of [0, -0.25]) { const w = createWalk(WORLDS[id], () => 0), spot = { x: 30, z: -20 }, keep = 8.6, me = w.me; w.place(30, -20 + 9.4, 0); const from = Math.atan2(me.x - spot.x, me.z - spot.z);
    for (let t = 0; t < 14; t += 1 / 30) { me.yaw = Math.atan2(spot.x - me.x, -(spot.z - me.z)) + aside; w.step(1 / 30, { ...goRound(me, spot, keep, 0.34), run: false, jump: false }); const d = Math.hypot(me.x - spot.x, me.z - spot.z); expect(d, `${id} ${aside} ${t}`).toBeGreaterThan(keep - 0.5); expect(d).toBeLessThan(keep + 1.2); }
    const turned = Math.abs(Math.atan2(Math.sin(Math.atan2(me.x - spot.x, me.z - spot.z) - from), Math.cos(Math.atan2(me.x - spot.x, me.z - spot.z) - from))); expect(turned, id).toBeGreaterThan(0.7); } });
});
describe('the lens behind your back', () => {
  test('ducks under the ship and never sits inside it', () => { for (let x = -4; x <= 4; x += 0.25) for (let z = -9; z <= 9; z += 0.5) { const e = clearOfShip({ x, y: 102.4, z }, 100); if (Math.abs(x) < 2.6 && Math.abs(z) < 7.6) expect(e.y).toBeLessThan(101.75); } });
  test('does so softly, and leaves you alone further away', () => { let last = 0; for (let x = 9; x >= 0; x -= 0.05) { const y = clearOfShip({ x, y: 102.4, z: 0 }, 100).y; if (x < 9) expect(Math.abs(y - last)).toBeLessThan(0.12); last = y; } expect(clearOfShip({ x: 6, y: 102.4, z: 0 }, 100).y).toBe(102.4); });
  test('does not pull you down when you jump high over it', () => { expect(clearOfShip({ x: 0, y: 108, z: 0 }, 100).y).toBe(108); });
});
