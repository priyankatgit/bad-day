import { BRIDGE, ROOF } from '../data/arena';
import { BRIDGE_SPEED, CREATURES, KILL_HEAL, SCREAM_INTERVAL, SCREAM_SPEED, STALKER_VIEW, type CreatureKind } from '../data/creatures';
import { GUNS, GUN_ORDER, SWITCH_TIME, type GunId } from '../data/guns';
import { BREAK_SECONDS, LONG_KILL, overtimeWave, WAVES } from '../data/waves';
import { BOSS, createBoss, hitBoss, hurtBoss, stepBoss, type Boss } from './boss';
import { hitCover, hitCreature } from './hit';
import { avoidCover, createPlayer, damagePlayer, EYE, stepPlayer } from './player';
import { launch, stepBurning, stepHoles, stepShells, zap, type Hole, type Shell } from './ordnance';
import type { Input, Player, Vec3 } from './types';
import { createWeapon, pelletDirections, stepWeapon, type Weapon } from './weapon';

export interface Creature {
  id: number; kind: CreatureKind; pos: Vec3; facing: number; push: Vec3; velY: number; hp: number; attackIn: number;
  falling: boolean; frozen: boolean; holdZ: number; screamIn: number;
  /** Seconds left on fire, and stiff from a shock. pull 0 to 1: how firmly a black hole holds it. */
  burn?: number; stun?: number; pull?: number;
}
export interface Stats { shots: number; kills: number; damage: number; weakHits: number; thrown: number; longest: number; time: number }
export interface Game {
  phase: 'fighting' | 'break' | 'dead' | 'won'; phaseLeft: number; wave: number; queue: CreatureKind[]; spawnIn: number;
  player: Player; guns: Record<GunId, Weapon>; current: GunId; switchLeft: number; creatures: Creature[];
  /** The giant, while its chapter lasts. */
  boss: Boss | null;
  shells: Shell[]; holes: Hole[]; nextId: number; sinceLongKill: number; stats: Stats;
  /** Guns never stop to reload. On unless the player asks for reloading. */
  fullAmmo: boolean;
  /** How much of every hit counts. 1 is the full rule, 0 is god mode: you feel it, but it takes nothing. */
  hurts: number;
  /** Waves without end, beside the story. */
  overtime: boolean;
}
export type Surface = 'air' | 'floor' | 'cover' | 'flesh';
export type GameEvent =
  | { type: 'fired'; gun: GunId; from: Vec3; ends: { pos: Vec3; surface: Surface }[] }
  | { type: 'reloadStart' | 'reloadEnd' | 'overheated' | 'switched'; gun: GunId }
  | { type: 'hit'; id: number; kind: CreatureKind; pos: Vec3; dir: Vec3; weak: boolean; gun: GunId }
  | { type: 'killed'; id: number; kind: CreatureKind; pos: Vec3; dir: Vec3; gun: GunId | null; weak: boolean; fell: boolean }
  | { type: 'longKill'; id: number; kind: CreatureKind; from: Vec3; pos: Vec3; dir: Vec3; distance: number; boss?: boolean }
  /** eye is -1 for armour. */
  | { type: 'bossHit'; eye: number; pos: Vec3; dir: Vec3; gun: GunId } | { type: 'bossEye'; eye: number; pos: Vec3; dir: Vec3 } | { type: 'bossStep'; pos: Vec3; step: number }
  /** A pair is lost and it rears up; the next pair opens. */
  | { type: 'bossReel'; act: number; pos: Vec3 } | { type: 'bossAct'; act: number } | { type: 'bossDead' | 'bossFell' | 'bossSpit' | 'beamWarn' | 'beamFire' | 'clawWarn' | 'claw'; pos: Vec3 }
  | { type: 'playerHit'; from: Vec3; amount: number } | { type: 'playerDied' }
  | { type: 'blast'; gun: GunId; pos: Vec3; radius: number; kills: number } | { type: 'opened'; id: number; pos: Vec3 }
  /** links: the bodies it runs through, in order, or the one place it ends. */
  | { type: 'arc'; from: Vec3; links: Vec3[] }
  | { type: 'scream'; pos: Vec3 }
  | { type: 'waveStart' | 'waveCleared'; wave: number } | { type: 'won' };

