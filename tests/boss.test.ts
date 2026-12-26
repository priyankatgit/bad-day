import { beforeEach, expect, test } from 'vitest';
import { GUN_ORDER } from '../src/data/guns';
import { WAVES } from '../src/data/waves';
import { ACTS, BOSS, bossEyes, EYES, openEyes } from '../src/sim/boss';
import { createGame, isSupported, restartWave, stepGame, type Game, type GameEvent } from '../src/sim/game';
import { EYE } from '../src/sim/player';
import type { Input } from '../src/sim/types';
import { idle, seeded } from './helpers';

let g: Game; let rng: () => number;
const run = (seconds: number, input: Partial<Input> | (() => Partial<Input>) = {}, each?: () => void) => { const out: GameEvent[] = []; for (let i = 0; i < Math.round(seconds / 0.05); i++) { out.push(...stepGame(g, { ...idle, ...(typeof input === 'function' ? input() : input) }, 0.05, rng)); each?.(); } return out; };
const of = <T extends GameEvent['type']>(ev: GameEvent[], type: T) => ev.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
const aim = (i: number) => { const e = bossEyes(g.boss!)[i], x = e.x - g.player.pos.x, y = e.y - EYE - g.player.pos.y, z = e.z - g.player.pos.z; return { yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) }; };
/** Lets it walk in, then keeps it from attacking or spitting, so each test looks at one thing. */
const calm = () => { const b = g.boss!; b.attacks = []; b.plan = []; b.nextIn = 1e9; b.spitIn = 1e9; g.creatures = []; g.player.hp = 100; };
const arrive = () => { while (g.boss!.phase === 'arrive') run(0.05); calm(); };
/** Kills every open eye. */
const blind = () => { const b = g.boss!; for (const i of openEyes(b)) b.eyes[i] = 1; const ev: GameEvent[] = []; g.current = 'sniper'; for (const i of [...openEyes(b)]) { g.guns.sniper.cooldown = 0; g.switchLeft = 0; ev.push(...run(0.05, { fire: true, ...aim(i) })); } return ev; };
beforeEach(() => { rng = seeded(); g = createGame(rng); g.wave = WAVES.length - 1; restartWave(g, rng); });

