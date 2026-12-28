import { expect, test } from 'vitest';
import { CREATURES } from '../src/data/creatures';
import { createFlight, stepFlight } from '../src/sim/flight';
import { createGame, stepGame, type Creature } from '../src/sim/game';
import { createSpace, stepSpace } from '../src/sim/space';
import { shareOf } from '../src/sim/player';
import { parseSettings } from '../src/ui/settings';
import { idle } from './helpers';

const rng = () => 0.5, still = { moveX: 0, moveZ: 0, lift: 0, yaw: 0, pitch: 0, guns: false, rockets: false };
const mob = (g: ReturnType<typeof createGame>) => { for (let i = 0; i < 6; i++) g.creatures.push({ id: 100 + i, kind: 'splitter', pos: { x: Math.sin(i), y: 0, z: Math.cos(i) }, facing: 0, push: { x: 0, y: 0, z: 0 }, velY: 0, hp: 1e9, attackIn: 0, falling: false, frozen: false, holdZ: 0, screamIn: 9 } as Creature); };
const beaten = (hurts: number) => { const g = createGame(rng); g.queue = []; g.hurts = hurts; mob(g); let hits = 0, died = 0, t = 0; while (t < 60 && !died) { for (const e of stepGame(g, idle, 1 / 60, rng)) { if (e.type === 'playerHit') hits++; if (e.type === 'playerDied') died = t; } t += 1 / 60; } return { g, hits, died }; };

test('in god mode a mob can beat on you for a minute and you are untouched, but you still feel every hit', () => {
  const { g, hits, died } = beaten(shareOf(true)); expect(died).toBe(0); expect(g.phase).toBe('fighting'); expect(g.player.hp).toBe(100); expect(hits).toBeGreaterThan(100);
});
test('without god mode you last at least three times as long as before', () => { expect(beaten(shareOf(false)).died).toBeGreaterThanOrEqual(beaten(1).died * 2.8); expect(CREATURES.splitter.damage).toBe(6); });
test('the helicopter and the ship are safe in god mode too', () => {
  const f = createFlight([], { x: 0, y: 50, z: 0 }); f.hurts = 0; f.queue = []; f.heli.hp = 3; for (let i = 0; i < 20; i++) { f.bolts = [{ id: 5, pos: { x: f.heli.pos.x, y: f.heli.pos.y, z: f.heli.pos.z - 4 }, vel: { x: 0, y: 0, z: 40 }, age: 0 }]; stepFlight(f, still, 1 / 20, rng); } expect(f.phase).not.toBe('dead'); expect(f.heli.hp).toBeGreaterThanOrEqual(3);
  const s = createSpace(); s.hurts = 0; s.craft.hp = 3; for (let i = 0; i < 20; i++) { s.bolts = [{ id: 5, pos: { x: s.craft.pos.x, y: s.craft.pos.y, z: s.craft.pos.z - 4 }, vel: { x: 0, y: 0, z: 40 }, age: 0 }]; stepSpace(s, still, 1 / 20, rng); } expect(s.phase).not.toBe('dead'); expect(s.craft.hp).toBeGreaterThanOrEqual(3);
});
test('god mode is on from the first start, also for people who played before, and can be turned off', () => {
  expect(parseSettings(null).god).toBe(true); expect(parseSettings('{"volume":0.5}').god).toBe(true); expect(parseSettings('{"god":false}').god).toBe(false); expect(parseSettings('{"god":"no"}').god).toBe(true);
});
test('switching god mode on in the middle of a bad moment gives all your life back at once', () => {
  const g = createGame(rng); g.queue = []; g.player.hp = 4; g.player.sinceHit = 0; g.hurts = 0; stepGame(g, idle, 1 / 60, rng); expect(g.player.hp).toBe(100);
  const f = createFlight([], { x: 0, y: 50, z: 0 }); f.heli.hp = 4; f.hurts = 0; stepFlight(f, still, 1 / 60, rng); expect(f.heli.hp).toBe(100);
  const s = createSpace(); s.craft.hp = 4; s.hurts = 0; stepSpace(s, still, 1 / 60, rng); expect(s.craft.hp).toBe(100);
});
