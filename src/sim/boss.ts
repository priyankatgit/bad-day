import { ROOF } from '../data/arena';
import { CREATURES } from '../data/creatures';
import type { GunId } from '../data/guns';
import { kill, makeCreature, type Game, type GameEvent } from './game';
import { rayEllipsoid } from './hit';
import { damagePlayer, EYE } from './player';
import type { Vec3 } from './types';

export const BOSS = {
  /** Seconds: the long walk in, the short one when you try again, rearing up between acts, falling. */
  arrive: 12, again: 4, reel: 6.5, dying: 9.6, /** Seconds after its last eye: it starts to topple, it hits the ground. */ topples: 2.8, lands: 6.4, walk: 0.7, steps: 5,
  eyeHp: 2300, /** Half the head. */ width: 20, height: 14,
  warn: 1.15, sweep: 1.1, beamRadius: 1.5, beamLength: 16, beamDamage: 28,
  clawWarn: 1.35, clawStay: 1.2, clawLift: 0.8, clawRadius: 4, clawDamage: 38, clawWidth: 1.5, clawHeight: 60, /** Every gun reaches this far when it is the giant you shoot at. */ reach: 110,
  spitEvery: 4.2, spitMax: 6, swarm: 8,
};
/** On the face: right, up, and how big. */
export const EYES: { x: number; y: number; r: number }[] = [{ x: -11, y: 3.4, r: 2.1 }, { x: 11, y: 3.4, r: 2.1 }, { x: -4.6, y: 6.6, r: 2.3 }, { x: 4.6, y: 6.6, r: 2.3 }, { x: -5.6, y: -0.6, r: 2.9 }, { x: 5.6, y: -0.6, r: 2.9 }];
/** Which eyes open in which act. */
export const ACTS = [[0, 1], [2, 3], [4, 5]];
const MOUTH: Vec3 = { x: 0, y: -8, z: 17 };
/** What it does in each act, over and over, and how long it rests in between. */
type Kind = 'beam' | 'claw';
export interface Plan { in: number; kind: Kind; turn?: number }
const HABITS: { rest: number; moves: Plan[][] }[] = [
  { rest: 2.4, moves: [[{ in: 0, kind: 'beam' }], [{ in: 0, kind: 'claw' }]] },
  { rest: 1.7, moves: [[{ in: 0, kind: 'claw' }, { in: 0.75, kind: 'claw' }], [{ in: 0, kind: 'beam' }]] },
  { rest: 1.3, moves: [[{ in: 0, kind: 'beam' }, { in: 0.6, kind: 'beam', turn: Math.PI / 2 }], [{ in: 0, kind: 'claw' }, { in: 0.65, kind: 'claw' }, { in: 1.3, kind: 'claw' }]] },
];

/** A strike on its way. A beam runs from `from` to `to`, a claw comes down on `to`. */
export interface Attack { id: number; kind: Kind; t: number; from: Vec3; to: Vec3; hit: boolean; landed: boolean; /** Which of its four claws. */ limb: number }
export interface Boss {
  phase: 'arrive' | 'fight' | 'reel' | 'dying'; t: number; age: number; act: number; eyes: number[]; short: boolean;
  /** Where its legs stand. bend 0 upright, 1 with its face over the roof. fall 0 to 1 as it goes over backwards. */
  root: { x: number; z: number }; bend: number; fall: number; stride: number;
  /** The head: its middle, and where it looks. */
  pos: Vec3; yaw: number; pitch: number;
  attacks: Attack[]; plan: Plan[]; move: number; nextIn: number; spitIn: number; swarm: number; angle: number;
}

const ease = (k: number) => { const x = Math.max(0, Math.min(1, k)); return x * x * (3 - 2 * x); };
export const FROM = { x: 40, z: -390 }, STAND = { x: 0, z: -128 };
export const UPRIGHT = { y: 118, z: 30 }, STREET = -130;
/** How far it has gone over, as an angle. It turns round its feet, like a felled tree. */
export const leaning = (fall: number): number => fall * 1.5;

