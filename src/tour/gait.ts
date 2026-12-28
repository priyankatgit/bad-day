import { bendAt } from './cloth';

/**
 * How a person in a suit really walks: one boot stands still on the ground while the body passes over it, the heel comes up last, the other leg swings through and sets its boot down where the land is, on a slope, on a stone or on a step.
 * Pure numbers. Metres and radians; the body looks towards -z, its right hand side is +x.
 */
/** The hip above the sole, the leg from hip to ankle, the ankle above the sole, half the way between the hips, and where the leg bends. */
export const HIP = 0.95, LEG = 0.83, ANKLE = 0.12, SIDE = 0.117, KNEE: [number, number] = [0.332, 0.51];
const BALL = 0.12, HEEL = 0.1, REACH = LEG * 0.976, S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export type P3 = [number, number, number];
export interface Bones { hip: number; splay: number; knee: number }
/** The ankle in the plane of the leg, when the knee is bent this much. */
const ankleIn = (knee: number): [y: number, z: number] => { const c = bendAt(KNEE[1], knee, KNEE[0], KNEE[1]), r = KNEE[1] - LEG; return [c.y + Math.cos(knee) * r, c.z + Math.sin(knee) * r]; };
/** Where the ankle is, seen from the hip. */
export function ankleOf(b: Bones): P3 { const [y, z] = ankleIn(b.knee), x = -y * Math.sin(b.splay), h = y * Math.cos(b.splay), c = Math.cos(b.hip), s = Math.sin(b.hip); return [x, h * c - z * s, h * s + z * c]; }
/** A leg never snaps straight: the last bit of its length comes slower and slower. */
const soft = (d: number) => { const a = REACH, r = LEG * 0.9985 - a; return d <= a ? d : a + r * (1 - Math.exp(-(d - a) / r)); };
/** The leg that puts the ankle there. Too far away: it stretches towards it. */
export function bonesTo(t: P3): Bones {
  const d = soft(Math.max(0.3, Math.hypot(...t))); let a = -2.3, b = -0.02; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (Math.hypot(...ankleIn(m)) < d) a = m; else b = m; }
  const knee = (a + b) / 2, [y, z] = ankleIn(knee), k = d / Math.max(1e-6, Math.hypot(...t)), splay = Math.asin(Math.max(-0.5, Math.min(0.5, t[0] * k / -y))), h = y * Math.cos(splay); return { knee, splay, hip: wrap(Math.atan2(t[2], t[1]) - Math.atan2(z, h)) };
}

/** What the walk tells about you. */
export interface Walker { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; ground: boolean; air: number; land: number; swing: number; stride: number; left: boolean }
export interface Land { /** What a boot stands on. */ sole(x: number, z: number, y: number): number; /** Where a boot had better land. */ footing?(x: number, z: number, y: number): { x: number; z: number } }
/** One boot: the place under its ankle on the ground or in the air, and how its toes point, up is plus. */
interface Boot { x: number; y: number; z: number; pitch: number; down: boolean; /** On its way: from where, since when. own: a small step to stand well again, not one of the walk. */ from: { x: number; y: number; z: number; pitch: number; u0: number; own: boolean; t: number; /** 0 to 1: how far the swing is. */ at: number } | null }
export interface Pose { /** How much lower or higher than standing upright the hips are, and how far they lean over the standing leg. */ drop: number; shift: number; legs: [Bones & { foot: number }, Bones & { foot: number }]; boots: readonly Boot[]; /** Where the ankles should be. */ ankles: [P3, P3] }

