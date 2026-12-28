import { expect, test } from 'vitest';
import { createPlayer, damagePlayer, stepPlayer } from '../src/sim/player';
import { clampDt } from '../src/loop';
import { COVER } from '../src/data/arena';
import { idle } from './helpers';

test('walks forward at 6 m/s', () => {
  const p = createPlayer(); stepPlayer(p, { ...idle, moveZ: 1 }, 0.05);
  expect(p.pos.z).toBeCloseTo(-0.3);
});
test('walks where it looks', () => {
  const p = createPlayer(); stepPlayer(p, { ...idle, moveZ: 1, yaw: Math.PI / 2 }, 0.05);
  expect(p.pos.x).toBeCloseTo(-0.3);
});
test('sprints at 9 m/s', () => {
  const p = createPlayer(); stepPlayer(p, { ...idle, moveZ: 1, sprint: true }, 0.05);
  expect(p.pos.z).toBeCloseTo(-0.45);
});
test('diagonal is not faster', () => {
  const p = createPlayer(); stepPlayer(p, { ...idle, moveZ: 1, moveX: 1 }, 0.05);
  expect(Math.hypot(p.pos.x, p.pos.z)).toBeCloseTo(0.3);
});
test('cannot leave the roof', () => {
  const p = createPlayer();
  for (let i = 0; i < 400; i++) stepPlayer(p, { ...idle, moveZ: 1 }, 0.05);
  expect(p.pos.z).toBeCloseTo(-19.5);
});
test('cannot walk through cover', () => {
  const c = COVER[0]; const p = createPlayer();
  p.pos.x = c.x; p.pos.z = c.z + c.r + 2;
  for (let i = 0; i < 40; i++) {
    stepPlayer(p, { ...idle, moveZ: 1 }, 0.05);
    expect(Math.hypot(p.pos.x - c.x, p.pos.z - c.z)).toBeGreaterThanOrEqual(c.r + 0.39);
  }
});
test('jump lands back on the floor', () => {
  const p = createPlayer(); stepPlayer(p, { ...idle, jump: true }, 0.05);
  expect(p.pos.y).toBeGreaterThan(0);
  for (let i = 0; i < 60; i++) stepPlayer(p, idle, 0.05);
  expect(p.pos.y).toBe(0);
});
test('heals only after 5 quiet seconds', () => {
  const p = createPlayer(); damagePlayer(p, 40);
  for (let i = 0; i < 80; i++) stepPlayer(p, idle, 0.05);
  expect(p.hp).toBe(60);
  for (let i = 0; i < 200; i++) stepPlayer(p, idle, 0.05);
  expect(p.hp).toBe(100);
});
test('long, negative and invalid frames are safe', () => {
  expect(clampDt(8)).toBe(0.05); expect(clampDt(-1)).toBe(0); expect(clampDt(NaN)).toBe(0);
});
const push = (p: ReturnType<typeof createPlayer>, x: number, z: number, seconds: number) => { const l = Math.hypot(x, z); for (let i = 0; i < seconds * 60; i++) stepPlayer(p, { ...idle, moveX: x / l, moveZ: -z / l }, 1 / 60); };
test('no corner of the roof holds you: any push that is not straight at the wall slides you out', () => {
  for (const [cx, cz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const [x, z] of [[1, 0], [0, 1], [1, 0.35], [0.35, 1]]) {
    const p = createPlayer(); push(p, cx, cz, 6); const from = { ...p.pos }; push(p, cx * x, cz * z, 0.6); expect(Math.hypot(p.pos.x - from.x, p.pos.z - from.z)).toBeGreaterThan(1.2);
  }
});
test('walking along a wall keeps its pace instead of sticking to it', () => {
  const p = createPlayer(); push(p, 0, 1, 5); expect(p.pos.z).toBeCloseTo(19.5); push(p, 0.3, 1, 1); expect(p.pos.x).toBeGreaterThan(3.2); expect(p.pos.z).toBeCloseTo(19.5);
});
test('walking straight at a wall stays where it is', () => { const p = createPlayer(); push(p, 0, 1, 5); push(p, 0, 1, 1); expect(p.pos.x).toBeCloseTo(0); });
test('god mode and longer life: only a share of each hit counts', () => {
  const p = createPlayer(); damagePlayer(p, 30, 1 / 3); expect(p.hp).toBeCloseTo(90); expect(p.sinceHit).toBe(0); damagePlayer(p, 9999, 0); expect(p.hp).toBeCloseTo(90);
});
