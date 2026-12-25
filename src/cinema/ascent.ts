import { Euler, Quaternion } from 'three';
import type { Vec3 } from '../sim/types';
import { line } from './line';

/** From the helicopter into the stolen ship, and up out of the air. All of it through the hero's eyes. */
export const ASCENT = { seconds: 18.2, king: 1.3, visitor: 3.3, leap: 5.7, seat: 6.6, climb: 7.6, swap: 10.4 };
/** Where the great ship hangs over the city. */
export const KING: Vec3 = { x: 30, y: 250, z: -330 };
export interface AscentFrom { pos: Vec3; vel: Vec3; yaw: number; pitch: number; roll: number; /** Free way ahead before a wall. */ room: number; /** Something hangs overhead. */ over: boolean }
export interface Pose { pos: Vec3; yaw: number; pitch: number; roll: number }
export interface AscentShot { cam: { pos: Vec3; turn: Quaternion; fov: number }; heli: Pose; craft: Pose; inside: boolean; /** The city is below and gone. */ space: boolean; /** Cloud round the canopy, and the hole that opens in it, 0 to 1. */ cloud: number; open: number; /** How much air is left, 1 to 0. */ air: number; /** How awake the strange cockpit is. */ wake: number; /** Engine power, 0 to 1. */ push: number }

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (x: number) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, mix = (a: number, b: number, k: number) => a + (b - a) * k, near = (a: number, b: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));
const turn = (yaw: number, pitch: number, roll: number) => new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'));

