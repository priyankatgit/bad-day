import { COVER } from '../data/arena';
import type { Vec3 } from '../sim/types';

/** The hero is picked up: out of the player's eyes, across the roof, into the open door and down between the towers, in one move. */
export const PICKUP = { seconds: 9.8, rise: 0.5, run: 3.1, leap: 5.5, seat: 6.4, go: 6.9 };
export interface Shot { cam: { pos: Vec3; yaw: number; pitch: number; roll: number; fov: number }; heli: { pos: Vec3; yaw: number; nose: number; roll: number }; /** Searchlight, 0 to 1. */ light: number; /** The hero is in the seat. */ inside: boolean; /** How fast the feet go, 0 to 1. */ run: number }

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (x: number) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, mix = (a: number, b: number, k: number) => a + (b - a) * k, near = (a: number, b: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** A smooth line through [time, ...values]. It starts at rest and leaves with the speed `out`. */
function line(keys: number[][], out: number[] = []): (t: number) => number[] {
  const n = keys[0].length - 1, slope = keys.map((k, i) => Array.from({ length: n }, (_, j) => (i === 0 ? 0 : i === keys.length - 1 ? out[j] ?? 0 : (keys[i + 1][j + 1] - keys[i - 1][j + 1]) / (keys[i + 1][0] - keys[i - 1][0]))));
  return t => { t = clamp(t, keys[0][0], keys[keys.length - 1][0]); let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], d = b[0] - a[0], k = (t - a[0]) / d, k2 = k * k, k3 = k2 * k; return Array.from({ length: n }, (_, j) => a[j + 1] * (2 * k3 - 3 * k2 + 1) + slope[i][j] * d * (k3 - 2 * k2 + k) + b[j + 1] * (3 * k2 - 2 * k3) + slope[i + 1][j] * d * (k3 - k2)); };
}
const EYE = 1.7, DOOR = { x: 13, y: 2.3, z: -22.6 };

export function createPickup(from: { x: number; z: number; yaw: number; pitch: number }): (t: number) => Shot {
  // It climbs in front of the moon, as seen from where the hero stands.
  const far = from.z + 31, mx = clamp(from.x + 0.42 * far, 13.5, 28), my = EYE + 0.43 * Math.hypot(mx - from.x, far) * 0.92, face = Math.atan2(-(from.x - mx), -far), side = near(face, -Math.PI / 2);
  const place = line([[0.5, mx - 2, -26, -33], [1.8, mx - 0.5, my * 0.45, -32], [3.1, mx, my, -31], [4.2, mix(mx, DOOR.x, 0.6), mix(my, DOOR.y, 0.55), -28], [5.2, DOOR.x, DOOR.y, DOOR.z], [6.7, DOOR.x, DOOR.y, DOOR.z], [7.4, 14.6, 1.6, -26], [8.1, 15.6, -4.5, -35], [8.9, 14.8, -11, -52], [PICKUP.seconds, 13.5, -12, -79]], [-1, 1.5, -33]);
  const pose = line([[0.5, face, 0.1, 0], [3.1, face, 0.16, 0], [4.1, mix(face, side, 0.5), 0.1, -0.3], [5.2, side, 0.02, 0], [6.7, side, 0, 0], [7.5, mix(side, near(side, 0), 0.42), -0.3, 0.42], [8.3, mix(side, near(side, 0), 0.94), -0.62, 0.3], [9, near(side, 0), -0.3, -0.05], [PICKUP.seconds, near(side, 0), 0, 0]]);
  const run = line([[0, from.x, from.z], [PICKUP.run, from.x, from.z], [PICKUP.run + 1, mix(from.x, 8, 0.42), mix(from.z, -14, 0.5)], [PICKUP.leap, 12.2, -19.2]], [0.6, -4]);
  /** Where the feet are: the straight run, pushed round anything that stands in the way. */
  const feet = (t: number) => { let [x, z] = run(t); for (let n = 0; n < 2; n++) for (const c of COVER) { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 1e-6, r = c.r + 0.75; if (d < r) { const old = Math.hypot(from.x - c.x, from.z - c.z), k = Math.max(d, Math.min(r, old)) / d; x = c.x + dx * k; z = c.z + dz * k; } } return { x: clamp(x, -19.3, 19.3), z: clamp(z, -19.3, 19.3) }; };
  return t => {
    const [hx, hy, hz] = place(t), [hyaw, nose, roll] = pose(t), hover = 1 - ease((t - 6.6) / 0.8), pos = { x: hx + Math.sin(t * 1.3) * 0.12 * hover * clamp(t - 3), y: hy + Math.sin(t * 2.1) * 0.1 * hover, z: hz }, heli = { pos, yaw: hyaw, nose, roll: roll + Math.sin(t * 1.7) * 0.025 * hover };
    const k = clamp((t - PICKUP.leap) / (PICKUP.seat - PICKUP.leap)), jump = ease(k), at = feet(Math.min(t, PICKUP.leap)), going = clamp((t - PICKUP.run) / 0.7) * (1 - k), bob = Math.abs(Math.sin((t - PICKUP.run) * 8.6)) * 0.1 * going;
    // The leap leaves the roof at running speed.
    const push = k > 0 && k < 1 ? k * (1 - k) ** 2 * (PICKUP.seat - PICKUP.leap) : 0, cam = { x: mix(at.x, pos.x, jump) + 0.6 * push, y: mix(EYE + bob, pos.y, jump) + Math.sin(Math.PI * k) * 0.42, z: mix(at.z, pos.z, jump) - 4 * push };
    // Eyes on the machine, then through the door, then ahead.
    const dx = pos.x - cam.x, dy = pos.y - 0.5 - cam.y, dz = pos.z - cam.z, flat = Math.hypot(dx, dz), seeYaw = near(from.yaw, Math.atan2(-dx, -dz)), look = ease(t / 1.9), late = ease((t - PICKUP.leap + 0.35) / 1.25);
    const outYaw = t < 1.9 ? mix(from.yaw, seeYaw, look) : seeYaw, door = near(outYaw, -Math.PI * 0.12), lookYaw = flat < 6 ? mix(outYaw, door, ease((6 - flat) / 3.4)) : outYaw, yaw = mix(lookYaw, near(lookYaw, hyaw), late);
    const outPitch = Math.atan2(dy, Math.max(flat, 2.5)), pitch = mix(mix(from.pitch, outPitch, look), nose * 0.9 - 0.04 * (1 - ease((t - 8.6) / 1.1)), late);
    return { cam: { pos: cam, yaw, pitch, roll: mix(Math.sin((t - PICKUP.run) * 8.6) * 0.012 * going, roll * 0.8, late), fov: mix(mix(80, 36, ease((t - 0.5) / 2.1)), 80, ease((t - 3) / 2.3)) }, heli, light: clamp((t - 0.5) / 0.6) * (1 - ease((t - 4.6) / 1)), inside: t >= PICKUP.seat, run: going };
  };
}
