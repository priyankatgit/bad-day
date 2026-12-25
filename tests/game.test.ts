import { beforeEach, expect, test } from 'vitest';
import { createGame, restartWave, stepGame, type Creature, type Game, type GameEvent } from '../src/sim/game';
import { CREATURES, KILL_HEAL, type CreatureKind } from '../src/data/creatures';
import { WAVES } from '../src/data/waves';
import type { Input } from '../src/sim/types';
import { idle, seeded } from './helpers';

let g: Game; let rng: () => number;
beforeEach(() => { rng = seeded(); g = createGame(); g.queue = []; g.phase = 'fighting'; });
const add = (kind: CreatureKind, x: number, z: number, facing = Math.PI): Creature => {
  const c: Creature = { id: g.nextId++, kind, pos: { x, y: 0, z }, facing, push: { x: 0, y: 0, z: 0 }, velY: 0, hp: CREATURES[kind].hp, attackIn: 0, falling: false, frozen: false, holdZ: -80, screamIn: 1 };
  g.creatures.push(c); return c;
};
const run = (seconds: number, input: Partial<Input> = {}) => {
  const out: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds / 0.05); i++) out.push(...stepGame(g, { ...idle, ...input }, 0.05, rng));
  return out;
};
const of = <T extends GameEvent['type']>(ev: GameEvent[], type: T) => ev.filter(e => e.type === type) as Extract<GameEvent, { type: T }>[];
const aimAt = (c: Creature, height = 0.5) => ({ yaw: Math.atan2(-c.pos.x, -c.pos.z), pitch: Math.atan2(height - 1.7, Math.hypot(c.pos.x, c.pos.z)) });

test('splitter becomes two splitterlings, which do not split', () => {
  const c = add('splitter', 0, -4); c.hp = 1;
  run(0.05, { fire: true, ...aimAt(c) });
  expect(g.creatures.map(x => x.kind)).toEqual(['splitterling', 'splitterling']);
  g.creatures.splice(1); g.creatures[0].hp = 1; Object.assign(g.creatures[0].pos, { x: 0, z: -3 });
  g.guns.shotgun.cooldown = 0;
  run(0.05, { fire: true, ...aimAt(g.creatures[0], 0.3) });
  expect(g.creatures).toHaveLength(0);
});
test('weak spot doubles damage', () => {
  g.current = 'minigun'; g.guns.minigun.spin = 1; rng = () => 0;
  const c = add('splitter', 0, -6); c.hp = 1000;
  run(0.05, { fire: true, ...aimAt(c, 0.5) }); const body = 1000 - c.hp;
  Object.assign(c.pos, { x: 0, z: -6 }); c.push = { x: 0, y: 0, z: 0 }; c.hp = 1000; g.guns.minigun.cooldown = 0;
  run(0.05, { fire: true, ...aimAt(c, 1.23) });
  expect(1000 - c.hp).toBe(body * 2);
});
test('close blast pushes back', () => {
  const c = add('splitter', 0, -3); c.hp = 1000;
  run(0.05, { fire: true, ...aimAt(c) }); run(0.15);
  expect(c.pos.z).toBeLessThan(-3.3);
});
test('shotgun stops at the second creature, sniper goes through', () => {
  const near = add('splitter', 0, -4); add('splitter', 0, -5.5).hp = 1000; const far = add('splitter', 0, -7); near.hp = far.hp = 1000;
  run(0.05, { fire: true, ...aimAt(near, 0.9) });
  expect(near.hp).toBeLessThan(1000); expect(far.hp).toBe(1000);
  g.current = 'sniper'; g.switchLeft = 0;
  run(0.05, { fire: true, yaw: 0, pitch: -0.12 });
  expect(far.hp).toBeLessThan(1000);
});
test('attack respects its interval', () => {
  add('splitter', 0, -1.2); run(2.55);
  expect(g.player.hp).toBe(100 - 3 * CREATURES.splitter.damage);
});
test('every kill gives some health back, up to full', () => {
  const c = add('splitterling', 0, -4); c.hp = 1; g.player.hp = 50; g.player.sinceHit = 0;
  run(0.05, { fire: true, ...aimAt(c, 0.3) }); expect(g.player.hp).toBe(50 + KILL_HEAL);
  const d = add('splitterling', 0, -4); d.hp = 1; g.player.hp = 99; g.guns.shotgun.cooldown = 0;
  run(0.05, { fire: true, ...aimAt(d, 0.3) }); expect(g.player.hp).toBe(100);
});
test('a hard shove throws a creature off the roof to its death', () => {
  const c = add('splitter', 0, 19.5); c.hp = 1000; c.push = { x: 0, y: 0, z: 14 };
  const ev = run(4);
  expect(of(ev, 'killed')).toHaveLength(1); expect(of(ev, 'killed')[0].fell).toBe(true);
  expect(g.creatures).toHaveLength(0);
});
test('walking creatures never fall off', () => {
  g.player.pos.x = 19.5; g.player.pos.z = 19.5; g.player.hp = 1e9;
  for (let i = 0; i < 6; i++) add('splitter', 14 + i, 17);
  run(4); expect(g.creatures.filter(c => c.falling)).toHaveLength(0);
});
test('stalker freezes in view and moves behind your back', () => {
  const c = add('stalker', 0, -12); run(0.5); expect(c.pos.z).toBe(-12);
  run(0.5, { yaw: Math.PI }); expect(c.pos.z).toBeGreaterThan(-8);
});
test('screamer keeps its distance and speeds up the others', () => {
  const far = () => { const c = add('splitter', 0, -15); run(1); return c.pos.z; };
  const slow = far(); g.creatures = []; const s = add('screamer', 0, -80); const fast = far();
  expect(fast).toBeGreaterThan(slow + 1); expect(s.pos.z).toBeLessThan(-60);
});
test('never exceeds the alive limit', () => {
  restartWave(g, rng); g.wave = 1; restartWave(g, rng);
  for (let i = 0; i < 1500; i++) { g.player.hp = 100; stepGame(g, idle, 0.05, rng); expect(g.creatures.length).toBeLessThanOrEqual(WAVES[1].maxAlive); }
});
test('wave ends only when all are dead, then the next one starts', () => {
  const c = add('splitterling', 0, -10); run(0.05); expect(g.phase).toBe('fighting');
  g.creatures = []; void c; const ev = run(0.05);
  expect(g.phase).toBe('break'); expect(of(ev, 'waveCleared')).toHaveLength(1);
  const next = run(4.1); expect(g.wave).toBe(1); expect(g.phase).toBe('fighting'); expect(of(next, 'waveStart')).toHaveLength(1);
});
test('last wave wins', () => {
  g.wave = WAVES.length - 1; const ev = run(1);
  expect(g.phase).toBe('won'); expect(of(ev, 'won')).toHaveLength(1);
});
test('death stops the fight', () => {
  add('splitter', 0, -1); g.player.hp = 5; const ev = run(1);
  expect(g.phase).toBe('dead'); expect(of(ev, 'playerDied')).toHaveLength(1); expect(run(1)).toEqual([]);
});
test('restartWave keeps the wave and refills everything', () => {
  g.wave = 2; g.player.hp = 0; g.guns.shotgun.ammo = 0; g.phase = 'dead'; add('splitter', 0, -5);
  restartWave(g, rng); const w = WAVES[2];
  expect(g).toMatchObject({ wave: 2, phase: 'fighting', creatures: [] });
  expect(g.player.hp).toBe(100); expect(g.guns.shotgun.ammo).toBe(6);
  expect(g.queue).toHaveLength(w.splitters + w.screamers + w.stalkers);
});
test('changing gun takes a moment and ammo is kept per gun', () => {
  g.fullAmmo = false;
  run(0.05, { fire: true }); const ev = run(0.05, { gun: 'sniper', fire: true });
  expect(g.current).toBe('sniper'); expect(of(ev, 'switched')).toHaveLength(1); expect(of(ev, 'fired')).toHaveLength(0);
  expect(g.guns.shotgun.ammo).toBe(5);
});

