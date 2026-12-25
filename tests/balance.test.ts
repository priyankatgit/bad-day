import { expect, test } from 'vitest';
import { createBot } from '../src/dev/bot';
import { createGame, restartWave, stepGame } from '../src/sim/game';
import { WAVES } from '../src/data/waves';
import { seeded } from './helpers';

/** Plays whole games without a screen, to see whether the game is winnable and well paced. */
function playthrough(seed: number, skill: number) {
  const rng = seeded(seed), g = createGame(rng), bot = createBot(skill), waves: number[] = [], near: number[] = []; let deaths = 0, hurt = 0, long = 0, from = 0;
  for (let i = 0; i < 60 * 1500 && g.phase !== 'won'; i++) {
    for (const e of stepGame(g, bot(g, 1 / 60), 1 / 60, rng)) {
      if (e.type === 'playerHit') hurt += e.amount; if (e.type === 'longKill') long++;
      if (e.type === 'killed') near.push(Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z));
      if (e.type === 'waveCleared') { waves.push(Math.round(g.stats.time - from)); from = g.stats.time; }
      if (e.type === 'playerDied') { deaths++; restartWave(g, rng); }
    }
    if (deaths > 25) break;
  }
  near.sort((a, b) => a - b);
  return { won: g.phase === 'won', deaths, hurt, long, waves, minutes: +(g.stats.time / 60).toFixed(1), kills: g.stats.kills, thrown: g.stats.thrown, medianKill: +near[near.length >> 1].toFixed(1) };
}
test('an average player can win all waves, with some long kills on the way', () => {
  const runs = [1, 2, 3].map(s => playthrough(s, 0.8));
  if (process.env.SHOW) for (const skill of [0.45, 0.8, 1.2]) console.log(skill, [1, 2, 3].map(s => JSON.stringify(playthrough(s, skill))).join('\n'));
  for (const r of runs) { expect(r.won).toBe(true); expect(r.waves).toHaveLength(WAVES.length); expect(r.long).toBeGreaterThanOrEqual(3); }
}, 30000);
