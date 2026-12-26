import { ARC, BURN_DAMAGE, GUNS, HOLE, SHELLS, type GunId } from '../data/guns';
import { CREATURES } from '../data/creatures';
import { isSupported, kill, type Creature, type Game, type GameEvent } from './game';
import { BOSS, bossEyes, EYES, hitBoss, hurtBoss, openEyes } from './boss';
import { hitCover, hitCreature } from './hit';
import type { Vec3 } from './types';

/** Something in flight. */
export interface Shell { id: number; gun: GunId; pos: Vec3; vel: Vec3; age: number }
export interface Hole { id: number; pos: Vec3; age: number }
type Rng = () => number;

const middle = (c: Creature): Vec3 => ({ x: c.pos.x, y: c.pos.y + CREATURES[c.kind].height / 2, z: c.pos.z });
const away = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const hurt = (g: Game, c: Creature, amount: number) => { g.stats.damage += Math.max(0, Math.min(amount, c.hp)); c.hp -= amount; };

export function launch(g: Game, gun: GunId, from: Vec3, dir: Vec3): void {
  const v = SHELLS[gun]!.speed; g.shells.push({ id: g.nextId++, gun, pos: { ...from }, vel: { x: dir.x * v, y: dir.y * v, z: dir.z * v }, age: 0 });
}

/** Hurts and throws everything close by. Bodies hit much harder than they can bear leave nothing behind. */
function blast(g: Game, gun: GunId, pos: Vec3, events: GameEvent[], rng: Rng): void {
  const spec = GUNS[gun], reach = SHELLS[gun]!.blast, burn = SHELLS[gun]!.burn, out: Extract<GameEvent, { type: 'blast' }> = { type: 'blast', gun, pos: { ...pos }, radius: reach, kills: 0 }; events.push(out);
  for (const c of [...g.creatures]) {
    const m = middle(c), d = Math.max(0, away(m, pos) - CREATURES[c.kind].radius * 0.7); if (d >= reach) continue;
    const k = 1 - d / reach, amount = spec.damage * (0.35 + 0.65 * k), flat = Math.hypot(m.x - pos.x, m.z - pos.z), dir = flat > 0.05 ? { x: (m.x - pos.x) / flat, y: 0.4, z: (m.z - pos.z) / flat } : { x: 0, y: 1, z: 0 };
    hurt(g, c, amount); if (burn) c.burn = burn; events.push({ type: 'hit', id: c.id, kind: c.kind, pos: m, dir, weak: false, gun });
    if (c.hp <= 0) { out.kills++; kill(g, c, dir, gun, false, false, events, rng, c.hp > -30); continue; }
    c.push.x += dir.x * spec.knockback * k; c.push.z += dir.z * spec.knockback * k;
    if (gun === 'plasma') continue;
    c.velY = 4 + 8 * k; if (c.pos.y < 0) c.falling = true; else c.pos.y = Math.max(c.pos.y, 0.01);
  }
  if (g.boss) { const at = bossEyes(g.boss); for (const i of openEyes(g.boss)) { const d = Math.max(0, away(at[i], pos) - EYES[i].r); if (d >= reach) continue; const l = away(at[i], pos) || 1; hurtBoss(g, i, spec.damage * (0.35 + 0.65 * (1 - d / reach)), pos, { x: (at[i].x - pos.x) / l, y: (at[i].y - pos.y) / l, z: (at[i].z - pos.z) / l }, gun, events, rng); } }
  const p = g.player, near = away(p.pos, pos); if (gun === 'rocket' && near < 4.5) { p.velY = Math.max(p.velY, 12.5 * (1 - near / 4.5)); p.pos.y = Math.max(p.pos.y, 0.01); }
}

export function stepShells(g: Game, dt: number, events: GameEvent[], rng: Rng): void {
  for (const s of [...g.shells]) {
    const spec = SHELLS[s.gun]!, v = Math.hypot(s.vel.x, s.vel.y, s.vel.z), dir = { x: s.vel.x / v, y: s.vel.y / v, z: s.vel.z / v }, len = v * dt; s.age += dt;
    let d = Math.min(len, hitCover(s.pos, dir)), hit = d < len;
    if (dir.y < 0) { const f = -(s.pos.y - 0.02) / dir.y; if (f < d && isSupported(s.pos.x + dir.x * f, s.pos.z + dir.z * f)) { d = Math.max(0, f); hit = true; } }
    const armed = s.gun !== 'blackhole' || Math.hypot(s.pos.x - g.player.pos.x, s.pos.z - g.player.pos.z) > HOLE.clear;
    const giant = g.boss && hitBoss(s.pos, dir, g.boss, GUNS[s.gun].girth); if (giant && giant.distance <= d) { d = giant.distance; hit = true; }
    if (armed) for (const c of g.creatures) { const h = hitCreature(s.pos, dir, c, GUNS[s.gun].girth); if (h && h.distance <= d) { d = h.distance; hit = true; } }
    s.pos.x += dir.x * d; s.pos.y += dir.y * d; s.pos.z += dir.z * d;
    if (!hit && s.age < spec.seconds * (g.boss ? 2.4 : 1) && s.pos.y > -40) continue;
    g.shells.splice(g.shells.indexOf(s), 1);
    if (s.gun !== 'blackhole') { blast(g, s.gun, s.pos, events, rng); continue; }
    const x = s.pos.x - g.player.pos.x, z = s.pos.z - g.player.pos.z, off = Math.hypot(x, z), k = off < HOLE.clear ? HOLE.clear / (Math.hypot(dir.x, dir.z) || 1) : 0; if (k) { s.pos.x = g.player.pos.x + dir.x * k; s.pos.z = g.player.pos.z + dir.z * k; }
    const pos = { x: s.pos.x, y: isSupported(s.pos.x, s.pos.z) ? Math.max(HOLE.height, s.pos.y) : s.pos.y, z: s.pos.z }, id = g.nextId++; g.holes.push({ id, pos, age: 0 }); events.push({ type: 'opened', id, pos: { ...pos } });
  }
}

