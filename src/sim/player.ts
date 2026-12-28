import { COVER, ROOF } from '../data/arena';
import type { Input, Player } from './types';

export const EYE = 1.7;
const WALK = 6, SPRINT = 9, JUMP = 6, GRAVITY = 18, MAX_HP = 100, HEAL_DELAY = 5, HEAL_RATE = 10, RADIUS = 0.4;
/** The player's part of the roof has round corners, so there is no corner to be caught in. */
const EDGE = ROOF - 0.5, ROUND = 4;

export const createPlayer = (): Player => ({ pos: { x: 0, y: 0, z: 0 }, velY: 0, hp: MAX_HP, sinceHit: HEAL_DELAY });

type Flat = { x: number; z: number };
/** Pushes a circle out of all cover, and tells which way that was. */
export function avoidCover(pos: Flat, radius: number): Flat | null {
  let way: Flat | null = null;
  for (const c of COVER) {
    const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), min = c.r + radius;
    if (d >= min) continue;
    const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
    pos.x = c.x + nx * min; pos.z = c.z + nz * min; way = { x: nx, z: nz };
  }
  return way;
}
/** Keeps the player on the roof. Tells which way the wall pushed. */
function avoidEdge(pos: Flat): Flat | null {
  const k = EDGE - ROUND, x = Math.abs(pos.x), z = Math.abs(pos.z), sx = Math.sign(pos.x), sz = Math.sign(pos.z);
  if (x > k && z > k) {
    const d = Math.hypot(x - k, z - k), nx = (x - k) / d, nz = (z - k) / d; if (d <= ROUND) return null;
    pos.x = sx * (k + nx * ROUND); pos.z = sz * (k + nz * ROUND); return { x: -sx * nx, z: -sz * nz };
  }
  if (x > EDGE) { pos.x = sx * EDGE; return { x: -sx, z: 0 }; }
  if (z > EDGE) { pos.z = sz * EDGE; return { x: 0, z: -sz }; }
  return null;
}
const keepOut = (pos: Flat): Flat | null => { const cover = avoidCover(pos, RADIUS); return avoidEdge(pos) ?? cover; };

export function stepPlayer(p: Player, input: Input, dt: number): void {
  const len = Math.hypot(input.moveX, input.moveZ);
  if (len > 0) {
    const v = ((input.sprint ? SPRINT : WALK) * dt) / Math.max(1, len);
    const s = Math.sin(input.yaw), c = Math.cos(input.yaw);
    const dx = (input.moveX * c - input.moveZ * s) * v, dz = (-input.moveX * s - input.moveZ * c) * v; p.pos.x += dx; p.pos.z += dz;
    // Against a wall, a slanted push glides along it at up to full pace instead of sticking.
    const wall = keepOut(p.pos);
    if (wall) { const into = dx * wall.x + dz * wall.z, sx = dx - wall.x * into, sz = dz - wall.z * into, side = Math.hypot(sx, sz); if (side > 1e-9) { const more = Math.min(Math.hypot(dx, dz), side * 2) / side - 1; p.pos.x += sx * more; p.pos.z += sz * more; } }
  }
  keepOut(p.pos);

  if (input.jump && p.pos.y === 0) p.velY = JUMP;
  p.pos.y += p.velY * dt;
  p.velY -= GRAVITY * dt;
  if (p.pos.y <= 0) { p.pos.y = 0; p.velY = 0; }

  p.sinceHit += dt;
  if (p.sinceHit >= HEAL_DELAY && p.hp < MAX_HP) p.hp = Math.min(MAX_HP, p.hp + HEAL_RATE * dt);
}

/** How much of a hit counts: nothing in god mode, and otherwise about a third, so everyone lasts. */
export const shareOf = (god: boolean): number => (god ? 0 : 0.32);
export function damagePlayer(p: Player, amount: number, share = 1): void {
  p.hp = Math.max(0, p.hp - amount * share);
  p.sinceHit = 0;
}