type Rng = () => number;

const specOf = (g: Game) => (g.overtime ? overtimeWave(g.wave) : WAVES[g.wave]);
function fillQueue(g: Game, rng: Rng, again = false): void {
  const w = specOf(g); g.boss = w.boss ? createBoss(again) : null;
  const q: CreatureKind[] = [...Array(w.splitters).fill('splitter'), ...Array(w.stalkers).fill('stalker'), ...Array(w.screamers).fill('screamer')];
  for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
  // The first screamer always comes early, so its effect is noticed.
  const s = q.indexOf('screamer');
  if (s > 2) { q.splice(s, 1); q.splice(2, 0, 'screamer'); }
  g.queue = q; g.spawnIn = 0.5;
}

const freshGuns = (): Record<GunId, Weapon> => Object.fromEntries(GUN_ORDER.map(id => [id, createWeapon(GUNS[id])])) as Record<GunId, Weapon>;

export function createGame(rng: Rng = Math.random, overtime = false): Game {
  const g: Game = {
    phase: 'fighting', phaseLeft: 0, wave: 0, queue: [], spawnIn: 0, player: createPlayer(), guns: freshGuns(), current: 'shotgun',
    switchLeft: 0, creatures: [], boss: null, shells: [], holes: [], nextId: 1, sinceLongKill: Infinity, fullAmmo: true, hurts: 1, overtime,
    stats: { shots: 0, kills: 0, damage: 0, weakHits: 0, thrown: 0, longest: 0, time: 0 },
  };
  fillQueue(g, rng);
  return g;
}

export function restartWave(g: Game, rng: Rng = Math.random): void {
  const met = !!g.boss && g.boss.phase !== 'arrive'; g.phase = 'fighting'; g.creatures = []; g.shells = []; g.holes = []; g.player = createPlayer(); g.guns = freshGuns(); g.switchLeft = 0;
  fillQueue(g, rng, met);
}

export const aimDirection = (yaw: number, pitch: number): Vec3 =>
  ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });

export const isSupported = (x: number, z: number): boolean =>
  (Math.abs(x) <= ROOF && Math.abs(z) <= ROOF) || (Math.abs(x) <= BRIDGE.halfWidth && z <= -ROOF && z >= BRIDGE.end);

export function makeCreature(g: Game, kind: CreatureKind, pos: Vec3, rng: Rng): Creature {
  return { id: g.nextId++, kind, pos, facing: Math.PI, push: { x: 0, y: 0, z: 0 }, velY: 0, hp: CREATURES[kind].hp, attackIn: 0.25,
    falling: false, frozen: false, holdZ: -62 - rng() * 45, screamIn: 1 + rng() * 2 };
}

function spawn(g: Game, dt: number, rng: Rng): void {
  g.spawnIn -= dt;
  const w = specOf(g);
  const load = g.creatures.reduce((n, c) => n + Math.max(1, CREATURES[c.kind].splitsInto), 0);
  if (!g.queue.length || g.spawnIn > 0 || load + 2 > w.maxAlive) return;
  g.spawnIn = w.interval;
  const kind = g.queue.shift()!;
  const side = kind === 'screamer' ? 'bridge' : w.sides[Math.floor(rng() * w.sides.length)];
  const along = (rng() * 2 - 1) * (ROOF - 2), out = ROOF + 0.6;
  const pos = side === 'bridge' ? { x: (rng() * 2 - 1) * 3, y: 0, z: kind === 'screamer' ? -125 : -80 - rng() * 45 }
    : side === 'north' ? { x: along, y: -3, z: -out }
    : side === 'east' ? { x: out, y: -3, z: along } : { x: -out, y: -3, z: along };
  g.creatures.push(makeCreature(g, kind, pos, rng));
}

