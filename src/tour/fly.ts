import { steps } from './tremor';
import { stepNear, STEPS, type Spot, type V3 } from './map';

export interface Wheel { x: number; y: number; faster: boolean; slower: boolean }
export interface Pilot { p: V3; yaw: number; pitch: number; /** How hard it leans into the turn, -1 to 1. */ lean: number; /** How far the film has turned it round its nose. */ roll: number; /** Speed on screen now, and the chosen step. */ v: number; step: number }
const len = (a: readonly number[]) => Math.hypot(a[0], a[1], a[2]), sub = (a: readonly number[], b: readonly number[]): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), hold = (v: number, m: number) => Math.min(m, Math.max(-m, v));
export const ahead = (yaw: number, pitch: number): V3 => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
/** The way to look from one place to another. */
export function toward(from: V3, to: V3): [number, number] { const d = sub(to, from), l = len(d) || 1; return [Math.atan2(d[0], -d[2]), Math.asin(hold(d[1] / l, 1))]; }
/** How to stand over a world so that everything looks as it did in its air: the ground straight below, the Sun `up` degrees high and `round` degrees to the right, and the nose `nose` degrees under level. sun: the way to the Sun. u: the way up, away from the world. */
export function overWorld(up: number, round: number, sun: V3, nose = 0): { u: V3; yaw: number; pitch: number } {
  const D = Math.PI / 180, right = Math.sin(round * D) * Math.cos(up * D), front = Math.cos(round * D) * Math.cos(up * D), way = front < 0 ? -1 : 1, yaw = wrap(Math.atan2(sun[0], -sun[2]) - Math.atan2(right, way * Math.sqrt(Math.max(0, 1 - right * right)))), level = -Math.atan2(way * Math.sin(up * D), Math.abs(front)); return { yaw, pitch: level - nose * D, u: [-Math.sin(yaw) * Math.sin(level), Math.cos(level), Math.cos(yaw) * Math.sin(level)] };
}
/** The nearest way to look in which no world stands: there the ship turns its nose before it leaps. */
export function clearWay(p: V3, yaw: number, pitch: number, all: Spot[]): { yaw: number; pitch: number } {
  const free = (y: number, q: number) => { const d = ahead(y, q); return all.every(b => { const o = sub(b.at, p), t = dot(o, d); return t <= 0 || len([o[0] - d[0] * t, o[1] - d[1] * t, o[2] - d[2] * t]) > b.r * (b.id === 'saturn' ? 3 : 1.6) + t * 0.02; }); };
  if (free(yaw, pitch)) return { yaw, pitch }; for (let off = 0.08; off < 3.2; off += 0.08) for (const a of [0, Math.PI, 0.6, Math.PI - 0.6, -0.6, Math.PI + 0.6, Math.PI / 2, -Math.PI / 2]) { const y = yaw + Math.cos(a) * off, q = hold(pitch + Math.sin(a) * off, 1.2); if (free(y, q)) return { yaw: y, pitch: q }; } return { yaw, pitch };
}
/** The place you are beside, if you are close enough to go down. */
export function near(s: Pilot, all: Spot[]): Spot | null { let best: Spot | null = null, k = 1; for (const b of all) { const d = len(sub(s.p, b.at)) / b.r, most = b.kind === 'star' ? 2.6 : b.kind === 'thing' ? 4.4 : b.r < 0.5 ? 6.5 : 4.6; const how = d / most * (b.kind === 'thing' ? 0.45 : b.of ? 0.6 : 1); if (d < most && how < k) { best = b; k = how; } } return best; }
/** How close the ship stops: near enough to fill the window, far enough to see it whole. */
const stopAt = (b: Spot) => b.r * (b.kind === 'star' ? 2.05 : b.id === 'saturn' ? 3.1 : b.kind === 'thing' ? 3 : b.r < 0.5 ? 3.4 : 2.7);

