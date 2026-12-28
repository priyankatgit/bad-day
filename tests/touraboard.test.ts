import { describe, expect, it } from 'vitest';
import { wide } from '../src/tour/hull';
import { backAt, COCKPIT, createAboard, duck, FLOOR, FOOT, inHull, slopeAt, STAIR, swingRound, tread } from '../src/tour/aboard';
import { createWalk, type Legs } from '../src/tour/walk';
import { WORLDS, WORLD_IDS } from '../src/tour/worlds';

const rest: Legs = { x: 0, z: 0, run: false, jump: false }, go: Legs = { ...rest, z: -1 };
const on = (id: keyof typeof WORLDS, base = 12, land: (x: number, z: number) => number = () => base) => { const b = createAboard(land, () => base), w = createWalk(WORLDS[id], b.floor, () => [], b); return { b, w }; };
/** Looks towards a place and walks there. */
const walkTo = (w: ReturnType<typeof createWalk>, x: number, z: number, secs: number, near = 0.12, k: Legs = go) => { let t = 0; for (; t < secs && Math.hypot(x - w.me.x, z - w.me.z) > near; t += 1 / 60) { w.me.yaw = Math.atan2(x - w.me.x, -(z - w.me.z)); w.step(1 / 60, k); } return t; };

describe('the steps', () => {
  it('lead from the floor of the ship to the ground, all equally high, as in a house', () => { let y = FLOOR; for (let k = 1; k <= STAIR.n; k++) { expect(y - tread(k).y).toBeCloseTo(STAIR.rise, 6); y = tread(k).y; } expect(y).toBeCloseTo(STAIR.rise, 6); expect(STAIR.rise).toBeGreaterThan(0.15); expect(STAIR.rise).toBeLessThan(0.21); expect(STAIR.run).toBeGreaterThan(0.25); });
  it('your weight follows a straight line through the middle of all of them', () => { for (let k = 1; k <= STAIR.n; k++) expect(slopeAt(tread(k).x)).toBeCloseTo(tread(k).y, 6); expect(slopeAt(0)).toBe(FLOOR); expect(slopeAt(FOOT.x)).toBe(0); });
});

describe('walking into the ship and out again', () => {
  it('on every world you walk up the steps, through the door and to the seats, without a stop or a stumble', () => {
    for (const id of WORLD_IDS) { const { b, w } = on(id), me = w.me; w.place(FOOT.x + 2, 1.1, 0); expect(walkTo(w, FOOT.x, FOOT.z, 9, 0.3), id).toBeLessThan(9); for (let i = 0; i < 300 && !me.ground; i++) w.step(1 / 60, rest); let last = me.y, still = 0, x = me.x; for (let t = 0; t < 14 && me.x > 0.1; t += 1 / 60) { me.yaw = Math.atan2(-me.x, -(FOOT.z - me.z)); w.step(1 / 60, go); expect(Math.abs(me.y - last), `${id} jumps at ${me.x.toFixed(2)}`).toBeLessThan(0.025); expect(me.ground, `${id} leaves the ground at ${me.x.toFixed(2)}`).toBe(true); still = Math.abs(me.x - x) < 1e-3 ? still + 1 : 0; expect(still, `${id} is stuck at ${me.x.toFixed(2)}`).toBeLessThan(40); last = me.y; x = me.x; }
      expect(me.x, id).toBeLessThan(0.2); expect(me.y - 12, id).toBeCloseTo(FLOOR, 3); expect(b.inside(me.x, me.z, me.y), id).toBe(true); expect(walkTo(w, 0, -4.35, 12), id).toBeLessThan(12); expect(me.y - 12, id).toBeCloseTo(COCKPIT, 3); }
  });
  it('and out again, down to the ground', () => { for (const id of ['earth', 'moon', 'pluto', 'jupiter'] as const) { const { w } = on(id), me = w.me; w.place(FOOT.x, FOOT.z, 0); walkTo(w, 0, 0.6, 14); walkTo(w, 0, 1.9, 6); walkTo(w, 0, 0.6, 6); expect(walkTo(w, FOOT.x + 1, 0.6, 16), id).toBeLessThan(16); expect(me.y - 12, id).toBeLessThan(0.45); } });
  it('takes one step of the stairs at a time, and in no hurry', () => { const { w } = on('mars'), me = w.me; w.place(FOOT.x, FOOT.z, -Math.PI / 2); while (me.x > 5.2) w.step(1 / 60, go); const n = w.steps.length; let t = 0; while (me.x > 2.7 && t < 20) { w.step(1 / 60, go); t += 1 / 60; } expect(w.steps.length - n).toBeGreaterThanOrEqual(8); expect(w.steps.length - n).toBeLessThanOrEqual(11); expect(t).toBeGreaterThan(3); expect(t).toBeLessThan(7); });
  it('running does not help: nobody runs up these steps, and nobody jumps in the cabin', () => { const { w } = on('moon'), me = w.me; w.place(FOOT.x, FOOT.z, -Math.PI / 2); for (let i = 0; i < 900 && me.x > 0.2; i++) { w.step(1 / 60, { ...go, run: true, jump: i % 50 < 3 && me.x < 2.2 }); if (me.x < 5.2) { expect(me.ground).toBe(true); expect(Math.hypot(me.vx, me.vz)).toBeLessThan(1.4); } } expect(me.x).toBeLessThan(0.3); });
  it('the hand rails keep you on the steps, the walls keep you in the cabin', () => { const { b, w } = on('titan'), me = w.me; w.place(FOOT.x, FOOT.z, 0); walkTo(w, 3.6, 0.6, 9); expect(me.y - 12).toBeGreaterThan(1); me.yaw = Math.PI; for (let i = 0; i < 200; i++) w.step(1 / 60, go); expect(me.z).toBeLessThan(1); expect(me.y - 12).toBeGreaterThan(1); walkTo(w, 0, 0.6, 9); for (let a = 0; a < 40; a++) { me.yaw = a * 2.4; for (let i = 0; i < 70; i++) { w.step(1 / 60, go); expect(b.inside(me.x, me.z, me.y) || b.climbing(me.x, me.z, me.y) || Math.abs(me.y - 12) < 0.5, `${me.x} ${me.z} ${me.y}`).toBe(true); } if (me.x > 2.4) walkTo(w, 0, 0.6, 9); } });
  it('it works on uneven land too', () => { for (const s of [-0.08, 0.05, 0.1]) { const { w } = on('mars', 0, (x, z) => (Math.hypot(x, z) < 4.5 ? 0 : (Math.hypot(x, z) - 4.5) * s)), me = w.me; w.place(9, 0.6, -Math.PI / 2); walkTo(w, 0, 0.6, 20); expect(me.y).toBeCloseTo(FLOOR, 3); } });
});

