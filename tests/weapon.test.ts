import { expect, test } from 'vitest';
import { GUNS } from '../src/data/guns';
import { createWeapon, pelletDirections, stepWeapon } from '../src/sim/weapon';
import { hitCover, hitCreature } from '../src/sim/hit';
import { COVER } from '../src/data/arena';

const { shotgun: SHOTGUN, minigun: MINIGUN, sniper: SNIPER } = GUNS;

test('fires at once, then waits for the pump', () => {
  const w = createWeapon(SHOTGUN);
  expect(stepWeapon(w, SHOTGUN, true, false, 0.05)).toContain('fired');
  expect(stepWeapon(w, SHOTGUN, true, false, 0.05)).toEqual([]);
  expect(w.ammo).toBe(5);
});
test('holding fire empties, reloads itself and never goes below zero', () => {
  const w = createWeapon(SHOTGUN); const seen: string[] = []; let lowest = 6;
  for (let i = 0; i < 160; i++) { seen.push(...stepWeapon(w, SHOTGUN, true, false, 0.05)); lowest = Math.min(lowest, w.ammo); }
  expect(lowest).toBe(0); expect(seen).toContain('reloadStart'); expect(seen).toContain('reloadEnd');
  expect(seen.filter(e => e === 'fired').length).toBeGreaterThan(6);
});
test('reload on a full magazine does nothing', () => {
  expect(stepWeapon(createWeapon(SHOTGUN), SHOTGUN, false, true, 0.05)).toEqual([]);
});
test('magazines match the design', () => {
  expect([SHOTGUN.magazine, MINIGUN.magazine, SNIPER.magazine]).toEqual([6, 200, 5]);
});
test('minigun spins up before firing', () => {
  const w = createWeapon(MINIGUN);
  expect(stepWeapon(w, MINIGUN, true, false, 0.05)).toEqual([]);
  const seen: string[] = [];
  for (let i = 0; i < 20; i++) seen.push(...stepWeapon(w, MINIGUN, true, false, 0.05));
  expect(seen).toContain('fired');
});
test('minigun fires at the same rate at 60 and 144 frames per second', () => {
  const shots = (fps: number) => {
    const w = createWeapon(MINIGUN); w.spin = 1; let n = 0;
    for (let i = 0; i < fps * 2; i++) n += stepWeapon(w, MINIGUN, true, false, 1 / fps).filter(e => e === 'fired').length;
    return n;
  };
  expect(Math.abs(shots(60) - shots(144))).toBeLessThanOrEqual(1);
});
test('minigun overheats, stops, then recovers', () => {
  const w = createWeapon(MINIGUN); const seen: string[] = [];
  for (let i = 0; i < 190; i++) seen.push(...stepWeapon(w, MINIGUN, true, false, 0.05));
  expect(seen).toContain('overheated');
  for (let i = 0; i < 100; i++) stepWeapon(w, MINIGUN, false, false, 0.05);
  expect(w.overheated).toBe(false); expect(w.heat).toBe(0);
});
test('9 unit-length pellets stay inside the spread cone', () => {
  const dirs = pelletDirections({ x: 0, y: 0, z: -1 }, SHOTGUN, Math.random);
  expect(dirs).toHaveLength(9);
  for (const d of dirs) {
    expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1);
    expect(-d.z).toBeGreaterThanOrEqual(Math.cos(SHOTGUN.spreadDeg * Math.PI / 180) - 1e-6);
  }
});
test('pellets aimed straight up or down are still valid', () => {
  for (const y of [1, -1]) for (const d of pelletDirections({ x: 0, y, z: 0 }, SHOTGUN, Math.random)) expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1);
});

const target = { pos: { x: 0, y: 0, z: -10 }, facing: Math.PI, kind: 'splitter' as const };
const f = { x: 0, y: 0, z: -1 };
test('body shot, weak-spot shot, back shot and miss', () => {
  expect(hitCreature({ x: 0, y: 0.6, z: 0 }, f, target)).toMatchObject({ weak: false });
  expect(hitCreature({ x: 0, y: 1.2, z: 0 }, f, target)).toMatchObject({ weak: true });
  expect(hitCreature({ x: 0, y: 1.2, z: 0 }, f, { ...target, facing: 0 })).toMatchObject({ weak: false });
  expect(hitCreature({ x: 3, y: 1, z: 0 }, f, target)).toBeNull();
  expect(hitCreature({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, target)).toBeNull();
});
test('cover stops low shots and lets high shots pass', () => {
  const c = COVER[0]; const at = (y: number) => hitCover({ x: c.x, y, z: c.z + 8 }, f);
  expect(at(c.h - 0.2)).toBeCloseTo(8 - c.r);
  expect(at(c.h + 0.5)).toBe(Infinity);
});

const hold = (spec: typeof SHOTGUN, seconds: number, w = createWeapon(spec)) => {
  const seen: string[] = []; for (let i = 0; i < seconds * 60; i++) seen.push(...stepWeapon(w, spec, true, false, 1 / 60, true));
  return { w, seen, shots: seen.filter(e => e === 'fired').length };
};
test('full ammo: every gun keeps firing for a minute and never stops to reload or cool', () => {
  for (const spec of [SHOTGUN, MINIGUN, SNIPER]) {
    const { w, seen, shots } = hold(spec, 60);
    expect(new Set(seen)).toEqual(new Set(['fired'])); expect(w.ammo).toBe(spec.magazine);
    expect(shots).toBeGreaterThanOrEqual(Math.floor((60 - spec.spinUp) / spec.fireInterval) - 1);
  }
});
test('full ammo: the reload key does nothing', () => {
  const w = createWeapon(SHOTGUN); w.ammo = 2;
  expect(stepWeapon(w, SHOTGUN, false, true, 0.05, true)).toEqual([]); expect(w.reloadLeft).toBe(0);
});
test('full ammo switched on during a reload or an overheat lets the gun fire at once', () => {
  const w = createWeapon(MINIGUN); Object.assign(w, { ammo: 0, reloadLeft: 1.5, overheated: true, heat: 1, spin: 1 });
  expect(stepWeapon(w, MINIGUN, true, false, 0.05, true)).toEqual(['fired']);
});
test('full ammo switched off gives a full magazine that runs out again', () => {
  const { w } = hold(SHOTGUN, 20); expect(w.ammo).toBe(6);
  const seen: string[] = []; for (let i = 0; i < 160; i++) seen.push(...stepWeapon(w, SHOTGUN, true, false, 0.05));
  expect(seen).toContain('reloadStart');
});
