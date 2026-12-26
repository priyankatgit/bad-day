import { COVER } from '../data/arena';
import { CREATURES, type CreatureKind } from '../data/creatures';
import type { Vec3 } from './types';

/** pos is at the feet, facing is a yaw. */
export interface Target { pos: Vec3; facing: number; kind: CreatureKind }

/** Distance along the ray to an ellipsoid, or null. dir must be unit length. */
export function rayEllipsoid(o: Vec3, d: Vec3, c: Vec3, rx: number, ry: number): number | null {
  const ox = (o.x - c.x) / rx, oy = (o.y - c.y) / ry, oz = (o.z - c.z) / rx;
  const dx = d.x / rx, dy = d.y / ry, dz = d.z / rx;
  const a = dx * dx + dy * dy + dz * dz, b = ox * dx + oy * dy + oz * dz, k = ox * ox + oy * oy + oz * oz - 1;
  const disc = b * b - a * k;
  if (disc < 0) return null;
  const root = Math.sqrt(disc), near = (-b - root) / a, far = (-b + root) / a;
  return far < 0 ? null : Math.max(0, near);
}

export function weakSpot(t: Target): Vec3 {
  const s = CREATURES[t.kind], reach = s.radius * 0.8;
  return { x: t.pos.x - Math.sin(t.facing) * reach, y: t.pos.y + s.weakHeight, z: t.pos.z - Math.cos(t.facing) * reach };
}

/** girth makes the shot thicker. */
export function hitCreature(origin: Vec3, dir: Vec3, t: Target, girth = 0): { distance: number; weak: boolean } | null {
  const s = CREATURES[t.kind];
  const body = rayEllipsoid(origin, dir, { x: t.pos.x, y: t.pos.y + s.height / 2, z: t.pos.z }, s.radius + girth, s.height / 2 + girth);
  const weak = rayEllipsoid(origin, dir, weakSpot(t), s.weakRadius, s.weakRadius);
  if (weak !== null && (body === null || weak <= body)) return { distance: weak, weak: true };
  return body === null ? null : { distance: body, weak: false };
}

/** Distance to the nearest cover, or Infinity. */
export function hitCover(o: Vec3, d: Vec3): number {
  let best = Infinity;
  const a = d.x * d.x + d.z * d.z;
  if (a < 1e-9) return best;
  for (const c of COVER) {
    const ox = o.x - c.x, oz = o.z - c.z, b = ox * d.x + oz * d.z, disc = b * b - a * (ox * ox + oz * oz - c.r * c.r);
    if (disc < 0) continue;
    const t = (-b - Math.sqrt(disc)) / a, y = o.y + d.y * t;
    if (t > 0 && t < best && y >= 0 && y <= c.h) best = t;
  }
  return best;
}
