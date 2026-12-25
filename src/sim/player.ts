import { COVER, ROOF } from '../data/arena';
import type { Input, Player } from './types';

export const EYE = 1.7;
const WALK = 6, SPRINT = 9, JUMP = 6, GRAVITY = 18, MAX_HP = 100, HEAL_DELAY = 5, HEAL_RATE = 10, RADIUS = 0.4;

export const createPlayer = (): Player => ({ pos: { x: 0, y: 0, z: 0 }, velY: 0, hp: MAX_HP, sinceHit: HEAL_DELAY });

/** Pushes a circle out of all cover. */
export function avoidCover(pos: { x: number; z: number }, radius: number): void {
  for (const c of COVER) {
    const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), min = c.r + radius;
    if (d >= min) continue;
    const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
    pos.x = c.x + nx * min; pos.z = c.z + nz * min;
  }
}

export function stepPlayer(p: Player, input: Input, dt: number): void {
  const len = Math.hypot(input.moveX, input.moveZ);
  if (len > 0) {
    const v = ((input.sprint ? SPRINT : WALK) * dt) / Math.max(1, len);
    const s = Math.sin(input.yaw), c = Math.cos(input.yaw);
    p.pos.x += (input.moveX * c - input.moveZ * s) * v;
    p.pos.z += (-input.moveX * s - input.moveZ * c) * v;
  }
  avoidCover(p.pos, RADIUS);
  const edge = ROOF - 0.5;
  p.pos.x = Math.max(-edge, Math.min(edge, p.pos.x));
  p.pos.z = Math.max(-edge, Math.min(edge, p.pos.z));

  if (input.jump && p.pos.y === 0) p.velY = JUMP;
  p.pos.y += p.velY * dt;
  p.velY -= GRAVITY * dt;
  if (p.pos.y <= 0) { p.pos.y = 0; p.velY = 0; }

  p.sinceHit += dt;
  if (p.sinceHit >= HEAL_DELAY && p.hp < MAX_HP) p.hp = Math.min(MAX_HP, p.hp + HEAL_RATE * dt);
}

export function damagePlayer(p: Player, amount: number): void {
  p.hp = Math.max(0, p.hp - amount);
  p.sinceHit = 0;
}