export function createBoss(short = false): Boss {
  const b: Boss = { phase: 'arrive', t: 0, age: 0, act: 0, eyes: Array(6).fill(BOSS.eyeHp), short, root: short ? { ...STAND } : { ...FROM }, bend: 0, fall: 0, stride: 0, pos: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, attacks: [], plan: [], move: 0, nextIn: 1.6, spitIn: 2.5, swarm: 0, angle: 0 };
  pose(b); return b;
}
/** The head follows from where it stands and how far it bends. */
function pose(b: Boss): void {
  const k = ease(b.bend), down = { x: Math.sin(b.age * 0.42) * 8, y: 15 + Math.sin(b.age * 0.75) * 1.6, z: -57 + Math.sin(b.age * 0.31) * 5 };
  const y = UPRIGHT.y + (down.y - UPRIGHT.y) * k - STREET, z = UPRIGHT.z + (down.z - b.root.z - UPRIGHT.z) * k, a = leaning(b.fall), c = Math.cos(a), s = Math.sin(a);
  b.pos = { x: b.root.x + (down.x - b.root.x) * k, y: STREET + y * c + z * s, z: b.root.z + z * c - y * s };
}

export const openEyes = (b: Boss): number[] => (b.phase === 'fight' ? ACTS[b.act].filter(i => b.eyes[i] > 0) : []);
/** From a point on the head (right, up, forward) to a place in the world. */
export function onHead(b: Boss, p: Vec3): Vec3 {
  const cp = Math.cos(b.pitch), sp = Math.sin(b.pitch), cy = Math.cos(b.yaw), sy = Math.sin(b.yaw), y = p.y * cp - p.z * sp, z = p.y * sp + p.z * cp;
  return { x: b.pos.x + p.x * cy + z * sy, y: b.pos.y + y, z: b.pos.z - p.x * sy + z * cy };
}
export const eyeAt = (i: number): Vec3 => { const { x, y } = EYES[i]; return { x, y, z: BOSS.width * Math.sqrt(1 - (x / BOSS.width) ** 2 - (y / BOSS.height) ** 2) }; };
export const bossEyes = (b: Boss): Vec3[] => EYES.map((_, i) => onHead(b, eyeAt(i)));

/** Distance to a claw that stands on the roof, or Infinity. */
function hitClaw(o: Vec3, d: Vec3, b: Boss): number {
  let best = Infinity; const a = d.x * d.x + d.z * d.z; if (a < 1e-9) return best;
  for (const s of b.attacks) {
    if (s.kind !== 'claw' || !s.landed || s.t > BOSS.clawWarn + BOSS.clawStay) continue;
    const ox = o.x - s.to.x, oz = o.z - s.to.z, m = ox * d.x + oz * d.z, disc = m * m - a * (ox * ox + oz * oz - BOSS.clawWidth ** 2); if (disc < 0) continue;
    const t = (-m - Math.sqrt(disc)) / a, y = o.y + d.y * t; if (t > 0 && t < best && y >= 0 && y < BOSS.clawHeight) best = t;
  }
  return best;
}
/** Where a ray meets the giant. eye is -1 for armour and closed eyes. */
export function hitBoss(o: Vec3, d: Vec3, b: Boss, girth = 0): { distance: number; eye: number } | null {
  if (b.phase === 'arrive' || b.phase === 'dying') return null;
  const body = rayEllipsoid(o, d, b.pos, BOSS.width + girth, BOSS.height + girth), claw = hitClaw(o, d, b), at = bossEyes(b);
  let best = body === null ? null : { distance: body, eye: -1 }; if (claw < (best?.distance ?? Infinity)) best = { distance: claw, eye: -1 };
  for (const i of openEyes(b)) { const r = EYES[i].r + girth, h = rayEllipsoid(o, d, at[i], r, r); if (h !== null && (!best || h < best.distance)) best = { distance: h, eye: i }; }
  return best;
}

/** Hurts one eye. quiet: many small bites, not worth a mark each. */
export function hurtBoss(g: Game, eye: number, amount: number, pos: Vec3, dir: Vec3, gun: GunId, events: GameEvent[], rng: () => number, quiet = false): void {
  const b = g.boss; if (!b || b.phase === 'arrive' || b.phase === 'dying') return;
  if (!quiet) events.push({ type: 'bossHit', eye, pos: { ...pos }, dir: { ...dir }, gun });
  if (!openEyes(b).includes(eye)) return;
  g.stats.damage += Math.min(amount, b.eyes[eye]); b.eyes[eye] = Math.max(0, b.eyes[eye] - amount); if (b.eyes[eye] > 0) return;
  events.push({ type: 'bossEye', eye, pos: bossEyes(b)[eye], dir: { ...dir } }); if (openEyes(b).length) return;
  b.attacks = []; b.plan = []; b.t = 0;
  if (b.act < ACTS.length - 1) { b.phase = 'reel'; b.swarm = BOSS.swarm; b.spitIn = 1.4; events.push({ type: 'bossReel', act: b.act, pos: { ...b.pos } }); return; }
  b.phase = 'dying'; for (const c of [...g.creatures]) kill(g, c, { x: 0, y: 1, z: 0 }, null, false, false, events, rng, false);
  const p = g.player.pos, from = { x: p.x, y: p.y + EYE, z: p.z }; g.stats.kills++; g.sinceLongKill = 0;
  events.push({ type: 'bossDead', pos: { ...pos } }, { type: 'longKill', id: -1, kind: 'stalker', from, pos: { ...pos }, dir: { ...dir }, distance: Math.hypot(pos.x - from.x, pos.y - from.y, pos.z - from.z), boss: true });
}

