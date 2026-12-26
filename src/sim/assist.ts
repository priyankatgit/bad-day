import type { Vec3 } from './types';

/** Thumbs are not a mouse. How far from the aim a target may be, how fast the view leans toward it, and how sticky it is. */
const CONE = 6.5 * Math.PI / 180, PULL = 5, TOP = 0.7, STICKY = 0.45;

/** The helping hand for touch screens: a nudge toward the nearest target while shooting, and a slower view over it. It never shoots. */
export function assist(yaw: number, pitch: number, eye: Vec3, targets: Iterable<Vec3>, firing: boolean, dt: number): { yaw: number; pitch: number; slow: number } {
  let best = CONE, by = 0, bp = 0;
  for (const t of targets) { const x = t.x - eye.x, y = t.y - eye.y, z = t.z - eye.z, a = Math.atan2(-x, -z) - yaw, dy = Math.atan2(Math.sin(a), Math.cos(a)), dp = Math.atan2(y, Math.hypot(x, z)) - pitch, off = Math.hypot(dy * Math.cos(pitch), dp); if (off < best) { best = off; by = dy; bp = dp; } }
  if (best >= CONE) return { yaw: 0, pitch: 0, slow: 1 };
  const slow = STICKY + (1 - STICKY) * (best / CONE) ** 2; if (!firing || best < 1e-5) return { yaw: 0, pitch: 0, slow };
  const k = Math.min(1 - Math.exp(-dt * PULL), TOP * dt / best); return { yaw: by * k, pitch: bp * k, slow };
}
