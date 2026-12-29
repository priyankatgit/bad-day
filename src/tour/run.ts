import type { P3 } from './eva';

/** Running on the wall of the station, held down by two ropes of rubber. Pure numbers: how fast, how far, and how your head moves with every step. */
export const /** Where the belt hangs, in the middle of it. */ BELT: P3 = [4.9, -4.2, 10.6], /** Your eyes above it, and which way up is there. */ TALL = 1.5, OFF: P3 = [0, 0, -1], /** Easy, and as fast as you like it, in metres a second. */ EASY = 2.6, FAST = 3.9;
/** Steps in a second at a speed. Whoever runs faster takes longer steps rather than more of them. */
export const cadence = (v: number): number => (v < 0.2 ? 0 : 1.75 + 0.33 * v);

export function createRun() {
  let phase = 0, foot = 0;
  const r = { on: false, v: 0, /** Metres. */ far: 0, /** Seconds. */ time: 0, /** 1 in the moment a foot comes down. */ down: 0, /** Which one: -1 left, 1 right. */ foot: 1, /** How far your head is from its place: to the side, up, and forward. */ head: [0, 0, 0] as P3, lean: 0,
    start() { r.on = true; r.time = r.far = 0; phase = foot = 0; }, stop() { r.on = false; },
    /** k: how much your head may move, 0 to 1. */
    step(dt: number, hurry: boolean, k = 1) {
      dt = Math.min(dt, 0.25); r.down = 0; const want = r.on ? (hurry ? FAST : EASY) : 0; r.v += Math.max(-2.4 * dt, Math.min(0.9 * dt, want - r.v)); if (r.v < 0.01 && !r.on) r.v = 0; r.far += r.v * dt; if (r.on) r.time += dt;
      phase += cadence(r.v) * dt; const n = Math.floor(phase); if (n > foot) { foot = n; r.down = 1; r.foot = -r.foot; }
      // Lowest just after a foot has come down, highest between two steps.
      const a = Math.min(1, r.v / EASY) * k, w = (phase - 0.18) * Math.PI * 2; r.head[1] = -0.028 * a * Math.cos(w); r.head[0] = 0.017 * a * Math.sin(phase * Math.PI); r.head[2] = 0.008 * a * Math.sin(w); r.lean = 0.006 * a * Math.sin(phase * Math.PI + 0.4);
    } };
  return r;
}
export type Run = ReturnType<typeof createRun>;