export function kill(g: Game, c: Creature, dir: Vec3, gun: GunId | null, weak: boolean, fell: boolean, events: GameEvent[], rng: Rng, split = true): void {
  g.creatures.splice(g.creatures.indexOf(c), 1);
  g.stats.kills++;
  if (g.player.hp > 0 && g.player.hp < 100) g.player.hp = Math.min(100, g.player.hp + KILL_HEAL);
  if (fell) g.stats.thrown++;
  events.push({ type: 'killed', id: c.id, kind: c.kind, pos: { ...c.pos }, dir: { ...dir }, gun, weak, fell });
  if (fell || !split) return;
  const n = CREATURES[c.kind].splitsInto;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    const child = makeCreature(g, 'splitterling', { x: c.pos.x + side * 0.45, y: c.pos.y, z: c.pos.z }, rng);
    child.push = { x: side * 5 + dir.x * 4, y: 0, z: dir.z * 4 };
    child.attackIn = 0.6;
    g.creatures.push(child);
  }
}

function shoot(g: Game, input: Input, events: GameEvent[], rng: Rng): void {
  const id = g.current, spec = GUNS[id];
  const from = { x: g.player.pos.x, y: g.player.pos.y + EYE, z: g.player.pos.z };
  const fired: Extract<GameEvent, { type: 'fired' }> = { type: 'fired', gun: id, from, ends: [] };
  events.push(fired);
  g.stats.shots++;
  if (spec.kind === 'shell') { launch(g, id, from, aimDirection(input.yaw, input.pitch)); return; }
  if (spec.kind === 'arc') { zap(g, from, aimDirection(input.yaw, input.pitch), events, rng); return; }
  const hurt = new Map<Creature, { count: number; dir: Vec3; weak: boolean; pos: Vec3 }>();

  for (const dir of pelletDirections(aimDirection(input.yaw, input.pitch), spec, rng)) {
    const cover = spec.through ? Infinity : hitCover(from, dir);
    const floor = dir.y < 0 ? -from.y / dir.y : Infinity;
    const floorHit = floor < Infinity && isSupported(from.x + dir.x * floor, from.z + dir.z * floor) ? floor : Infinity;
    const giant = g.boss && hitBoss(from, dir, g.boss, spec.girth), wall = Math.min(giant && giant.distance < BOSS.reach ? Math.max(spec.range, giant.distance) : spec.range, cover, floorHit, giant?.distance ?? Infinity);
    const hits = g.creatures.flatMap(c => { const h = hitCreature(from, dir, c, spec.girth); return h && h.distance < wall ? [{ c, ...h }] : []; })
      .sort((a, b) => a.distance - b.distance).slice(0, spec.pierce);
    for (const h of hits) {
      const pos = { x: from.x + dir.x * h.distance, y: from.y + dir.y * h.distance, z: from.z + dir.z * h.distance };
      const amount = spec.damage * (h.weak ? 2 : 1);
      g.stats.damage += Math.max(0, Math.min(amount, h.c.hp));
      h.c.hp -= amount;
      if (h.weak) g.stats.weakHits++;
      events.push({ type: 'hit', id: h.c.id, kind: h.c.kind, pos, dir, weak: h.weak, gun: id });
      const seen = hurt.get(h.c);
      if (seen) { seen.count++; seen.weak ||= h.weak; } else hurt.set(h.c, { count: 1, dir, weak: h.weak, pos });
    }
    const stopped = hits.length === spec.pierce;
    const d = stopped ? hits[hits.length - 1].distance : wall, struck = !stopped && !!giant && wall === giant.distance;
    if (struck) hurtBoss(g, giant.eye, spec.damage, { x: from.x + dir.x * d, y: from.y + dir.y * d, z: from.z + dir.z * d }, dir, id, events, rng);
    fired.ends.push({
      pos: { x: from.x + dir.x * d, y: from.y + dir.y * d, z: from.z + dir.z * d },
      surface: stopped || struck ? 'flesh' : wall === cover ? 'cover' : wall === floorHit ? 'floor' : 'air',
    });
  }

  let far: Extract<GameEvent, { type: 'longKill' }> | null = null;
  for (const [c, h] of hurt) {
    if (!g.creatures.includes(c)) continue;
    const power = spec.knockback * Math.sqrt(h.count / spec.pellets);
    c.push.x += h.dir.x * power; c.push.z += h.dir.z * power;
    if (c.hp > 0) continue;
    const distance = Math.hypot(h.pos.x - from.x, h.pos.y - from.y, h.pos.z - from.z);
    g.stats.longest = Math.max(g.stats.longest, distance);
    kill(g, c, h.dir, id, h.weak, false, events, rng, id !== 'railgun');
    if (id === 'sniper' && distance > LONG_KILL.distance && distance > (far?.distance ?? 0)) far = { type: 'longKill', id: c.id, kind: c.kind, from, pos: h.pos, dir: h.dir, distance };
  }
  const endsWave = !g.creatures.length && !g.queue.length;
  if (far && (endsWave || g.sinceLongKill >= LONG_KILL.cooldown)) { events.push(far); g.sinceLongKill = 0; }
}

