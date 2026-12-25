import { beforeEach, expect, test } from 'vitest';
import { GUNS, GUN_ORDER, type GunId } from '../src/data/guns';
import { CREATURES, type CreatureKind } from '../src/data/creatures';
import { createGame, restartWave, stepGame, type Creature, type Game, type GameEvent } from '../src/sim/game';
import type { Input } from '../src/sim/types';
import { idle, seeded } from './helpers';

let g: Game; let rng: () => number;
const use = (gun: GunId) => { g.current = gun; g.switchLeft = 0; g.guns[gun].spin = 1; };
beforeEach(() => { rng = seeded(); g = createGame(); g.queue = []; g.phase = 'break'; g.phaseLeft = 999; });
const add = (kind: CreatureKind, x: number, z: number, hp = CREATURES[kind].hp): Creature => {
  const c: Creature = { id: g.nextId++, kind, pos: { x, y: 0, z }, facing: Math.PI, push: { x: 0, y: 0, z: 0 }, velY: 0, hp, attackIn: 9, falling: false, frozen: false, holdZ: z, screamIn: 99 };
  g.creatures.push(c); return c;
};
const run = (seconds: number, input: Partial<Input> = {}) => { const out: GameEvent[] = []; for (let i = 0; i < Math.round(seconds * 60); i++) out.push(...stepGame(g, { ...idle, ...input }, 1 / 60, rng)); return out; };
const once = (input: Partial<Input> = {}) => run(1 / 60, { fire: true, ...input });
const of = <T extends GameEvent['type']>(ev: GameEvent[], type: T) => ev.filter(e => e.type === type) as Extract<GameEvent, { type: T }>[];
const down = (z: number, h = 0.9) => ({ yaw: 0, pitch: Math.atan2(h - 1.7, -z) });