export function createGait(land: Land) {
  const boots: Boot[] = [0, 1].map(() => ({ x: 0, y: 0, z: 0, pitch: 0, down: true, from: null })), pose: Pose = { drop: 0, shift: 0, legs: [{ hip: 0, splay: 0, knee: -0.1, foot: 0 }, { hip: 0, splay: 0, knee: -0.1, foot: 0 }], boots, ankles: [[0, 0, 0], [0, 0, 0]] }; let left = true, lands = 0, even = 0, stride = 0.62, set = false, flying = false, drop = -0.03, shift = 0, lx = 0, ly = 0, lz = 0;
  const lift = (b: Boot, u0: number, own: boolean) => { b.from = { x: b.x, y: b.y, z: b.z, pitch: b.pitch, u0, own, t: 0, at: u0 }; b.down = false; };
  return { pose,
    /** Puts both boots under you. */ reset() { set = false; },
    step(dt: number, me: Walker): Pose {
      const s = Math.sin(me.yaw), c = Math.cos(me.yaw), v = Math.hypot(me.vx, me.vz), go = v > 0.22, /* Forward, and to the right. */ fx = s, fz = -c, rx = c, rz = s, dx = go ? me.vx / v : fx, dz = go ? me.vz / v : fz, run = S(2.6, 4.6, (even += (v - even) * (1 - Math.exp(-dt * 7)))), fine = me.stride < 0.45;
      const home = (i: number) => { const a = (i ? 1 : -1) * 0.125, f = i ? 0.045 : -0.035, x = me.x + rx * a + fx * f, z = me.z + rz * a + fz * f, p = land.footing?.(x, z, me.y) ?? { x, z }; return { ...p, y: land.sole(p.x, p.z, me.y) }; };
      if (!set || Math.hypot(me.x - lx, me.z - lz) > 1.5 || Math.abs(me.y - ly) > 1.5 + Math.abs(me.vy) * 0.2) { set = true; left = me.left; flying = !me.ground; boots.forEach((b, i) => Object.assign(b, home(i), { pitch: 0, down: true, from: null })); if (!me.ground) boots.forEach(b => { b.y = me.y; b.down = false; }); } lx = me.x; ly = me.y; lz = me.z;
      const hipAt = (i: number, h: number): P3 => { const a = (i ? 1 : -1) * SIDE + shift; return [me.x + rx * a, h, me.z + rz * a]; }, base = me.y + HIP;
      if (!me.ground) {
        // In the air the legs hang loose, one a little in front. Just before you come down, the one that lands first reaches for the ground.
        flying = true; const up = me.y - land.sole(me.x, me.z, me.y), fall = me.vy < 0 && up > 0 ? up / Math.max(0.3, -me.vy) : 9, near = S(0.42, 0.06, fall), first = lands = me.left ? 0 : 1, e = 1 - Math.exp(-dt * (5 + 9 * near)), slack = 1 - Math.exp(-dt * 6);
        boots.forEach((b, i) => { const a = (i ? 1 : -1) * (SIDE + 0.035), f0 = i ? 0.2 : 0.02, h0 = i ? 0.2 : 0.13, f = f0 + (i === first ? 0.12 + Math.min(0.3, v * 0.09) - f0 : -0.16 - Math.min(0.16, v * 0.05) - f0) * near * (v > 0.5 ? 1 : 0.2), h = h0 + ((i === first ? 0.015 : 0.09) - h0) * near, tx = me.x + rx * a + fx * f, tz = me.z + rz * a + fz * f; b.x += me.vx * dt; b.y += me.vy * dt; b.z += me.vz * dt; b.x += (tx - b.x) * e; b.z += (tz - b.z) * e; b.y += (me.y + h - b.y) * e; b.pitch += ((i === first ? 0.12 : -0.2) * near + -0.34 * (1 - near) - b.pitch) * slack; b.down = false; b.from = null; });
        drop += (-0.02 - drop) * slack; shift += (0 - shift) * slack; left = me.left;
      } else {
        if (flying) { /* Down again: the boot that touches first stays there. */ flying = false; const i = lands, b = boots[i], y = land.sole(b.x, b.z, me.y); Object.assign(b, { y, down: true, from: null }); boots[1 - i].from = null; if (!go) lift(boots[1 - i], 0, true); left = me.left; }
        // One round of a leg is two steps long. For the first part of it the boot stands on the ground, for the rest it swings. Slowly walking both are down for a moment, running none is.
        const long = fine ? me.stride : (stride += (me.stride - stride) * (1 - Math.exp(-dt * 7))), over = fine ? long * 1.12 : Math.min(long * 1.12, 0.88), stand = over / long, lead = fine ? over * 0.46 : over * (0.37 - 0.05 * run), swings = left ? 0 : 1;
        const aim = (i: number, rest: number) => { const a = (i ? 1 : -1) * (0.105 - 0.05 * run), q = long * rest + lead, x = me.x + dx * q + rx * a, z = me.z + dz * q + rz * a, p = land.footing?.(x, z, me.y) ?? { x, z }; return { ...p, y: land.sole(p.x, p.z, me.y + (fine ? 0.12 : 0)) }; };
        if (go && me.left !== left) { const i = swings, b = boots[i]; if (b.from) Object.assign(b, aim(i, 0), { down: true, from: null }); left = me.left; }
        if (go) boots.forEach((b, i) => { const at = i === (left ? 0 : 1) ? 1 + me.swing : me.swing; if (b.from ? b.from.own : at > stand) lift(b, Math.max(0, (at - stand) / (2 - stand)), false); if (b.from) b.from.at = (at - stand) / (2 - stand); });
        else {
          // You stand. Whatever boot is not where it should be takes one small step, one after the other.
          boots.forEach(b => { if (b.from && !b.from.own) lift(b, 0, true); }); if (!boots.some(b => b.from)) { let far = 0.13, w = -1; boots.forEach((b, i) => { const h = home(i), d = Math.hypot(b.x - h.x, b.z - h.z); if (d > far) { far = d; w = i; } }); if (w >= 0) lift(boots[w], 0, true); }
        }
        boots.forEach((b, i) => {
          if (!b.from) { b.pitch += (0 - b.pitch) * (1 - Math.exp(-dt * 16)); return; } const w = b.from; w.t += dt; const u = w.own ? Math.min(1, w.t / 0.42) : Math.min(1, Math.max(0, (w.at - w.u0) / Math.max(0.05, 1 - w.u0))), to = w.own ? home(i) : aim(i, (2 - stand) * (1 - w.at)), e = S(0, 1, u), rise = to.y - w.y, ey = rise > 0.04 ? S(0, 0.62, u) : rise < -0.04 ? S(0.36, 1, u) : e, high = (w.own ? 0.045 : fine ? 0.055 : 0.075 + 0.2 * run) * (u < 0.4 ? S(-0.1, 0.4, u) - S(-0.1, 0.4, 0) * (1 - u / 0.4) : S(1, 0.4, u));
          b.x = w.x + (to.x - w.x) * e; b.z = w.z + (to.z - w.z) * e; b.y = Math.max(w.y + rise * ey + high, land.sole(b.x, b.z, me.y + 0.1) + 0.012 * Math.sin(Math.PI * u)); const kick = Math.min(w.pitch, -(0.55 + 0.6 * run) * (w.own || fine ? 0.3 : 1)), toe = (w.own || fine ? 0 : 0.26 * (1 - run)); b.pitch = u < 0.25 ? w.pitch + (kick - w.pitch) * S(0, 0.25, u) : kick + (toe - kick) * S(0.25, 0.88, u);
          if (u >= 1 && w.own) Object.assign(b, to, { down: true, from: null, pitch: 0 });
        });
        const on = boots.findIndex(b => b.down), lean = go ? 0.022 * (1 - run) : 0.008; shift += ((on < 0 || (boots[0].down && boots[1].down) ? 0 : (on ? 1 : -1) * lean) - shift) * (1 - Math.exp(-dt * 7));
        drop += (-(0.032 + 0.05 * run + 0.1 * me.land) - (go ? (0.012 + 0.016 * run) * Math.cos(me.swing * Math.PI * 2) : 0) - drop) * (1 - Math.exp(-dt * 14));
      }
      // The hips are as low as the standing leg needs, after its heel has come up as far as it can.
      const slope = (b: Boot) => { const h = land.sole(b.x + fx * 0.1, b.z + fz * 0.1, b.y + 0.05) - land.sole(b.x - fx * 0.1, b.z - fz * 0.1, b.y + 0.05); return Math.abs(h) > 0.16 ? 0 : Math.atan2(h, 0.2); };
      const ankle = (b: Boot, tip: number): P3 => { /* The boot turns about its ball or its heel. */ const p = tip, piv = p < 0 ? BALL : -HEEL, back = piv * Math.cos(p) + ANKLE * Math.sin(p), up = p < 0 ? ANKLE * Math.cos(p) - BALL * Math.sin(p) : ANKLE * Math.cos(p) + HEEL * Math.sin(p), f = piv - back; return [b.x + fx * f, b.y + up, b.z + fz * f]; };
      let hips = base + drop; const tips = boots.map((b, i) => { let tip = b.pitch; if (!b.down) return tip; const h = hipAt(i, hips), behind = (h[0] - b.x) * fx + (h[2] - b.z) * fz, need = (t: number) => { const a = ankle(b, t); return Math.hypot(a[0] - h[0], a[1] - h[1], a[2] - h[2]) > REACH; }; if (behind > 0) { tip = Math.min(tip, -0.5 * S(0.16, 0.5, behind)); if (need(tip)) { let a = 0, z = 1.05; for (let k = 0; k < 14; k++) { const m = (a + z) / 2; if (need(-m)) a = m; else z = m; } tip = Math.min(tip, -z); } } return tip; });
      let low = hips; boots.forEach((b, i) => { const k = b.down ? 1 : b.from && !b.from.own && me.ground ? S(0.45, 1, b.from.at) : 0; if (k <= 0) return; const a = ankle(b, tips[i]), h = hipAt(i, hips), q = Math.hypot(a[0] - h[0], a[2] - h[2]), top = a[1] + Math.sqrt(Math.max(0.04, REACH * REACH - q * q)); if (hips > top) low = Math.min(low, hips + (Math.max(top, base - 0.3) - hips) * k); }); hips = low;
      boots.forEach((b, i) => { const a = pose.ankles[i] = ankle(b, tips[i]), h = hipAt(i, hips), x = a[0] - h[0], z = a[2] - h[2], bones = bonesTo([x * rx + z * rz, a[1] - h[1], -(x * fx + z * fz)]); Object.assign(pose.legs[i], bones, { foot: tips[i] + (b.down ? slope(b) : 0) - bones.hip - bones.knee }); b.pitch = b.down ? tips[i] : b.pitch; });
      pose.drop = hips - base; pose.shift = shift; return pose;
    } };
}
export type Gait = ReturnType<typeof createGait>;
