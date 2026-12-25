import { expect, test } from 'vitest';
import { overtimeWave, WAVES } from '../src/data/waves';
import { createGame, restartWave, stepGame, type Input } from '../src/sim/game';
import { seeded } from './helpers';

const still: Input = { moveX: 0, moveZ: 0, yaw: 0, pitch: 0, fire: false, reload: false, jump: false, sprint: false, gun: null };
const total = (n: number) => { const w = overtimeWave(n); return w.splitters + w.screamers + w.stalkers; };

test('overtime waves only ever get bigger, up to what a computer can draw', () => {
  for (let n = 1; n < 60; n++) { expect(total(n)).toBeGreaterThanOrEqual(total(n - 1)); expect(overtimeWave(n).interval).toBeLessThanOrEqual(overtimeWave(n - 1).interval); }
  expect(total(8)).toBeGreaterThan(total(0) * 2); expect(total(500)).toBeLessThanOrEqual(260); expect(overtimeWave(500).maxAlive).toBeLessThanOrEqual(Math.max(...WAVES.map(w => w.maxAlive))); expect(overtimeWave(500).interval).toBeGreaterThan(0.1);
});
test('overtime never says you have won: after every wave comes the next', () => {
  const rng = seeded(5), g = createGame(rng, true), seen: string[] = [];
  for (let i = 0; i < 60 * 60 && g.wave < WAVES.length + 3; i++) { g.queue = []; g.creatures = []; g.player.hp = 100; for (const e of stepGame(g, still, 1 / 10, rng)) seen.push(e.type); }
  expect(g.wave).toBe(WAVES.length + 3); expect(seen).not.toContain('won'); expect(seen.filter(t => t === 'waveCleared').length).toBeGreaterThanOrEqual(WAVES.length + 3);
});
test('trying again in overtime keeps the wave you reached', () => {
  const rng = seeded(6), g = createGame(rng, true); g.wave = 11; restartWave(g, rng); expect(g.overtime).toBe(true); expect(g.wave).toBe(11); expect(g.queue.length).toBe(total(11));
});
test('the story itself is unchanged', () => { const g = createGame(seeded(7)); expect(g.overtime).toBe(false); expect(g.queue.length).toBe(WAVES[0].splitters); });
