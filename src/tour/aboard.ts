import { angleAtWidth, skinAt, wide } from './hull';
import type { Way } from './walk';

/**
 * The ship as a thing to walk on: a staircase that folds out of the door, the cabin behind it, the back of the ship, and everything you would bump into. Pure numbers.
 * Metres, seen from the ship: x to the right, where the door is, z to the tail, y up from the ground it stands on.
 */
export const FLOOR = 2.13;
/** The steps: how many, how high and how deep each one is, where the first begins, and the middle line they lie on. */
export const STAIR = { n: 10, rise: FLOOR / 11, run: 0.27, x: 2.62, z: 0.6, half: 0.46 } as const;
/** The foot of the steps, one good stride away. */
export const FOOT = { x: 5.95, z: STAIR.z } as const;
const TOP = STAIR.x - STAIR.run / 2, END = STAIR.x + (STAIR.n + 0.5) * STAIR.run, /** So much room your body takes. */ BODY = 0.3;
/** The line your weight follows on the steps: from the floor of the cabin to the ground. */
export const slopeAt = (x: number): number => (x <= TOP ? FLOOR : x >= END ? 0 : FLOOR * (1 - (x - TOP) / (END - TOP)));
/** One step, 1 is the highest. x: its middle. */
export const tread = (k: number): { x: number; y: number } => ({ x: STAIR.x + (k - 0.5) * STAIR.run, y: FLOOR - k * STAIR.rise });
/** The step nearest to this place, or null when that is the floor of the cabin or the ground. */
export const treadNear = (x: number): number | null => { const k = Math.round((x - STAIR.x) / STAIR.run + 0.5); return k < 1 || k > STAIR.n ? null : k; };

/** Where the middle of your body can be inside: the doorway, the aisle, and the place between the two seats in front. */
type Room = readonly [x0: number, x1: number, z0: number, z1: number];
export const ROOMS: readonly Room[] = [[-0.3, 2.75, 0.34, 0.86], [-0.34, 0.34, -3.62, 2.12], [-0.14, 0.14, -4.42, -3.5]];
const inRoom = (x: number, z: number, more = 0) => ROOMS.some(([a, b, c, d]) => x >= a - more && x <= b + more && z >= c - more && z <= d + more);
/** The cockpit lies a little higher than the cabin. */
export const SILL = -4.06, COCKPIT = 2.27;
/** How far you have to duck: under the edge of the door, below the low roof, through the round door in front. */
export const duck = (x: number, z: number): number => { const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r); const soft = (t: number) => t * t * (3 - 2 * t); return Math.max(0.13 * soft(Math.min(1, near(x - 1.2, 2.0) * 1.6)), 0.24 * soft(near(z - SILL, 0.9))); };

/** The back of the ship, or null beside it. */
export function backAt(x: number, z: number): number | null { if (z < -6.8 || z > 7.3) return null; const w = wide(z); if (Math.abs(x) > w * 0.86) return null; return skinAt(z, angleAtWidth(z, Math.max(0.02, Math.abs(x))), 1).y; }

/** Round things that stand on the ground or hang so low that you would bump into them: the four feet and the four engines that turn. */
const POSTS: readonly { x: number; z: number; r: number }[] = [...[[2.47, -3.2], [2.94, 3.9]].map(([x, z]) => ({ x, z, r: 0.42 })), ...[[3.35, -2.7], [4.35, 5.0]].map(([x, z]) => ({ x, z, r: 0.5 }))].flatMap(p => [p, { ...p, x: -p.x }]);
/** Half as wide as this is the belly where it is too low to stand under. */
const belly = (z: number): number => (z < -6.7 || z > 7.6 ? 0 : Math.max(0, wide(z) - 0.42));

