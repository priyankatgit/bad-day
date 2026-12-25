import type { Vec3 } from './types';

export const add = (a: Vec3, b: Vec3, k: number): Vec3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k }), sub = (a: Vec3, b: Vec3): Vec3 => add(a, b, -1), len = (a: Vec3) => Math.hypot(a.x, a.y, a.z), dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
export const unit = (a: Vec3): Vec3 => { const d = len(a) || 1; return { x: a.x / d, y: a.y / d, z: a.z / d }; };
/** Moves v part of the way to `want`. */
export const toward = (v: Vec3, want: Vec3, k: number): void => { v.x += (want.x - v.x) * k; v.y += (want.y - v.y) * k; v.z += (want.z - v.z) * k; };
/** Distance along a ray to a ball, or Infinity. */
export function hitSphere(o: Vec3, d: Vec3, c: Vec3, r: number): number { const m = sub(o, c), b = dot(m, d), k = dot(m, m) - r * r, disc = b * b - k; if (disc < 0 || (k > 0 && b > 0)) return Infinity; return Math.max(0, -b - Math.sqrt(disc)); }