const snipe = (z: number) => { g.current = 'sniper'; g.guns.sniper.cooldown = 0; const c = add('screamer', 0, z); return of(run(0.05, { fire: true, ...aimAt(c, 1.1) }), 'longKill'); };
test('long kill needs more than 50 m', () => {
  add('splitterling', 10, 10); expect(snipe(-45)).toHaveLength(0);
  const k = snipe(-80); expect(k).toHaveLength(1); expect(k[0].distance).toBeGreaterThan(75);
});
test('long kill waits 8 seconds, unless it ends the wave', () => {
  const keep = add('stalker', 0, -10); keep.hp = 1e6; g.player.hp = 1e9;
  Object.assign(keep.pos, { x: 15, z: -15 });
  expect(snipe(-80)).toHaveLength(1); expect(snipe(-80)).toHaveLength(0);
  g.creatures = []; expect(snipe(-80)).toHaveLength(1);
});

test('a new game has full ammo, and turning it off brings reloading back', () => {
  const run = (full: boolean) => { const h = createGame(seeded()); expect(h.fullAmmo).toBe(true); h.fullAmmo = full; h.queue = []; h.phase = 'break'; h.phaseLeft = 99; const seen: string[] = []; for (let i = 0; i < 300; i++) seen.push(...stepGame(h, { ...idle, fire: true }, 0.05, rng).map(e => e.type)); return seen; };
  expect(run(true)).not.toContain('reloadStart'); expect(run(false)).toContain('reloadStart');
});
test('full ammo stays as chosen when a wave starts again', () => {
  const h = createGame(seeded()); h.fullAmmo = false; restartWave(h, rng); expect(h.fullAmmo).toBe(false);
});
