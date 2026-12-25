import { appendFileSync } from 'fs';
import { expect, test } from 'vitest';
import { createSpacePilot } from '../src/dev/pilot';
import { createSpace, restartSpace, stepSpace } from '../src/sim/space';
import { seeded } from './helpers';

test('a decent pilot shuts the door in a few minutes, and it is close at times', () => {
  const rows: string[] = [];
  for (const seed of process.env.SHOW ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2, 3]) {
    const rng = seeded(seed * 131), old = Math.random; Math.random = rng;
    try { const s = createSpace(), fly = createSpacePilot(); restartSpace(s, rng); let deaths = 0, hits = 0, bumps = 0, t = 0; const parts = [0, 0, 0], low = [100, 100, 100]; for (; t < 60 * 900 && s.phase !== 'won'; t++) { if (s.phase === 'dead') { deaths++; if (deaths > 12) break; restartSpace(s, rng); } parts[s.part]++; for (const e of stepSpace(s, fly(s, 1 / 60), 1 / 60, rng)) { if (e.type === 'craftHit') hits++; if (e.type === 'bump') bumps++; } low[s.part] = Math.min(low[s.part], s.craft.hp); }
      rows.push(`${s.phase} ${(t / 3600).toFixed(1)} min, parts ${parts.map(p => (p / 60).toFixed(0)).join('/')} s, deaths ${deaths}, lowest ${low.map(l => l.toFixed(0)).join('/')}, hits ${hits}, bumps ${bumps}, downed ${s.stats.downed}`); if (process.env.SHOW) continue; expect(s.phase).toBe('won'); expect(deaths).toBeLessThan(6); expect(t / 60).toBeLessThan(60 * 7); expect(t / 60).toBeGreaterThan(90); expect(Math.min(...low)).toBeLessThan(70); }
    finally { Math.random = old; }
  }
  if (process.env.SHOW) appendFileSync(process.env.SHOW, rows.join('\n') + '\n');
});