export function createAscent(from: AscentFrom): (t: number) => AscentShot {
  const { pos: p0, vel: v0 } = from, flat = Math.hypot(v0.x, v0.z), brake = Math.max(1.5, flat / Math.max(2, Math.min(24, from.room - 7))), side = from.over ? (p0.x >= 0 ? 13 - p0.x : -13 - p0.x) : 0, top = Math.max(p0.y + 60, 205);
  const toKing = near(from.yaw, Math.atan2(-(KING.x - p0.x), -(KING.z - p0.z)));
  const height = line([[0, p0.y], [from.over ? 1.6 : 0.5, p0.y], [2.6, mix(p0.y, top, 0.42)], [4.2, mix(p0.y, top, 0.93)], [5.2, top], [ASCENT.seat, top - 1.5]], [-9]);
  // The hero's machine: slides to a stop, climbs, coughs, and falls away.
  const heli = (t: number): Pose => {
    const slide = (1 - Math.exp(-brake * t)) / brake, down = Math.max(0, t - ASCENT.seat), cough = ease((t - 3.9) / 0.8), shake = Math.sin(t * 23) * 0.012 * cough + Math.sin(t * 3.1) * 0.03 * cough;
    return { pos: { x: p0.x + v0.x * slide + side * ease(t / 1.6), y: height(Math.min(t, ASCENT.seat))[0] - 9 * down - 7 * down * down, z: p0.z + v0.z * slide }, yaw: mix(from.yaw, toKing, ease((t - 0.6) / 2.6)) + down * down * 0.35, pitch: 0.1 * ease((t - 0.8) / 1.2) * (1 - cough) - 0.13 * down, roll: from.roll * Math.exp(-2.4 * t) + shake - 0.22 * down };
  };
  // The strange ship drifts up from below on the right, as if asleep.
  const offset = line([[ASCENT.visitor - 1.6, 52, -46, -34], [ASCENT.visitor, 24, -15, -21], [4.7, 7.4, -2.4, -4.6], [ASCENT.leap, 4.7, -1.1, -1.4], [ASCENT.seat, 4.4, -1, -1.2]], [0, 0, 0]);
  const seatAt = (() => { const h = heli(ASCENT.seat), [r, u, a] = offset(ASCENT.seat), c = Math.cos(toKing), n = Math.sin(toKing); return { x: h.pos.x + c * r + n * a, y: h.pos.y + u, z: h.pos.z - n * r + c * a }; })();
  const north = near(toKing, 0), up = line([[ASCENT.seat, 0, 0], [ASCENT.climb, -2.5, 4], [8.5, 24, 34], [9.4, 104, 62], [ASCENT.swap, 238, 84]], [150, 18]);
  const rise = line([[ASCENT.swap, 0, -760, 190], [12.4, 0, -470, 118], [14.8, 0, -120, 66], [16.4, 0, -12, 42], [ASCENT.seconds, 0, 0, 0]], [0, 0, -26]);
  const nose = line([[ASCENT.seat, 0.04], [ASCENT.climb, 0.08], [8.7, 0.95], [9.6, 1.22], [ASCENT.swap, 1.24], [12.4, 1.1], [14.6, 0.34], [16.3, 0.02], [ASCENT.seconds, 0]]), bank = line([[ASCENT.seat, 0], [ASCENT.climb, 0.08], [8.8, -0.2], [ASCENT.swap, -0.05], [11.4, 0.1], [13.4, 0.85], [15.4, 0.3], [16.8, 0], [ASCENT.seconds, 0]]);
  const craft = (t: number): Pose => {
    const drowsy = 1 - ease((t - ASCENT.seat) / 1.1), roll = Math.sin(t * 1.4) * 0.16 * drowsy;
    if (t < ASCENT.seat) { const h = heli(t), [r, u, a] = offset(t), c = Math.cos(toKing), n = Math.sin(toKing); return { pos: { x: h.pos.x + c * r + n * a, y: h.pos.y + u, z: h.pos.z - n * r + c * a }, yaw: toKing + 0.25 * (1 - ease((t - 3) / 2.6)), pitch: Math.sin(t * 1.1) * 0.05 * drowsy + 0.04 * ease((t - 5) / 1.6), roll }; }
    const pitch = nose(t)[0] + Math.sin(t * 1.1) * 0.05 * drowsy, yaw = mix(toKing, north, ease((t - ASCENT.climb + 0.4) / 2.6));
    if (t < ASCENT.swap) { const [high, ahead] = up(t); return { pos: { x: seatAt.x - Math.sin(yaw) * ahead * ease((t - ASCENT.seat) / 1.6), y: seatAt.y + high, z: seatAt.z - Math.cos(yaw) * ahead * ease((t - ASCENT.seat) / 1.6) }, yaw, pitch, roll: roll + bank(t)[0] }; }
    const [x, y, z] = rise(t); return { pos: { x, y, z }, yaw: 0, pitch, roll: bank(t)[0] };
  };
  return t => {
    t = clamp(t, 0, ASCENT.seconds); const h = heli(t), c = craft(t), k = clamp((t - ASCENT.leap) / (ASCENT.seat - ASCENT.leap)), jump = ease(k), inside = t >= ASCENT.seat, space = t >= ASCENT.swap;
    // Eyes: on the last fight, up to the great ship, then right to the visitor.
    const up2 = ease((t - ASCENT.king) / 1.5), seen = ease((t - ASCENT.visitor) / 1.2), high = Math.atan2(KING.y - h.pos.y + 45 * ease((t - 1.6) / 2.4), Math.hypot(KING.x - h.pos.x, KING.z - h.pos.z)), dx = c.pos.x - h.pos.x, dy = c.pos.y - h.pos.y, dz = c.pos.z - h.pos.z;
    const visitorYaw = near(toKing, Math.atan2(-dx, -dz)), yaw = mix(mix(from.yaw, toKing, up2), visitorYaw, seen), pitch = mix(mix(from.pitch, high, up2), Math.atan2(dy + 0.2, Math.max(2, Math.hypot(dx, dz))), seen);
    const out = turn(yaw, pitch, from.roll * Math.exp(-2.4 * t) * 0.62 + h.roll * 0.4 * ease(t / 2) - from.roll * Math.exp(-2.4 * t) * 0.4 * ease(t / 2));
    // In the seat: hands first, then ahead. In orbit one long look down at home.
    const hands = ease((t - ASCENT.leap - 0.3) / 0.9) * (1 - ease((t - ASCENT.seat - 0.5) / 0.9)), home = ease((t - 11.7) / 1.7) * (1 - ease((t - 14.3) / 1.8));
    const inn = turn(c.yaw, c.pitch, c.roll).multiply(turn(0.62 * home, -0.42 * hands - 0.5 * home, 0)), look = inside && t > ASCENT.seat + 0.3 ? 1 : ease((t - ASCENT.leap + 0.25) / 1.4);
    const cam = { x: mix(h.pos.x, c.pos.x, jump), y: mix(h.pos.y, c.pos.y, jump) + Math.sin(Math.PI * k) * 0.55, z: mix(h.pos.z, c.pos.z, jump) };
    const push = inside ? (space ? 0.25 + 0.75 * (1 - ease((t - 11.4) / 3)) : ease((t - ASCENT.climb + 0.2) / 1)) : 0;
    return { cam: { pos: inside ? { ...c.pos } : cam, turn: out.slerp(inn, look), fov: 80 - 14 * up2 * (1 - seen) + (space ? 12 * (1 - ease((t - 11) / 3)) : 12 * ease((t - ASCENT.climb) / 1.8)) }, heli: h, craft: c, inside, space, cloud: space ? 1 - ease((t - ASCENT.swap - 0.15) / 1.7) : ease((t - 8.5) / 1.7), open: space ? ease((t - ASCENT.swap - 0.05) / 1.5) : 0, air: space ? 1 - ease((t - ASCENT.swap - 0.6) / 3.6) : 1, wake: ease((t - ASCENT.seat - 0.05) / 1.3), push };
  };
}