function moveCreatures(g: Game, input: Input, dt: number, events: GameEvent[], rng: Rng): void {
  const p = g.player, look = aimDirection(input.yaw, input.pitch);
  const boost = g.creatures.some(c => c.kind === 'screamer') ? SCREAM_SPEED : 1;
  for (const c of [...g.creatures]) {
    const s = CREATURES[c.kind];
    if (c.pull) continue;
    if (!c.falling && c.pos.y > 0) {
      c.velY -= 20 * dt; c.pos.y += c.velY * dt; c.pos.x += c.push.x * dt; c.pos.z += c.push.z * dt;
      if (c.pos.y <= 0) { if (isSupported(c.pos.x, c.pos.z)) c.pos.y = c.velY = 0; else c.falling = true; }
      continue;
    }
    if (c.falling) {
      c.velY -= 18 * dt; c.pos.y += c.velY * dt; c.pos.x += c.push.x * dt; c.pos.z += c.push.z * dt;
      if (c.pos.y < -25) kill(g, c, { x: 0, y: -1, z: 0 }, null, false, true, events, rng);
      continue;
    }
    const speed = Math.hypot(c.push.x, c.push.z);
    c.pos.x += c.push.x * dt; c.pos.z += c.push.z * dt;
    if (speed > 3 && !isSupported(c.pos.x, c.pos.z)) { c.falling = true; c.velY = 2; continue; }
    const fade = Math.exp(-6 * dt); c.push.x *= fade; c.push.z *= fade;

    if (c.pos.y < 0) { c.pos.y = Math.min(0, c.pos.y + 4 * dt); continue; }
    if (c.stun) continue;

    const px = p.pos.x - c.pos.x, pz = p.pos.z - c.pos.z, range = Math.hypot(px, pz) || 1;
    c.facing = Math.atan2(-px, -pz);
    const onBridge = c.pos.z < -ROOF + 0.5;
    let tx = px, tz = pz, stop = s.attackRange * 0.8;
    if (c.kind === 'screamer') { tx = 0; tz = c.holdZ - c.pos.z; stop = 1; }
    else if (onBridge) { tx = Math.max(-3, Math.min(3, p.pos.x)) - c.pos.x; tz = -ROOF + 1 - c.pos.z; stop = 0; }
    if (c.kind === 'stalker') c.frozen = (-px * look.x - pz * look.z) / range > STALKER_VIEW;

    const len = Math.hypot(tx, tz);
    if (len > stop && !c.frozen && speed < 4) {
      const v = Math.min(len, s.speed * (c.kind === 'screamer' ? 1 : boost) * (onBridge && c.kind !== 'stalker' ? BRIDGE_SPEED : 1) * dt);
      c.pos.x += (tx / len) * v; c.pos.z += (tz / len) * v;
    }
    c.attackIn = Math.max(0, c.attackIn - dt);
    if (s.damage && !c.frozen && range < s.attackRange && p.pos.y < 1.2 && c.attackIn < 1e-9) {
      c.attackIn = s.attackInterval;
      damagePlayer(p, s.damage, g.hurts);
      events.push({ type: 'playerHit', from: { ...c.pos }, amount: s.damage });
    }
    if (c.kind === 'screamer') {
      c.screamIn -= dt;
      if (c.screamIn <= 0) { c.screamIn = SCREAM_INTERVAL; events.push({ type: 'scream', pos: { ...c.pos } }); }
    }
  }
  separate(g.creatures);
}

