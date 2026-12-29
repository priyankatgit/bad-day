import type { P3 } from './eva';

/** Water that nobody holds. Nothing pulls it down, so its own skin makes a ball of it, and whoever touches it sees it wobble as slowly as the real one does. Pure numbers, in metres. */
export const /** Where it comes out of the wall. */ TAP: P3 = [0.952, -4.1, -4.2], /** Where it floats, beside the way through the room. */ HOVER: P3 = [0.42, -4, -4.75], /** As large as a grapefruit. */ BALL = 0.075;
const GROW = 3.6, SIP = 1.3, SKIN = 0.072, HEAVY = 1000, /** The highest each kind of wave may stand, against the size of the ball. */ MOST = [0.19, 0.08, 0.045], KICK = [0.16, 0.06, 0.035], /** How fast each of them grows still. */ REST = [0.055, 0.12, 0.24], LOW: P3 = [-0.55, -4.7, -5.5], HIGH: P3 = [0.72, -3.52, -3.95];
/** How fast a ball of water swings, in radians a second. l = 2: long and flat by turns. Lord Rayleigh worked it out in 1879: only the size and the skin count. */
export const wobble = (l: number, r: number): number => Math.sqrt(l * (l - 1) * (l + 2) * SKIN / (HEAVY * r ** 3));
const P = [(x: number) => 1.5 * x * x - 0.5, (x: number) => 2.5 * x ** 3 - 1.5 * x, (x: number) => 4.375 * x ** 4 - 3.75 * x * x + 0.375], dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** What the picture needs: along two lines three kinds of waves each. */
export interface Shape { axes: [P3, P3]; bend: number[] }
/** How far the skin stands out in one direction, against the size of the ball. */
export const bulge = (d: P3, w: Shape): number => { let s = 0; for (let k = 0; k < 2; k++) { const x = dot(d, w.axes[k]); for (let i = 0; i < 3; i++) s += w.bend[k * 3 + i] * P[i](x); } return s; };

export function createWater() {
  const speed = [0, 0, 0, 0, 0, 0]; let t = 0, last = 0, near = false, wave = 0;
  const w = { state: 'none' as 'none' | 'grow' | 'free' | 'drink', p: [...TAP] as P3, v: [0, 0, 0] as P3, r: 0, axes: [[1, 0, 0], [0, 1, 0]] as [P3, P3], bend: [0, 0, 0, 0, 0, 0], /** How often you touched this one. */ touched: 0, /** 0 to 1: how hard it was just hit. */ hit: 0,
    /** Opens the tap. */
    let() { if (w.state !== 'none') return; w.state = 'grow'; t = 0; w.touched = 0; w.p = [...TAP]; w.v = [0, 0, 0]; w.axes = [[1, 0, 0], [0, 1, 0]]; w.bend.fill(0); speed.fill(0); },
    /** A finger from there, softly. */
    touch(from: P3, k = 1) { if (w.state !== 'free') return; w.touched++; push(unit([w.p[0] - from[0], w.p[1] - from[1], w.p[2] - from[2]]), k); for (let i = 0; i < 3; i++) w.v[i] += w.axes[last][i] * 0.075 * k; },
    /** All of it, in one go. */
    drink() { if (w.state === 'free') { w.state = 'drink'; t = 0; } },
    step(dt: number, eye: P3) {
      w.hit = 0; if (w.state === 'none') return; const n = Math.max(1, Math.min(240, Math.ceil(Math.min(dt, 2) * 120))), H = Math.min(dt, 2) / n; for (let i = 0; i < n && (w.state as string) !== 'none'; i++) one(H, eye);
    } };
  const push = (d: P3, k: number) => { /* The line that is stiller takes the new wave. */ const still = (j: number) => { let e = 0; for (let i = 0; i < 3; i++) e += w.bend[j * 3 + i] ** 2 + (speed[j * 3 + i] / wobble(i + 2, BALL)) ** 2; return e; }; last = Math.abs(dot(d, w.axes[last])) > 0.94 ? last : still(0) <= still(1) ? 0 : 1; if (still(last) < 1e-3 || Math.abs(dot(d, w.axes[last])) > 0.94) w.axes[last] = d; for (let i = 0; i < 3; i++) speed[last * 3 + i] -= KICK[i] * k * wobble(i + 2, BALL); w.hit = Math.max(w.hit, k); };
  const one = (H: number, eye: P3) => {
    t += H; const { p, v } = w;
    if (w.state === 'grow') { const k = Math.min(1, t / GROW); w.r = Math.max(0.004, BALL * Math.cbrt(k)); /* While it hangs on the tap, it trembles and is a little long. */ p[0] = TAP[0] - w.r * 0.96; p[1] = TAP[1]; p[2] = TAP[2]; wave += H; w.bend[0] = 0.05 * k + 0.035 * Math.sin(wave * 7) * (1 - 0.6 * k); w.bend[1] = -0.03 * k; if (k >= 1) { w.state = 'free'; w.r = BALL; for (let i = 0; i < 3; i++) v[i] = (HOVER[i] - p[i]) * 0.2; w.axes[0] = [1, 0, 0]; speed[0] = 0.13 * wobble(2, BALL); speed[1] = -0.05 * wobble(3, BALL); } return; }
    for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) { const j = k * 3 + i, o = wobble(i + 2, BALL); speed[j] = (speed[j] - w.bend[j] * o * o * H) * Math.exp(-2 * REST[i] * H); w.bend[j] += speed[j] * H; const high = Math.hypot(w.bend[j], speed[j] / o), c = high > MOST[i] ? MOST[i] / high : 1; w.bend[j] *= c; speed[j] *= c; }
    if (w.state === 'drink') { const k = Math.min(1, t / SIP); w.r = BALL * Math.cbrt(1 - k); const to: P3 = [eye[0], eye[1] - 0.09, eye[2]], pull = Math.min(1, H * (1.5 + 9 * k)); for (let i = 0; i < 3; i++) p[i] += (to[i] - p[i]) * pull; if (k >= 1) { w.state = 'none'; w.r = 0; } return; }
    // The air in the room moves a little, and leads it slowly back to the middle of the picture.
    for (let i = 0; i < 3; i++) { v[i] += (HOVER[i] - p[i]) * 0.055 * H; v[i] *= Math.exp(-0.32 * H); p[i] += v[i] * H; if (p[i] < LOW[i] || p[i] > HIGH[i]) { const s = p[i] < LOW[i] ? 1 : -1; p[i] = s > 0 ? LOW[i] : HIGH[i]; if (v[i] * s < 0) { if (Math.abs(v[i]) > 0.04) push(i === 0 ? [s, 0, 0] : i === 1 ? [0, s, 0] : [0, 0, s], 0.5); v[i] *= -0.4; } } }
    // Your head pushes it before it.
    const d: P3 = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], l = Math.hypot(...d) || 1e-6, gap = 0.2 + w.r; if (l < gap) { const u = unit(d), c = gap - l; for (let i = 0; i < 3; i++) p[i] = Math.min(HIGH[i], Math.max(LOW[i], p[i] + u[i] * Math.min(c, 2.5 * H))); const q = dot(v, u); if (q < 0.16) for (let i = 0; i < 3; i++) v[i] += u[i] * (0.16 - q); if (!near) push(u, 0.6); near = true; } else if (l > gap + 0.12) near = false;
  };
  return w;
}
export type Water = ReturnType<typeof createWater>;