/** ground: the land itself. base: how high the ship stands. All heights here are those of the world, not of the ship. */
export function createAboard(ground: (x: number, z: number) => number, base: () => number) {
  const onStair = (x: number, z: number, more = 0) => x > TOP - 0.02 && x < END + more && Math.abs(z - STAIR.z) < STAIR.half + more;
  const api = {
    /** Inside the ship, seen from where you stand. */
    inside: (x: number, z: number, y: number): boolean => { const h = y - base(); return h > 1.5 && h < 4 && x < TOP + 0.12 && inRoom(x, z, 0.12); },
    /** On the steps. */
    climbing: (x: number, z: number, y: number): boolean => onStair(x, z) && y - base() > slopeAt(x) - 0.5 && y - base() < slopeAt(x) + 0.6,
    /** What carries you here, if your boots are at this height now. */
    floor(x: number, z: number, y = -1e9): number {
      const g = ground(x, z), h = y - base(); if (h > 1.5 && h < 4 && x < TOP && inRoom(x, z, 0.3)) return base() + (z < SILL ? COCKPIT : FLOOR);
      if (onStair(x, z) && h > slopeAt(x) - 0.55) return Math.max(g, base() + slopeAt(x)); if (h > 3.4) { const b = backAt(x, z); if (b !== null && h > b - 0.7) return base() + b; } return g;
    },
    /** What a boot stands on: the flat steps themselves. */
    sole(x: number, z: number, y = -1e9): number { const h = y - base(); if (onStair(x, z, 0.02) && h > slopeAt(x) - 0.75 && x > STAIR.x - 0.03) { const k = treadNear(x); if (k !== null) return Math.max(ground(x, z), base() + tread(k).y); return k === null && x < STAIR.x ? base() + FLOOR : ground(x, z); } return api.floor(x, z, y); },
    /** Where the boot goes, if it wants to land here: on the middle of a step, never on its edge. */
    footing(x: number, z: number, y: number): { x: number; z: number } { const h = y - base(); if (onStair(x, z, 0.1) && h > slopeAt(x) - 0.75) { const k = treadNear(x); if (k !== null) return { x: tread(k).x, z: Math.max(STAIR.z - 0.32, Math.min(STAIR.z + 0.32, z)) }; } return { x, z }; },
    /** You want to go from o to n. This is where you end up: beside the hull, between the hand rails, along the wall. */
    hold(ox: number, oz: number, nx: number, nz: number, y: number): [number, number] {
      const h = y - base();
      if (h > 1.5 && h < 4 && ox <= TOP + 0.13 && inRoom(ox, oz, 0.13)) { if (nx > TOP) return [nx, Math.max(STAIR.z - 0.26, Math.min(STAIR.z + 0.26, nz))]; if (inRoom(nx, nz)) return [nx, nz]; /* Along the wall, and softly round the corners. */ let best: [number, number] = [ox, oz], d = 1e9; for (const [a, b, c, e] of ROOMS) { const x = Math.max(a, Math.min(b, nx)), z = Math.max(c, Math.min(e, nz)), q = Math.hypot(x - nx, z - nz); if (q < d && Math.hypot(x - ox, z - oz) < Math.hypot(nx - ox, nz - oz) + 0.14) { d = q; best = [x, z]; } } return best; }
      if (api.climbing(ox, oz, y)) { const free = slopeAt(Math.min(ox, nx)) < 0.42; if (!free) return [nx, Math.max(STAIR.z - 0.26, Math.min(STAIR.z + 0.26, nz + (STAIR.z - nz) * 0.03))]; }
      if (h > 3.4 && backAt(nx, nz) !== null) return [nx, nz];
      if (h < 4.2) {
        // Beside the steps, where they are too high to step onto.
        const x1 = END - 0.42 / STAIR.rise * STAIR.run, w = STAIR.half + 0.08 + BODY; if (h < 1.9 && nx > 2.2 && nx < x1 && Math.abs(nz - STAIR.z) < w && h < slopeAt(nx) - 0.4) { const s = Math.sign(oz - STAIR.z) || 1; nz = STAIR.z + s * w; }
        if (h < 2.6) for (const p of POSTS) { const dx = nx - p.x, dz = nz - p.z, q = Math.hypot(dx, dz), need = p.r + BODY; if (q < need) { const k = q > 1e-3 ? need / q : 0; nx = p.x + (k ? dx * k : need); nz = p.z + dz * k; } }
        const low = belly(nz); if (low > 0 && h > -1.2) { const need = low + BODY; if (Math.abs(nx) < need) { const s = Math.sign(ox) || 1; if (Math.abs(ox) >= belly(oz) + BODY - 0.05) nx = s * need; else nx = ox + s * 0.04; } }
      }
      return [nx, nz];
    },
    /** How you walk here: slower on steps, one step at a time, and no leaps under a roof. */
    way(x: number, z: number, y: number): Way | null { if (api.climbing(x, z, y) && slopeAt(x) > 0.1) return { pace: 0.82, stride: STAIR.run }; if (api.inside(x, z, y)) return { pace: 1.15, stride: 0.56 }; /* Just before the first step you walk calmly, on light worlds too. */ if (x > END - 0.3 && x < END + 1.2 && Math.abs(z - STAIR.z) < 1 && Math.abs(y - ground(x, z)) < 0.1) return { pace: 1.5, stride: 0.6 }; return null; },
  };
  return api;
}
export type Aboard = ReturnType<typeof createAboard>;

/** Would the lens be inside the ship here, or so close that it sees through the skin? h: metres over the ground the ship stands on. */
export function inHull(x: number, z: number, h: number): boolean {
  if (h > 1.3 && h < 4.75 && z > -7.9 && z < 8.6 && Math.abs(x) < wide(Math.max(-7.4, Math.min(7.4, z))) + 0.45) return true; if (h > 3.4 && h < 4.9 && x > 1.5 && x < 3.4 && Math.abs(z - STAIR.z) < 1.1) return true;
  for (const [px, py, pz, r] of [[3.35, 2.75, -2.7, 1.25], [4.35, 2.85, 5, 1.4]]) if (Math.hypot(Math.abs(x) - px, (h - py) * 0.6, z - pz) < r) return true; return false;
}
/** The lens follows behind you. Where the ship is in its way it swings round you, to the nearer side. at: where it would be. Gives the angle: 0 is right behind you. */
export function swingRound(at: (swing: number) => { x: number; z: number; h: number }, was: number): number {
  const hit = (s: number) => { const p = at(s); return inHull(p.x, p.z, p.h); }; if (!hit(0)) return 0; const first = was < 0 ? -1 : 1, clear = (k: number) => { for (let s = 0.12; s < 2.95; s += 0.12) if (!hit(k * s) && !hit(k * (s + 0.08))) return s; return 9; }, same = clear(first), other = clear(-first); if (Math.min(same, other) > 3) return was; /* It only changes sides when that is much shorter. */ return same <= other + 1 ? first * same : -first * other;
}
