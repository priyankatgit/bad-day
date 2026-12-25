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