/** Bodies spiral in and are crushed. When it closes, everything it held bursts out. */
export function stepHoles(g: Game, dt: number, events: GameEvent[], rng: Rng): void {
  for (const c of g.creatures) if (c.pull) c.pull = 0;
  for (const h of [...g.holes]) {
    h.age += dt;
    if (h.age >= HOLE.seconds) { g.holes.splice(g.holes.indexOf(h), 1); blast(g, 'blackhole', h.pos, events, rng); continue; }
    const open = Math.min(1, h.age / 0.35);
    if (g.boss) { const at = bossEyes(g.boss); for (const i of openEyes(g.boss)) { const d = away(at[i], h.pos) - EYES[i].r; if (d < HOLE.reach) hurtBoss(g, i, HOLE.tear * (1 - 0.6 * Math.max(0, d) / HOLE.reach) * open * dt, at[i], { x: 0, y: 0, z: 1 }, 'blackhole', events, rng, true); } }
    for (const c of [...g.creatures]) {
      const m = middle(c), x = h.pos.x - m.x, y = h.pos.y - m.y, z = h.pos.z - m.z, d = Math.hypot(x, y, z) || 1e-6, k = (1 - d / HOLE.reach) * open; if (k <= 0) continue;
      c.pull = Math.max(c.pull ?? 0, k); c.falling = false; c.velY = 0; c.push.x = c.push.z = 0;
      const v = Math.min(d, (3 + 17 * k * k) * open * dt), turn = 8 * k * Math.min(1, d / 2) * dt, flat = Math.hypot(x, z) || 1;
      c.pos.x += x / d * v - z / flat * turn; c.pos.y += y / d * v; c.pos.z += z / d * v + x / flat * turn;
      if (d < HOLE.core) { hurt(g, c, HOLE.crush * dt); if (c.hp <= 0) kill(g, c, { x: x / d, y: y / d, z: z / d }, 'blackhole', false, false, events, rng, false); }
    }
  }
}

/** Lightning: takes the body nearest to the aim, then leaps on from body to body. */
export function zap(g: Game, from: Vec3, dir: Vec3, events: GameEvent[], rng: Rng): void {
  const spec = GUNS.lightning, sees = (c: Creature) => { const m = middle(c), d = away(m, from), to = { x: (m.x - from.x) / d, y: (m.y - from.y) / d, z: (m.z - from.z) / d }, cos = to.x * dir.x + to.y * dir.y + to.z * dir.z; return d < spec.range && (cos > ARC.cone || d < 2.5 && cos > 0.8) && hitCover(from, to) > d ? d * (1.02 - cos) : Infinity; };
  let next: Creature | null = null, best = Infinity; for (const c of g.creatures) { const s = sees(c); if (s < best) { best = s; next = c; } }
  if (g.boss) {
    // An eye counts from its edge, not its middle: it is as big as a car.
    const at = bossEyes(g.boss); let eye = -1; for (const i of openEyes(g.boss)) { const m = at[i], l = away(m, from), to = { x: (m.x - from.x) / l, y: (m.y - from.y) / l, z: (m.z - from.z) / l }, cos = to.x * dir.x + to.y * dir.y + to.z * dir.z, d = l - EYES[i].r; if (d < BOSS.reach && cos > ARC.cone && hitCover(from, to) > d && d * (1.02 - cos) < best) { best = d * (1.02 - cos); eye = i; } }
    if (eye >= 0) { events.push({ type: 'arc', from: { ...from }, links: [at[eye]] }); hurtBoss(g, eye, spec.damage, at[eye], dir, 'lightning', events, rng); return; }
  }
  const links: Vec3[] = [], done = new Set<Creature>(), dead: [Creature, Vec3][] = []; let amount = spec.damage, at = from;
  while (next && links.length < ARC.jumps) {
    const c: Creature = next, m = middle(c), d = away(m, at) || 1, way = { x: (m.x - at.x) / d, y: 0, z: (m.z - at.z) / d }; links.push(m); done.add(c); hurt(g, c, amount); c.stun = 0.22; c.push.x += way.x * spec.knockback; c.push.z += way.z * spec.knockback;
    events.push({ type: 'hit', id: c.id, kind: c.kind, pos: m, dir: way, weak: false, gun: 'lightning' }); if (c.hp <= 0) dead.push([c, way]);
    amount *= ARC.fade; at = m; next = null; let near = ARC.jump; for (const o of g.creatures) { if (done.has(o)) continue; const r = away(middle(o), at); if (r < near) { near = r; next = o; } }
  }
  if (!links.length) { const floor = dir.y < 0 ? -from.y / dir.y : Infinity, d = Math.min(spec.range * 0.6, hitCover(from, dir), floor); links.push({ x: from.x + dir.x * d, y: from.y + dir.y * d, z: from.z + dir.z * d }); }
  events.push({ type: 'arc', from: { ...from }, links }); for (const [c, way] of dead) kill(g, c, way, 'lightning', false, false, events, rng);
}

export function stepBurning(g: Game, dt: number, events: GameEvent[], rng: Rng): void {
  for (const c of [...g.creatures]) { if (c.stun) c.stun = Math.max(0, c.stun - dt); if (!c.burn) continue; c.burn = Math.max(0, c.burn - dt); hurt(g, c, BURN_DAMAGE * dt); if (c.hp <= 0) kill(g, c, { x: 0, y: 1, z: 0 }, 'plasma', false, false, events, rng); }
}