test('the last wave brings the giant; no other wave does, and not Overtime', () => {
  expect(g.boss).not.toBeNull(); for (let i = 0; i < WAVES.length - 1; i++) { g.wave = i; restartWave(g, rng); expect(g.boss).toBeNull(); }
  const o = createGame(rng, true); o.wave = WAVES.length - 1; restartWave(o, rng); expect(o.boss).toBeNull();
});
test('while it walks in it cannot be hurt, and does not hurt you', () => {
  g.current = 'railgun'; const ev = run(BOSS.arrive - 0.5, () => ({ fire: true, ...aim(0) })); expect(g.boss!.phase).toBe('arrive'); expect(g.boss!.eyes).toEqual(Array(6).fill(BOSS.eyeHp)); expect(g.player.hp).toBe(100);
  expect(of(ev, 'bossStep').length).toBeGreaterThanOrEqual(4); expect(of(ev, 'bossAct')).toHaveLength(0);
});
test('it ends its walk with its face over the north edge, and opens the first pair', () => {
  let ev: GameEvent[] = []; while (g.boss!.phase === 'arrive') ev = run(0.05); expect(of(ev, 'bossAct')).toMatchObject([{ act: 0 }]); expect(openEyes(g.boss!)).toEqual(ACTS[0]);
  for (const e of bossEyes(g.boss!)) { expect(e.z).toBeGreaterThan(-60); expect(e.z).toBeLessThan(-28); expect(e.y).toBeGreaterThan(2); expect(e.y).toBeLessThan(30); }
});
test('only the open pair bleeds; the rest is armour', () => {
  arrive(); g.current = 'sniper'; const shut = ACTS[1][0], [a] = openEyes(g.boss!);
  const miss = run(0.05, { fire: true, ...aim(shut) }); expect(g.boss!.eyes[shut]).toBe(BOSS.eyeHp); expect(of(miss, 'bossHit')).toMatchObject([{ eye: -1 }]);
  g.guns.sniper.cooldown = 0; const ev = run(0.05, { fire: true, ...aim(a) }); expect(g.boss!.eyes[a]).toBeLessThan(BOSS.eyeHp); expect(of(ev, 'bossHit')).toMatchObject([{ eye: a, gun: 'sniper' }]);
});
test('every gun can hurt it', () => {
  arrive(); g.player.pos = { x: 0, y: 0, z: -15 };
  for (const gun of GUN_ORDER) { g.boss!.eyes = Array(6).fill(BOSS.eyeHp); g.current = gun; g.shells = []; g.holes = []; run(7, () => ({ fire: true, ...aim(ACTS[0][0]) }), () => { g.player.pos = { x: 0, y: 0, z: -15 }; }); expect(g.boss!.eyes[ACTS[0][0]], gun).toBeLessThan(BOSS.eyeHp - 200); }
});
test('it is too big to miss: every gun reaches it from the far end of the roof', () => {
  arrive(); const at = { x: 0, y: 0, z: 18 };
  for (const gun of GUN_ORDER) { g.boss!.eyes = Array(6).fill(BOSS.eyeHp); g.current = gun; g.shells = []; g.holes = []; run(9, () => ({ fire: true, ...aim(ACTS[0][0]) }), () => { g.player.pos = { ...at }; }); expect(g.boss!.eyes[ACTS[0][0]], gun).toBeLessThan(BOSS.eyeHp - 100); }
});
test('the beam warns first; standing still is hit once per sweep', () => {
  arrive(); g.boss!.plan = [{ in: 0, kind: 'beam' }]; const ev = run(BOSS.warn - 0.1); expect(of(ev, 'beamWarn')).toHaveLength(1); expect(g.player.hp).toBe(100);
  const hit = of(run(BOSS.sweep + 0.4), 'playerHit'); expect(hit).toMatchObject([{ amount: BOSS.beamDamage }]); expect(g.boss!.attacks).toHaveLength(0);
});
test('stepping away from the marked line, or jumping, avoids the beam', () => {
  arrive(); g.boss!.plan = [{ in: 0, kind: 'beam' }]; run(0.05); const a = g.boss!.attacks[0], dx = a.to.x - a.from.x, dz = a.to.z - a.from.z, l = Math.hypot(dx, dz);
  g.player.pos.x += -dz / l * 4; g.player.pos.z += dx / l * 4; expect(of(run(BOSS.warn + BOSS.sweep + 0.2), 'playerHit')).toHaveLength(0);
  g.boss!.plan = [{ in: 0, kind: 'beam' }]; expect(of(run(BOSS.warn + BOSS.sweep + 0.2, {}, () => { g.player.pos.y = 1.2; g.player.velY = 0; }), 'playerHit')).toHaveLength(0);
});
test('the claw marks its circle first; standing there hurts once and throws you, leaving it does not', () => {
  arrive(); g.boss!.plan = [{ in: 0, kind: 'claw' }]; const ev = run(BOSS.clawWarn - 0.1); expect(of(ev, 'clawWarn')).toHaveLength(1); expect(g.player.hp).toBe(100);
  const down = run(0.3); expect(of(down, 'claw')).toHaveLength(1); expect(of(down, 'playerHit')).toMatchObject([{ amount: BOSS.clawDamage }]); expect(g.player.pos.y).toBeGreaterThan(0.3);
  run(4); g.boss!.plan = [{ in: 0, kind: 'claw' }]; run(0.05); g.player.pos.x += BOSS.clawRadius + 0.4; expect(of(run(BOSS.clawWarn + 0.3), 'playerHit')).toHaveLength(0);
});
test('its own claw squashes the creatures under it', () => {
  arrive(); g.boss!.plan = [{ in: 0, kind: 'claw' }]; run(0.05); const at = g.boss!.attacks[0].to; g.player.pos = { x: at.x + 9, y: 0, z: at.z };
  g.creatures = [{ id: 900, kind: 'splitter', pos: { x: at.x, y: 0, z: at.z }, facing: 0, push: { x: 0, y: 0, z: 0 }, velY: 0, hp: 999, attackIn: 9, falling: false, frozen: false, holdZ: 0, screamIn: 9, stun: 9 }];
  expect(of(run(BOSS.clawWarn + 0.1), 'killed')).toMatchObject([{ id: 900 }]);
});
test('while the claw stands on the roof it stops bullets', () => {
  arrive(); g.player.pos = { x: 0, y: 0, z: 15 }; g.boss!.plan = [{ in: 0, kind: 'claw' }]; run(0.05); g.player.pos = { x: 0, y: 0, z: 10 }; g.boss!.attacks[0].to = { x: 0, y: 0, z: 0 }; run(BOSS.clawWarn + 0.1);
  g.current = 'sniper'; g.guns.sniper.cooldown = 0; expect(of(run(0.05, { fire: true }), 'fired')[0].ends[0].pos.z).toBeCloseTo(BOSS.clawWidth, 0);
});
test('what it spits out lands on the roof', () => {
  arrive(); for (let n = 0; n < 12; n++) { g.boss!.spitIn = 0; run(0.05); g.boss!.spitIn = 1e9; const c = g.creatures[g.creatures.length - 1]; expect(c).toBeDefined(); for (let i = 0; i < 80 && (c.pos.y > 0 || c.pos.y < 0); i++) { g.player.hp = 100; run(0.05); } expect(c.falling).toBe(false); expect(isSupported(c.pos.x, c.pos.z)).toBe(true); g.creatures = []; }
});
test('losing a pair makes it rear up: nothing can hurt it, it does not strike, and the next pair opens', () => {
  arrive(); const ev = blind(); expect(of(ev, 'bossEye').map(e => e.eye).sort()).toEqual([...ACTS[0]].sort()); expect(of(ev, 'bossReel')).toHaveLength(1); expect(g.boss!.phase).toBe('reel'); expect(openEyes(g.boss!)).toEqual([]);
  const before = [...g.boss!.eyes], back = run(BOSS.reel + 0.2, () => ({ fire: true, ...aim(ACTS[1][0]) }), () => { g.player.hp = 100; g.creatures = []; }); expect(of(back, 'beamWarn').length + of(back, 'clawWarn').length).toBe(0);
  expect(of(back, 'bossAct')).toMatchObject([{ act: 1 }]); expect(openEyes(g.boss!)).toEqual(ACTS[1]); expect(g.boss!.eyes[ACTS[2][0]]).toBe(before[ACTS[2][0]]);
});
test('it sends a swarm while it screams', () => { arrive(); blind(); run(BOSS.reel, {}, () => { g.player.hp = 100; }); expect(g.creatures.length).toBeGreaterThanOrEqual(4); });
test('each act strikes more often than the one before', () => {
  arrive(); const strikes = [0, 1, 2].map(act => { const b = g.boss!; b.act = act; b.nextIn = 0; b.plan = []; b.attacks = []; const ev = run(30, {}, () => { g.player.hp = 100; g.creatures = []; }); return of(ev, 'beamWarn').length + of(ev, 'clawWarn').length; });
  expect(strikes[0]).toBeGreaterThanOrEqual(5); expect(strikes[1]).toBeGreaterThan(strikes[0]); expect(strikes[2]).toBeGreaterThan(strikes[1]);
});
test('the last eye ends it once: slow motion, everything drops dead, and the chapter is won when it has fallen', () => {
  arrive(); const b = g.boss!; b.act = 2; b.eyes = b.eyes.map((h, i) => (ACTS[2].includes(i) ? h : 0)); g.creatures = [{ id: 901, kind: 'splitter', pos: { x: 15, y: 0, z: 15 }, facing: 0, push: { x: 0, y: 0, z: 0 }, velY: 0, hp: 40, attackIn: 9, falling: false, frozen: false, holdZ: 0, screamIn: 9 }];
  const ev = blind(); expect(of(ev, 'bossDead')).toHaveLength(1); expect(of(ev, 'longKill')).toMatchObject([{ boss: true }]); expect(g.creatures).toHaveLength(0); expect(g.phase).toBe('fighting');
  const end = run(BOSS.dying + 0.3, () => ({ fire: true })); expect(g.phase).toBe('won'); expect(of(end, 'won')).toHaveLength(1); expect(of(end, 'bossDead')).toHaveLength(0);
});
test('it goes over backwards, away from the roof, and is heard to land once, with time left to look at it', () => {
  arrive(); const b = g.boss!; b.act = 2; b.eyes = b.eyes.map((h, i) => (ACTS[2].includes(i) ? h : 0)); blind(); let at = 0, landed = 0; const high: number[] = [], ev: GameEvent[] = [];
  while (g.boss) { const e = run(0.05); at += 0.05; ev.push(...e); if (of(e, 'bossFell').length) landed = at; if (g.boss) high.push(g.boss.pos.y); }
  expect(of(ev, 'bossFell')).toHaveLength(1); expect(of(ev, 'bossFell')[0].pos.z).toBeLessThan(-250); expect(landed).toBeGreaterThan(5); expect(at - landed).toBeGreaterThan(2.5); expect(Math.max(...high)).toBeGreaterThan(60); expect(high[high.length - 1]).toBeLessThan(-60);
});
test('nothing can kill you while it falls', () => {
  arrive(); const b = g.boss!; b.act = 2; b.eyes = b.eyes.map((h, i) => (ACTS[2].includes(i) ? h : 0)); g.player.hp = 1; b.plan = [{ in: 0.05, kind: 'beam' }, { in: 0.1, kind: 'claw' }]; blind(); run(BOSS.dying + 0.3); expect(g.phase).toBe('won');
});
test('a rocket or a black hole can end it too', () => {
  for (const gun of ['rocket', 'blackhole', 'plasma', 'lightning'] as const) {
    restartWave(g, rng); arrive(); const b = g.boss!; b.act = 2; b.eyes = b.eyes.map((_, i) => (ACTS[2].includes(i) ? 5 : 0)); g.current = gun; g.switchLeft = 0; const ev: GameEvent[] = [];
    for (let i = 0; i < 200 && g.boss?.phase === 'fight'; i++) { g.player.pos = { x: 0, y: 0, z: -15 }; const o = openEyes(b)[0]; ev.push(...run(0.05, { fire: true, ...aim(o) })); } expect(of(ev, 'bossDead'), gun).toHaveLength(1); expect(of(ev, 'longKill'), gun).toHaveLength(1);
  }
});
test('dying starts the fight again at full strength, with a shorter entrance', () => {
  arrive(); g.boss!.eyes[0] = 0; g.player.hp = 0; g.player.sinceHit = 0; run(0.05); expect(g.phase).toBe('dead'); restartWave(g, rng); expect(g.boss!.eyes[0]).toBe(BOSS.eyeHp); expect(g.boss!.act).toBe(0);
  let s = 0; while (g.boss!.phase === 'arrive') { run(0.05); s += 0.05; } expect(s).toBeLessThan(BOSS.arrive / 2);
});
test('all six eyes belong to exactly one act, and lie on the face', () => { expect(ACTS.flat().sort()).toEqual([0, 1, 2, 3, 4, 5]); for (const e of EYES) expect((e.x / BOSS.width) ** 2 + (e.y / BOSS.height) ** 2).toBeLessThan(0.8); });