/** Free flight between worlds. The way on screen is squeezed; the numbers beside it are the real ones. */
export function createFlight(all: Spot[], start: string, stay = 1) {
  const s: Pilot = { p: [0, 0, 30], yaw: 0, pitch: 0, lean: 0, roll: 0, v: 0, step: 1 }, find = (id: string) => all.find(b => b.id === id), sunward = (b: Spot): V3 => { const l = len(b.at); return l < 1 ? [0.5, 0.16, 0.85] : [-b.at[0] / l, -b.at[1] / l, -b.at[2] / l]; };
  let /** Somebody else moves the ship. */ led = false, goal: Spot | null = null, auto = false, arrived = false, stick = 0, /** How fast the nose goes up or down now. */ nod = 0, /** The last stretch is one long glide to the berth, on this speed. */ slide: V3 | null = null, /** 0 to 1: it has begun to circle. */ round = 0;
  /** A place beside a world from which its lit side is seen, with a little night at the edge. */
  const post = (b: Spot): V3 => { const l = sunward(b), /* Round these two you begin on the bright side and end in the shade, where the Sun looks past them. */ a = b.id === 'webb' ? 0.75 : b.id === 'voyager' ? 0.3 : 0.85, c = Math.cos(a), q = Math.sin(a), w: V3 = [l[0] * c - l[2] * q, 0.2, l[0] * q + l[2] * c], k = stopAt(b) / len(w); return [b.at[0] + w[0] * k, b.at[1] + w[1] * k, b.at[2] + w[2] * k]; };
  { const b = find(start); if (b) { const p = post(b), o = sub(p, b.at); s.p = [b.at[0] + o[0] * stay, b.at[1] + o[1] * stay, b.at[2] + o[2] * stay]; [s.yaw, s.pitch] = toward(s.p, b.at); s.yaw += 0.35; } }
  const clear = (): number => { let c = Infinity; for (const b of all) c = Math.min(c, len(sub(s.p, b.at)) - b.r); return c; };
  /** How fast it may go here. Worlds hold it back early; past a small thing it only slows a little. */
  const most = (): number => { let m = Infinity; for (const b of all) { const c = Math.max(0, len(sub(s.p, b.at)) - b.r); m = Math.min(m, b.kind === 'thing' && !(auto && goal === b) ? 1.4 + c * 3.4 : 0.25 + c * 1.1); } return m; };
  const one = (h: number, w: { x: number; y: number }) => {
    const hand = Math.min(1, Math.hypot(w.x, w.y)); if (hand > 0.12) { stick += h * hand; if (stick > 0.25) { auto = false; arrived = false; } } else stick = Math.max(0, stick - h);
    let want = STEPS[s.step].units, wy = w.x * 1.15, wp = w.y * 0.85; const f = ahead(s.yaw, s.pitch);
    if (auto && goal) {
      const g = post(goal), d = sub(g, s.p), away = len(d); let aim: V3 = away < 1e-3 ? sub(goal.at, s.p) : d;
      // Worlds in the way are flown around.
      let open = true; const n: V3 = [aim[0] / (len(aim) || 1), aim[1] / (len(aim) || 1), aim[2] / (len(aim) || 1)]; for (const b of all) { const o = sub(b.at, s.p), t = dot(o, n); if (t <= 0 || t > away) continue; const side: V3 = [o[0] - n[0] * t, o[1] - n[1] * t, o[2] - n[2] * t], off = len(side), room = b.r * (b.id === 'saturn' ? 2.6 : 1.7) + 0.5; if (off < room) { if (b !== goal || off < b.r * (b.kind === 'star' ? 1.8 : 1.45)) open = false; const u: V3 = off > 1e-3 ? [-side[0] / off, -side[1] / off, -side[2] / off] : [0, 1, 0], k = (room - off) * 1.35 / Math.max(t, 0.6) * len(aim); aim = [aim[0] + u[0] * k, aim[1] + (u[1] + 0.35) * k, aim[2] + u[2] * k]; } }
      /* Close by, with nothing in between, the nose turns to the world itself while the ship glides on to its berth. So the world never leaves the picture. */ const face = !!slide || away < goal.r * 1.1 || (open && away < goal.r * 6), [yaw, pitch] = toward(s.p, face ? goal.at : [s.p[0] + aim[0], s.p[1] + aim[1], s.p[2] + aim[2]]), ey = wrap(yaw - s.yaw), ep = pitch - s.pitch, off = Math.hypot(ey, ep); wy = hold(ey * 2.2, 1.15); wp = hold(ep * 2.2, 0.85); want = Math.min(away * 0.85, 70) * (face ? 1 : Math.max(0.04, 1 - off * 1.5));
      if (face) { slide ??= [f[0] * s.v, f[1] * s.v, f[2] * s.v]; /* A soft spring that never swings past, and never faster than is allowed this close. */ const W = 2.1, near = Math.min(1, 2 * (most() + 0.05) / W / (away || 1)); for (const i of [0, 1, 2]) slide[i] += (W * W * d[i] * near - 2 * W * slide[i]) * h; want = 0; if (away < goal.r * 0.12 && off < 0.25 && len(slide) < goal.r * 0.3) { arrived = true; auto = false; s.step = 0; round = 0; } } else slide = null; s.step = Math.max(s.step === 0 && !arrived ? 1 : 0, arrived ? 0 : stepNear(Math.max(s.v, want * 0.5)));
    } else if (arrived && goal) { const [yaw, pitch] = toward(s.p, goal.at); wy = hold(wrap(yaw - s.yaw), 0.4) + w.x; wp = hold(pitch - s.pitch, 0.4) + w.y; want = 0; if (slide) { const k = 1 - Math.min(1, h * 2.6); slide = len(slide) < 1e-3 ? null : [slide[0] * k, slide[1] * k, slide[2] * k]; } round += (1 - round) * Math.min(1, h * 0.9); const o = sub(s.p, goal.at), a = h * round * (goal.kind === 'thing' ? 0.085 : 0.03); s.p = [goal.at[0] + o[0] * Math.cos(a) - o[2] * Math.sin(a), s.p[1], goal.at[2] + o[0] * Math.sin(a) + o[2] * Math.cos(a)]; if (s.step > 0) arrived = false; } else slide = null;
    // Near a world the ship brakes by itself: nobody can crash here.
    if (!arrived) want = Math.min(want, most()); const quick = want < s.v ? 3.2 : 1.1; if (slide) s.v = len(slide); else s.v += hold((want - s.v) * Math.min(1, h * quick), h * 70); nod += (hold(wp, 0.9) - nod) * Math.min(1, h * 5.5);
    s.yaw = wrap(s.yaw + (s.lean += (hold(wy, 1.2) - s.lean) * Math.min(1, h * 3.4)) * h); s.roll -= hold(s.roll, 0.35 * h); s.pitch = hold(s.pitch + nod * h, Math.max(1.35, Math.abs(s.pitch) - 0.35 * h)); s.p = slide ? [s.p[0] + slide[0] * h, s.p[1] + slide[1] * h, s.p[2] + slide[2] * h] : [s.p[0] + f[0] * s.v * h, s.p[1] + f[1] * s.v * h, s.p[2] + f[2] * s.v * h];
    // Something small ahead: the way bends round it, softly.
    if (!arrived && s.v > 0.1) for (const b of all) if (b.kind === 'thing' && !(auto && goal === b)) { const o = sub(s.p, b.at), d = len(o), on = o[0] * f[0] + o[1] * f[1] + o[2] * f[2]; if (d > b.r * 5 || on > b.r * 0.4) continue; let q: V3 = [o[0] - f[0] * on, o[1] - f[1] * on, o[2] - f[2] * on]; const off = len(q); if (off > b.r * 1.9) continue; q = off < b.r * 0.05 ? [-f[2], 0.3, f[0]] : q; const n = len(q), k = s.v * h * 0.85 * (1 - off / (b.r * 1.9)) * Math.min(1, (b.r * 5 - d) / b.r); s.p = [s.p[0] + q[0] / n * k, s.p[1] + q[1] / n * k, s.p[2] + q[2] / n * k]; }
    for (const b of all) { const o = sub(s.p, b.at), d = len(o), least = b.r * (b.kind === 'star' ? 1.5 : 1.28); if (d < least) { const k = least / (d || 1); s.p = [b.at[0] + o[0] * k, b.at[1] + o[1] * k, b.at[2] + o[2] * k]; } }
  };
  return { s, all, /** Where the ship waits beside a place. */ berth(id: string): V3 | null { const b = find(id); return b ? post(b) : null; }, get goal() { return goal; }, get auto() { return auto; }, get arrived() { return arrived; }, get led() { return led; }, set led(v: boolean) { led = v; }, goTo(id: string) { goal = find(id) ?? null; auto = !!goal; arrived = false; stick = 0; slide = null; }, hands() { auto = false; },
    step(dt: number, w: Wheel) { if (led) return; if (w.faster && s.step < STEPS.length - 1) { s.step++; auto = false; arrived = false; } if (w.slower && s.step > 0) { s.step--; auto = false; } const t = Math.min(dt, 2), n = steps(t, 1 / 120); if (t > 0) for (let i = 0; i < n; i++) one(t / n, w); }, clear };
}
export type Flight = ReturnType<typeof createFlight>;
