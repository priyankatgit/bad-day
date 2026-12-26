import { expect, test } from 'vitest';
import { WAVES } from '../src/data/waves';
import { createBot } from '../src/dev/bot';
import { createGame, restartWave, stepGame } from '../src/sim/game';
import { seeded } from './helpers';

/** Fights only the giant, without a screen. */
function fight(seed: number, skill: number, toys: boolean, dodges = true) {
  const rng = seeded(seed), g = createGame(rng), bot = createBot(skill, toys, dodges); g.wave = WAVES.length - 1; restartWave(g, rng); let deaths = 0, hurt = 0, from = 0, strikes = 0; const acts: number[] = [];
  for (let i = 0; i < 60 * 420 && g.phase !== 'won' && deaths < 12; i++) for (const e of stepGame(g, bot(g, 1 / 60), 1 / 60, rng)) {
    if (e.type === 'playerHit') hurt += e.amount; if (e.type === 'clawWarn' || e.type === 'beamWarn') strikes++; if (e.type === 'bossReel' || e.type === 'bossDead') acts.push(Math.round(g.stats.time - from));
    if (e.type === 'playerDied') { deaths++; restartWave(g, rng); from = g.stats.time; acts.length = 0; }
  }
  return { won: g.phase === 'won', deaths, seconds: Math.round(g.stats.time - from), acts, hurt, strikes, kills: g.stats.kills };
}
test('an average player beats the giant, and the fight is neither a blink nor a chore', () => {
  if (process.env.SHOW) { const skill = Number(process.env.SHOW); for (const [name, toys, dodges] of [['all guns', true, true], ['minigun', false, true], ['careless', true, false]] as const) for (const s of [1, 2, 3]) process.stdout.write(`${skill} ${name} ${JSON.stringify(fight(s, skill, toys, dodges))}\n`); return; }
  for (const seed of [1, 2, 3]) { const r = fight(seed, 0.8, seed !== 3); expect(r.won).toBe(true); expect(r.deaths).toBeLessThanOrEqual(5); expect(r.seconds).toBeGreaterThan(90); expect(r.seconds).toBeLessThan(270); }
}, 30000);