test('eight guns, all in hand from the start', () => {
  expect(GUN_ORDER).toEqual(['shotgun', 'minigun', 'sniper', 'rocket', 'lightning', 'plasma', 'railgun', 'blackhole']);
  for (const id of GUN_ORDER) expect(g.guns[id].ammo).toBe(GUNS[id].magazine);
});
test('a rocket flies, then hurts everyone near the blast, most in the middle', () => {
  use('rocket'); const mid = add('stalker', 0, -14, 1000), edge = add('stalker', 3.4, -14, 1000), away = add('stalker', 9, -14, 1000);
  const first = once(down(-14)); expect(of(first, 'fired')).toHaveLength(1); expect(g.shells).toHaveLength(1); expect(mid.hp).toBe(1000);
  const [b] = of(run(1), 'blast'); expect(b.gun).toBe('rocket'); expect(b.pos.z).toBeCloseTo(-13.5, 0); expect(g.shells).toHaveLength(0);
  expect(mid.hp).toBeLessThan(edge.hp); expect(edge.hp).toBeLessThan(1000); expect(away.hp).toBe(1000);
});
test('a blast throws survivors up and away, and they come down again', () => {
  use('rocket'); const c = add('stalker', 2, -10, 1000); once({ yaw: 0, pitch: -0.17 }); let top = 0, out = 0;
  for (let i = 0; i < 150; i++) { run(1 / 60, { yaw: Math.PI }); top = Math.max(top, c.pos.y); out = Math.max(out, c.pos.x); }
  expect(top).toBeGreaterThan(1); expect(out).toBeGreaterThan(3); expect(c.pos.y).toBe(0);
});
test('a direct rocket leaves nothing that could split, and reports how many died', () => {
  use('rocket'); for (const x of [-1, 0, 1]) add('splitter', x, -12);
  once(down(-12)); const ev = run(1); expect(of(ev, 'killed')).toHaveLength(3); expect(of(ev, 'blast')[0].kills).toBe(3); expect(g.creatures).toHaveLength(0);
});
test('a rocket at your own feet lifts you and does not hurt', () => {
  use('rocket'); once({ pitch: -1.45 }); let top = 0; for (let i = 0; i < 40; i++) { run(1 / 60); top = Math.max(top, g.player.pos.y); }
  expect(top).toBeGreaterThan(2); expect(g.player.hp).toBe(100);
});
test('a rocket fired at the sky ends by itself', () => {
  use('rocket'); once({ pitch: 1 }); run(6); expect(g.shells).toHaveLength(0);
});
test('lightning jumps between bodies close together and gets weaker', () => {
  use('lightning'); const a = add('stalker', 0, -10, 1000), b = add('stalker', 4, -12, 1000), c = add('stalker', 8, -13, 1000), far = add('stalker', -14, -14, 1000);
  const [arc] = of(once(down(-10)), 'arc'); expect(arc.links.length).toBe(3);
  expect(1000 - a.hp).toBeGreaterThan(1000 - b.hp); expect(1000 - b.hp).toBeGreaterThan(1000 - c.hp); expect(c.hp).toBeLessThan(1000); expect(far.hp).toBe(1000);
});
test('lightning finds a target near the aim, but not behind you or behind cover', () => {
  use('lightning'); const near = add('stalker', 1, -10, 1000), back = add('stalker', 0, 8, 1000); once(down(-10)); expect(near.hp).toBeLessThan(1000); expect(back.hp).toBe(1000);
  g.creatures = []; const hidden = add('stalker', -13, -10.1, 1000); g.guns.lightning.cooldown = 0;
  const [arc] = of(once({ yaw: Math.atan2(13, 10.1), pitch: -0.05 }), 'arc'); expect(hidden.hp).toBe(1000); expect(arc.links).toHaveLength(1);
});
test('plasma sets things on fire and they keep losing life', () => {
  use('plasma'); const c = add('stalker', 0, -8, 1000); once(down(-8)); run(0.5); expect(c.burn).toBeGreaterThan(0);
  const then = c.hp; run(1); expect(c.hp).toBeLessThan(then - 8); run(4); const rest = c.hp; run(0.5); expect(c.hp).toBe(rest);
});
test('burning alone can kill', () => {
  use('plasma'); const c = add('stalker', 0, -8); c.burn = 3; c.hp = 5; const ev = run(1); expect(of(ev, 'killed')[0].gun).toBe('plasma');
});
test('the railgun must charge, then goes through everyone and through cover', () => {
  use('railgun'); g.guns.railgun.spin = 0; const all = [add('stalker', 0, -6, 9999), add('stalker', 0, -9, 9999), add('stalker', 0, -12, 9999), add('stalker', 0, -15, 9999), add('stalker', 0, -18, 9999), add('stalker', 0.7, -11, 9999)];
  expect(of(once({ pitch: -0.05 }), 'fired')).toHaveLength(0); const ev = run(1, { fire: true, pitch: -0.05 }); expect(of(ev, 'fired')).toHaveLength(1);
  for (const c of all) expect(c.hp).toBeLessThan(9999);
  g.creatures = []; const hidden = add('stalker', -13, -10.1, 9999); use('railgun'); g.guns.railgun.cooldown = 0; once({ yaw: Math.atan2(13, 10.1), pitch: -0.05 }); expect(hidden.hp).toBeLessThan(9999);
});
test('a black hole pulls bodies in, swallows them whole, then bursts and is gone', () => {
  use('blackhole'); const near = add('splitter', 3, -14), far = add('stalker', 7, -14, 1e6), out = add('stalker', 18, 10, 1e6);
  once(down(-14, 0.2)); let opened = 0, close = 99; const ev: GameEvent[] = [];
  for (let i = 0; i < 360; i++) { const e = run(1 / 60, { yaw: Math.PI }); ev.push(...e); opened += of(e, 'opened').length; const h = g.holes[0]; if (h) close = Math.min(close, Math.hypot(far.pos.x - h.pos.x, far.pos.z - h.pos.z)); }
  expect(opened).toBe(1); expect(close).toBeLessThan(3.5); expect(g.creatures).not.toContain(near); expect(g.creatures.some(c => c.kind === 'splitterling')).toBe(false);
  expect(of(ev, 'blast').filter(b => b.gun === 'blackhole')).toHaveLength(1); expect(g.holes).toHaveLength(0); expect(out.hp).toBe(1e6);
});
test('bodies thrown beyond the edge fall and count as thrown off', () => {
  use('rocket'); const c = add('stalker', 17.5, 0, 1000); g.shells.push({ id: 99, gun: 'rocket', pos: { x: 14.6, y: 0.6, z: 0 }, vel: { x: 46, y: 0, z: 0 }, age: 0 });
  const ev = run(4); expect(g.creatures).not.toContain(c); expect(of(ev, 'killed')[0].fell).toBe(true); expect(g.stats.thrown).toBe(1);
});
test('a new try starts with a clean sky', () => {
  use('rocket'); once({ pitch: 0.5 }); g.holes.push({ id: 5, pos: { x: 0, y: 2, z: -9 }, age: 0 }); restartWave(g, rng); expect(g.shells).toHaveLength(0); expect(g.holes).toHaveLength(0);
});
test('a black hole never opens in your own face', () => {
  use('blackhole'); add('stalker', 0, -1.6, 1e6); once(down(-1.6)); let at = 0; for (let i = 0; i < 120 && !at; i++) { run(1 / 60); const h = g.holes[0]; if (h) at = Math.hypot(h.pos.x, h.pos.z); } expect(at).toBeGreaterThanOrEqual(6);
  g.holes = []; g.creatures = []; g.guns.blackhole.cooldown = 0; g.guns.blackhole.ammo = 2; once({ yaw: 1, pitch: -1.3 }); run(0.5); expect(Math.hypot(g.holes[0].pos.x, g.holes[0].pos.z)).toBeGreaterThanOrEqual(6);
});
