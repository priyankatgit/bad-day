import type { World } from './worlds';

export interface Legs { x: number; z: number; run: boolean; jump: boolean }
export interface Stone { x: number; z: number; r: number; top: number }
export interface Step { x: number; z: number; yaw: number; left: boolean; hard: number }
/** Keeps the lens behind your back out of the parked ship: close to the hull it ducks under it. y0: the ground the ship stands on, with the ship in the middle of the world. */
export function clearOfShip<T extends { x: number; y: number; z: number }>(eye: T, y0: number): T { const out = Math.hypot(Math.max(0, Math.abs(eye.x) - 2.7), Math.max(0, Math.abs(eye.z) - 7.8)); if (eye.y < y0 + 5) eye.y = Math.min(eye.y, y0 + 1.5 + out * 1.8); return eye; }
/** Which way to push the legs to walk round something at a distance, with your eyes anywhere. keep: metres from its middle. push: 1 is a normal walk. */
export function goRound(me: { x: number; z: number; yaw: number }, spot: { x: number; z: number }, keep: number, push: number): { x: number; z: number } {
  const dx = spot.x - me.x, dz = spot.z - me.z, d = Math.max(0.01, Math.hypot(dx, dz)), near = Math.max(-0.3, Math.min(0.3, (d - keep) * 0.35)), wx = (-dz * push + dx * near) / d, wz = (dx * push + dz * near) / d, s = Math.sin(me.yaw), c = Math.cos(me.yaw);
  return { x: wx * c + wz * s, z: wz * c - wx * s };
}
/** Your weight decides everything: how far a step carries, how long you hang in the air, how slowly you turn round. Nothing here can hurt you. */
export function createWalk(w: World, at: (x: number, z: number) => number, stones: (x: number, z: number, reach: number) => Stone[] = () => []) {
  const g = Math.max(0.3, w.g), sea = w.skin.sea, deepest = sea?.kind === 'mirror' ? 9 : 1.15, me = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, ground: true, /** Distance walked, for the swing of the legs. */ gait: 0, /** Seconds in the air. */ air: 0, jet: 0, wet: 0, land: 0 }, steps: Step[] = []; let home = 0, left = false, since = 0, held = 0, was = false;
  // Light worlds: little grip, so starting and stopping takes longer. Heavy worlds: slower legs.
  const heavy = Math.min(1, 11 / Math.max(11, w.g)), grip = Math.min(11, 2.4 + g * 0.95), walkAt = 2.5 * heavy, runAt = 6.2 * heavy, /* The legs push off equally hard everywhere. What happens then is up to the world. */ spring = 2.87, hop = spring * 0.34 * Math.min(1, Math.sqrt(g / 1.6)), slow = (y: number) => (sea && sea.kind !== 'mirror' ? Math.max(0.35, 1 - Math.max(0, sea.level - y) * 0.7) : 1);
  return { me, steps, spring,
    place(x: number, z: number, yaw: number) { Object.assign(me, { x, z, yaw, y: at(x, z), vx: 0, vy: 0, vz: 0, pitch: 0, ground: true, air: 0 }); steps.length = 0; home = me.y; },
    step(dt: number, k: Legs) {
      dt = Math.min(dt, 0.05); const n = Math.max(1, Math.ceil(dt / 0.017)), h = dt / n; me.land *= Math.exp(-dt * 6);
      for (let i = 0; i < n; i++) {
        const len = Math.hypot(k.x, k.z), m = len > 1 ? 1 / len : 1, s = Math.sin(me.yaw), c = Math.cos(me.yaw), fast = (k.run ? runAt : walkAt) * slow(me.y) * (me.jet > 0.3 ? 2.2 : 1), wx = (k.x * m * c - k.z * m * s) * fast, wz = (k.x * m * s + k.z * m * c) * fast, pull = (me.ground ? grip : me.jet > 0 ? 3.2 : 0.7) * h, dx = wx - me.vx, dz = wz - me.vz, d = Math.hypot(dx, dz), take = d > pull ? pull / d : 1; me.vx += dx * take; me.vz += dz * take;
        // Up a steep face you slow down; straight up you cannot go.
        const ox = me.x, oz = me.z; let nx = me.x + me.vx * h, nz = me.z + me.vz * h; if (me.ground) { const rise = (at(nx + me.vx * 0.12, nz + me.vz * 0.12) - me.y) / Math.max(0.05, Math.hypot(me.vx, me.vz) * 0.12); if (rise > 1.35) { me.vx *= 0.6; me.vz *= 0.6; nx = ox + me.vx * h; nz = oz + me.vz * h; if ((at(nx, nz) - me.y) / Math.max(1e-3, Math.hypot(nx - ox, nz - oz)) > 1.9) { nx = ox; nz = oz; } } }
        let floor = at(nx, nz); const open = floor < -1e5; if (open && me.ground) { nx = ox; nz = oz; me.vx *= 0.2; me.vz *= 0.2; floor = at(ox, oz); } if (!open && sea && sea.level - floor > deepest) { const back = at(ox, oz); if (floor < back) { nx = ox; nz = oz; floor = back; me.vx = me.vz = 0; } }
        for (const r of stones(nx, nz, 0.4)) { const rx = nx - r.x, rz = nz - r.z, q = Math.hypot(rx, rz), need = r.r + 0.3, top = at(r.x, r.z) + r.top; if (q < need && me.y < top - 0.35) { const o = q > 1e-3 ? need / q : 0; nx = r.x + (o ? rx * o : need); nz = r.z + rz * o; floor = at(nx, nz); } else if (q < r.r * 0.8 && me.y >= top - 0.35) floor = Math.max(floor, top); }
        me.x = nx; me.z = nz; const go = k.jump && !was; was = k.jump; held = k.jump ? held + h : 0;
        if (me.ground) { if (go || held > 0.32) { me.vy = go ? spring : 1; me.ground = false; me.air = 0; } else { const drop = me.y - floor; if (drop > 0.35 + 0.02 * g) { me.ground = false; me.vy = Math.min(0, me.vy); me.air = 0; } else { me.y = floor; me.vy = 0; } } }
        else {
          // Hold the jump: the pack on your back carries you, as long as you like.
          me.air += h; const jet = k.jump && held > 0.32; me.jet += ((jet ? 1 : 0) - me.jet) * Math.min(1, h * 7); if (me.jet < 0.02) me.jet = 0; if (open) { /* Nothing below but clouds: the pack holds you by itself. */ const want = k.jump ? 5 : me.y < home - 40 ? 1.5 : k.run ? -4 : -0.5; me.vy += (want - me.vy) * Math.min(1, h * 1.8); me.jet = Math.max(me.jet, 0.4); } else me.vy += (jet ? Math.min(5, (4.2 - me.vy) * 2.4) : -g) * h; if (!jet && me.vy < -14) me.vy = -14; me.y += me.vy * h; if (me.y <= floor && me.vy <= 0) { me.land = Math.min(1, -me.vy / 5); if (-me.vy > 0.6) steps.push({ x: me.x, z: me.z, yaw: me.yaw, left: (left = !left), hard: 1 }); me.y = floor; me.vy = 0; me.ground = true; me.air = 0; me.jet = 0; }
        }
        const moved = Math.hypot(me.x - ox, me.z - oz); if (me.ground) { me.gait += moved; since += moved; const stride = 0.72 + 0.3 * Math.hypot(me.vx, me.vz) * 0.4 + (g < 3 ? 0.35 : 0); if (since > stride) { since = 0; steps.push({ x: me.x, z: me.z, yaw: Math.atan2(me.vx, -me.vz), left: (left = !left), hard: 0.5 + 0.1 * Math.hypot(me.vx, me.vz) }); /* On light worlds every step is a small leap, as the Apollo crews found. */ if (g < 3.9 && moved > 0 && Math.hypot(me.vx, me.vz) > walkAt * 0.7) { me.vy = hop; me.ground = false; me.air = 0; } } } me.wet = sea ? Math.max(0, sea.level - me.y) : 0;
      } return me;
    } };
}
export type Walk = ReturnType<typeof createWalk>;