describe('the ship is solid', () => {
  it('you never walk through its hull, its legs or its engines, from whichever side you come', () => {
    for (let a = 0; a < 48; a++) { const { b, w } = on(a % 2 ? 'earth' : 'moon'), me = w.me, r = a / 48 * Math.PI * 2; w.place(Math.sin(r) * 13, Math.cos(r) * 13, 0); const to = { x: ((a * 7) % 5 - 2) * 0.8, z: ((a * 11) % 13) - 6 }; for (let i = 0; i < 900; i++) { me.yaw = Math.atan2(to.x - me.x, -(to.z - me.z)); w.step(1 / 60, go); if (b.inside(me.x, me.z, me.y) || b.climbing(me.x, me.z, me.y)) break; if (me.y - 12 < 0.6) { expect(Math.abs(me.x) > wide(me.z) - 0.2 || me.z < -6.5 || me.z > 7.4, `from ${a}: ${me.x.toFixed(2)} ${me.z.toFixed(2)}`).toBe(true); for (const [x, z] of [[2.47, -3.2], [2.94, 3.9]]) expect(Math.hypot(Math.abs(me.x) - x, me.z - z)).toBeGreaterThan(0.5); } } }
  });
  it('with the jets on your back you can land on it, and stand there', () => { const { w } = on('moon'), me = w.me; w.place(0.5, 2, 0); Object.assign(me, { y: 19, ground: false }); for (let i = 0; i < 2400 && !me.ground; i++) w.step(1 / 60, rest); expect(me.ground).toBe(true); expect(me.y - 12).toBeCloseTo(backAt(me.x, me.z)!, 1); expect(me.y - 12).toBeGreaterThan(3.8); });
  it('you duck at the door and under the roof, and stand upright outside', () => { expect(duck(1.8, 0.6)).toBeGreaterThan(0.1); expect(duck(0, -4.06)).toBeGreaterThan(0.2); expect(duck(6, 0.6)).toBe(0); expect(duck(20, 20)).toBe(0); });
});

describe('the lens behind your back', () => {
  const place = (x: number, z: number, yaw: number, y: number) => (s: number) => ({ x: x - Math.sin(yaw + s) * 3.7, z: z + Math.cos(yaw + s) * 3.7, h: y + 2 });
  it('swings round you instead of looking through the ship, wherever you stand and look', () => { for (let x = 2.9; x < 9; x += 0.35) for (let yaw = 0; yaw < 6.28; yaw += 0.2) { const at = place(x, STAIR.z, yaw, slopeAt(x)), s = swingRound(at, 0), p = at(s); expect(inHull(p.x, p.z, p.h), `${x.toFixed(1)} ${yaw.toFixed(1)}`).toBe(false); } });
  it('stays right behind you where nothing is in the way', () => { expect(swingRound(place(20, 5, 1, 0), 0)).toBe(0); expect(swingRound(place(4, STAIR.z, -Math.PI / 2, 1), 0)).toBe(0); });
  it('keeps to the side it has chosen', () => { const at = place(4, STAIR.z, Math.PI / 2, 1), r = swingRound(at, 0.5), l = swingRound(at, -0.5); expect(r).toBeGreaterThan(0.5); expect(l).toBeLessThan(-0.5); });
});