function separate(all: Creature[]): void {
  for (let i = 0; i < all.length; i++) {
    const a = all[i];
    if (a.falling || a.pull || a.pos.y < 0 || a.pos.y > 0.5) continue;
    for (let j = i + 1; j < all.length; j++) {
      const b = all[j];
      if (b.falling || b.pull || b.pos.y < 0 || b.pos.y > 0.5) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, min = CREATURES[a.kind].radius + CREATURES[b.kind].radius, d = Math.hypot(dx, dz);
      if (d >= min) continue;
      const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0, half = (min - d) / 2;
      a.pos.x -= nx * half; a.pos.z -= nz * half; b.pos.x += nx * half; b.pos.z += nz * half;
    }
    avoidCover(a.pos, CREATURES[a.kind].radius);
    // Only a hard shove may carry a creature over the edge.
    if (Math.hypot(a.push.x, a.push.z) <= 3) {
      if (a.pos.z < -ROOF) a.pos.x = Math.max(-BRIDGE.halfWidth, Math.min(BRIDGE.halfWidth, a.pos.x));
      else { a.pos.x = Math.max(-ROOF, Math.min(ROOF, a.pos.x)); a.pos.z = Math.min(ROOF, a.pos.z); }
    }
  }
}

export function stepGame(g: Game, input: Input, dt: number, rng: Rng): GameEvent[] {
  if (g.phase === 'dead' || g.phase === 'won') return [];
  const events: GameEvent[] = [];
  g.stats.time += dt; g.sinceLongKill += dt;
  stepPlayer(g.player, input, dt); if (!g.hurts) g.player.hp = 100;

  g.switchLeft = Math.max(0, g.switchLeft - dt);
  if (input.gun && input.gun !== g.current) { g.current = input.gun; g.switchLeft = SWITCH_TIME; events.push({ type: 'switched', gun: g.current }); }
  for (const id of GUN_ORDER) {
    const active = id === g.current && g.switchLeft === 0;
    for (const e of stepWeapon(g.guns[id], GUNS[id], active && input.fire, active && input.reload, dt, g.fullAmmo)) {
      if (e === 'fired') shoot(g, input, events, rng);
      else if (id === g.current) events.push({ type: e, gun: id });
    }
  }

  stepShells(g, dt, events, rng); stepHoles(g, dt, events, rng); stepBurning(g, dt, events, rng);
  stepBoss(g, dt, events, rng);
  if (g.phase === 'fighting') spawn(g, dt, rng);
  moveCreatures(g, input, dt, events, rng);

  if (g.player.hp <= 0) { g.phase = 'dead'; events.push({ type: 'playerDied' }); return events; }
  if (g.phase === 'fighting' && !g.queue.length && !g.creatures.length && !g.boss) {
    events.push({ type: 'waveCleared', wave: g.wave });
    if (!g.overtime && g.wave === WAVES.length - 1) { g.phase = 'won'; events.push({ type: 'won' }); }
    else { g.phase = 'break'; g.phaseLeft = BREAK_SECONDS; }
  } else if (g.phase === 'break') {
    g.phaseLeft -= dt;
    if (g.phaseLeft <= 0) { g.wave++; g.phase = 'fighting'; fillQueue(g, rng); events.push({ type: 'waveStart', wave: g.wave }); }
  }
  return events;
}