export const beamPoint = (a: Attack): Vec3 => { const k = Math.max(0, Math.min(1, (a.t - BOSS.warn) / BOSS.sweep)); return { x: a.from.x + (a.to.x - a.from.x) * k, y: 0, z: a.from.z + (a.to.z - a.from.z) * k }; };

function strike(g: Game, b: Boss, s: Plan, events: GameEvent[], rng: () => number): void {
  const p = g.player.pos, edge = ROOF - 1, at = { x: Math.max(-edge, Math.min(edge, p.x)), y: 0, z: Math.max(-edge, Math.min(edge, p.z)) }, id = g.nextId++;
  if (s.kind === 'claw') {
    const busy = b.attacks.filter(a => a.kind === 'claw').map(a => a.limb), side = at.x < 0 ? [0, 2, 1, 3] : [1, 3, 0, 2], limb = side.find(l => !busy.includes(l)) ?? side[0];
    b.attacks.push({ id, kind: 'claw', t: 0, from: { ...at }, to: at, hit: false, landed: false, limb }); events.push({ type: 'clawWarn', pos: { ...at } }); return;
  }
  // The marked line always runs through where the player stands, so they must move.
  b.angle = s.turn === undefined ? rng() * Math.PI : b.angle + s.turn; const dx = Math.cos(b.angle) * BOSS.beamLength, dz = Math.sin(b.angle) * BOSS.beamLength;
  b.attacks.push({ id, kind: 'beam', t: 0, from: { x: p.x - dx, y: 0, z: p.z - dz }, to: { x: p.x + dx, y: 0, z: p.z + dz }, hit: false, landed: false, limb: 0 }); events.push({ type: 'beamWarn', pos: { x: p.x, y: 0, z: p.z } });
}

function stepAttack(g: Game, b: Boss, a: Attack, dt: number, events: GameEvent[], rng: () => number): boolean {
  const p = g.player, sting = (amount: number, from: Vec3) => { a.hit = true; damagePlayer(p, amount, g.hurts); events.push({ type: 'playerHit', from: { ...from }, amount }); }; a.t += dt;
  if (a.kind === 'beam') {
    if (a.t < BOSS.warn) return true; if (!a.landed) { a.landed = true; events.push({ type: 'beamFire', pos: { ...a.from } }); }
    const at = beamPoint(a); if (!a.hit && p.pos.y < 0.9 && Math.hypot(at.x - p.pos.x, at.z - p.pos.z) < BOSS.beamRadius) sting(BOSS.beamDamage, b.pos); return a.t < BOSS.warn + BOSS.sweep;
  }
  if (a.t < BOSS.clawWarn) return true; const off = (v: Vec3) => Math.hypot(v.x - a.to.x, v.z - a.to.z);
  if (!a.landed) {
    a.landed = true; events.push({ type: 'claw', pos: { ...a.to } });
    for (const c of [...g.creatures]) if (off(c.pos) < BOSS.clawWidth + 1 + CREATURES[c.kind].radius && c.pos.y < 2 && c.pos.y > -1) kill(g, c, { x: 0, y: 1, z: 0 }, null, false, false, events, rng, false);
    if (off(p.pos) < BOSS.clawRadius && p.pos.y < 1.5) { sting(BOSS.clawDamage, a.to); p.velY = 7; p.pos.y = Math.max(p.pos.y, 0.05); }
  }
  // It is as solid as a pillar while it stands there.
  const d = off(p.pos), min = BOSS.clawWidth + 0.4; if (a.t < BOSS.clawWarn + BOSS.clawStay && d < min) { const x = d > 1e-6 ? (p.pos.x - a.to.x) / d : 0, z = d > 1e-6 ? (p.pos.z - a.to.z) / d : 1; p.pos.x = a.to.x + x * min; p.pos.z = a.to.z + z * min; }
  return a.t < BOSS.clawWarn + BOSS.clawStay + BOSS.clawLift;
}

