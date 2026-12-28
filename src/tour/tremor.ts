/**
 * What shakes, and what does not. The ship shudders in the air and at the edge of the speed of light. The world outside weighs a million million million tons: it stands still.
 * All of it swings slowly enough that even thirty pictures a second show it as a movement and not as a flicker.
 */
export interface Tremor { x: number; y: number; z: number; pitch: number; yaw: number; roll: number }
/** Swings one after the other that never line up. From -1 to 1. */
const swing = (t: number, a: number, b: number, c: number) => (Math.sin(t * a) + Math.sin(t * b + 1.3) * 0.7 + Math.sin(t * c + 4.1) * 0.5) / 2.2;
/** The body of the ship, in metres and radians. k: how hard, 0 to 1. near: you sit in it, so a little is enough. */
export function shudder(t: number, k: number, near = false, o: Tremor = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 }): Tremor {
  const m = Math.min(1.3, k) * (near ? 0.007 : 0.075), r = Math.min(1.3, k) * (near ? 0.0022 : 0.0085); o.x = swing(t, 21.7, 29.3, 13.1) * m; o.y = swing(t, 25.1, 31.9, 11.3) * m; o.z = swing(t, 17.3, 23.9, 9.7) * m * 0.5; o.pitch = swing(t, 19.9, 27.7, 12.7) * r; o.yaw = swing(t, 16.7, 24.7, 10.3) * r * 0.7; o.roll = swing(t, 18.1, 26.3, 8.9) * r * 1.6; return o;
}
/** The lens, held by someone who feels the force of it: a slow, small sway. */
export function sway(t: number, k: number, o: Tremor = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 }): Tremor { const r = Math.min(1.5, k) * 0.0026; o.x = o.y = o.z = 0; o.pitch = swing(t, 5.3, 7.9, 3.1) * r; o.yaw = swing(t, 4.3, 7.1, 2.3) * r; o.roll = swing(t, 3.7, 6.1, 1.9) * r; return o; }
/** The ground under the lens, when a rocket lifts off beside it. */
export function rumble(t: number, k: number, o: Tremor = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 }): Tremor { const r = Math.min(1.5, k) * 0.0052; o.x = o.y = o.z = 0; o.pitch = swing(t, 22.3, 30.1, 14.3) * r; o.yaw = swing(t, 19.7, 28.7, 12.1) * r; o.roll = swing(t, 17.9, 25.3, 9.1) * r * 0.8; return o; }

/** The time between two pictures, cut into equal steps none of which is longer than h. No rest is left over: a rest would make things jerk, as screens never show their pictures at quite the same distance. */
export const steps = (dt: number, h: number, most = 260): number => Math.min(most, Math.max(1, Math.ceil(dt / h - 0.01)));
