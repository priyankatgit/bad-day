import { appendFileSync } from 'fs';
import { expect, test } from 'vitest';
import { createPilot } from '../src/dev/pilot';
import { createFlight, hitBoxes, restartFlight, stepFlight } from '../src/sim/flight';
import { seeded } from './helpers';

test('a decent pilot wins the sky in a few minutes, and it is no walk in the park', () => {
  const rows: string[] = [];
  for (const seed of process.env.SHOW ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2, 3]) {
    const rng = seeded(seed * 77), boxes = Array.from({ length: 60 }, () => ({ x: (rng() - 0.5) * 420, z: (rng() - 0.5) * 420, w: 22, d: 22, h: rng() * 60 })).filter(b => Math.hypot(b.x, b.z) > 40), old = Math.random; Math.random = rng;
    try { const f = createFlight(boxes, { x: 0, y: 20, z: 0 }), fly = createPilot((o, d) => hitBoxes(boxes, o, d)); let deaths = 0, low = 100, hits = 0, t = 0; for (; t < 60 * 900 && f.phase !== 'won'; t++) { if (f.phase === 'dead') { deaths++; if (deaths > 12) break; restartFlight(f, rng); } for (const e of stepFlight(f, fly(f, 1 / 60), 1 / 60, rng)) if (e.type === 'heliHit') hits++; low = Math.min(low, f.heli.hp); }
      rows.push(`${f.phase} ${(t / 3600).toFixed(1)} min, deaths ${deaths}, lowest ${low.toFixed(0)}, hits ${hits}, downed ${f.stats.downed}`); if (process.env.SHOW) continue; expect(f.phase).toBe('won'); expect(deaths).toBeLessThan(6); expect(t / 60).toBeLessThan(60 * 7); expect(t / 60).toBeGreaterThan(60); expect(hits).toBeGreaterThan(3); }
    finally { Math.random = old; }
  }
  if (process.env.SHOW) appendFileSync(process.env.SHOW, rows.join('\n') + '\n');
});