/** One creature, out of its mouth and through the air onto the roof. */
function spit(g: Game, b: Boss, events: GameEvent[], rng: () => number): void {
  const from = onHead(b, MOUTH), to = { x: (rng() * 2 - 1) * (ROOF - 5), z: -ROOF + 4 + rng() * 15 }, up = 6, t = (up + Math.sqrt(up * up + 40 * Math.max(0, from.y))) / 20, c = makeCreature(g, 'splitter', from, rng);
  c.velY = up; c.push = { x: (to.x - from.x) / t, y: 0, z: (to.z - from.z) / t }; c.attackIn = 0.8; g.creatures.push(c); events.push({ type: 'bossSpit', pos: { ...from } });
}

export function stepBoss(g: Game, dt: number, events: GameEvent[], rng: () => number): void {
  const b = g.boss; if (!b) return; const p = g.player.pos; b.t += dt; b.age += dt;
  if (b.phase === 'arrive') {
    const all = b.short ? BOSS.again : BOSS.arrive, k = b.t / all, w = b.short ? 1 : Math.min(1, k / BOSS.walk), n = Math.floor(w * BOSS.steps), way = Math.min(1, w - Math.sin(w * BOSS.steps * Math.PI * 2) / (BOSS.steps * Math.PI * 2) * 0.8);
    b.root = { x: b.short ? 0 : FROM.x + (STAND.x - FROM.x) * way, z: b.short ? STAND.z : FROM.z + (STAND.z - FROM.z) * way }; b.bend = Math.max(0, Math.min(1, b.short ? k : (k - BOSS.walk) / (1 - BOSS.walk)));
    if (n > b.stride && !b.short) { b.stride = n; events.push({ type: 'bossStep', pos: { x: b.root.x, y: 0, z: b.root.z }, step: n }); }
    if (k >= 1) { b.phase = 'fight'; b.t = 0; b.bend = 1; events.push({ type: 'bossAct', act: b.act }); }
  } else if (b.phase === 'reel') {
    b.bend = b.t < 1.3 ? 1 - 0.55 * ease(b.t / 1.3) : 0.45 + 0.55 * ease((b.t - (BOSS.reel - 1.8)) / 1.8);
    if (b.t >= BOSS.reel) { b.phase = 'fight'; b.t = 0; b.bend = 1; b.act++; b.move = 0; b.nextIn = 1.2; b.spitIn = 3; events.push({ type: 'bossAct', act: b.act }); }
  } else if (b.phase === 'dying') {
    b.bend = 1 - 0.75 * ease(b.t / 3); const was = b.fall; b.fall = Math.max(0, Math.min(1, (b.t - BOSS.topples) / (BOSS.lands - BOSS.topples))) ** 2.4;
    if (b.fall === 1 && was < 1) events.push({ type: 'bossFell', pos: { x: b.root.x, y: STREET, z: b.root.z - 240 } });
    if (b.t >= BOSS.dying) { g.boss = null; return; }
  }
  pose(b); const d = Math.hypot(p.x - b.pos.x, p.z - b.pos.z), turn = Math.min(1, dt * 2.5), yaw = Math.max(-0.5, Math.min(0.5, Math.atan2(p.x - b.pos.x, p.z - b.pos.z))), pitch = Math.max(0, Math.min(0.45, Math.atan2(b.pos.y - EYE, d) * 0.7));
  if (b.phase !== 'dying') { b.yaw += (yaw - b.yaw) * turn; b.pitch += (pitch - b.pitch) * turn; }
  b.attacks = b.attacks.filter(a => stepAttack(g, b, a, dt, events, rng));
  if (b.phase === 'fight') {
    const h = HABITS[b.act]; if (!b.attacks.length && !b.plan.length) { b.nextIn -= dt; if (b.nextIn <= 0) { b.plan = h.moves[b.move++ % h.moves.length].map(m => ({ ...m })); b.nextIn = h.rest; } }
    for (const s of b.plan) s.in -= dt; const now = b.plan.filter(s => s.in <= 1e-9); b.plan = b.plan.filter(s => s.in > 1e-9); for (const s of now) strike(g, b, s, events, rng);
  }
  b.spitIn -= dt; if (b.spitIn > 0 || b.phase === 'arrive' || b.phase === 'dying') return;
  if (b.phase === 'reel') { if (b.swarm > 0) { b.swarm--; b.spitIn = 0.32; spit(g, b, events, rng); } return; }
  b.spitIn = BOSS.spitEvery - b.act * 0.6; if (g.creatures.length < BOSS.spitMax) spit(g, b, events, rng);
}
