import { describe, expect, it } from 'vitest';
import type { P3 } from '../src/tour/eva';
import { clear, HEAD, INSIDE, lookOf, reach, TOUR, wayInside } from '../src/tour/rooms';
import { bulge, createWater, HOVER, TAP, wobble, type Water } from '../src/tour/water';

const FAR: P3 = [0, -4.2, 8], run = (w: Water, s: number, eye: P3 = FAR, each?: () => void) => { for (let i = 0; i < s * 60; i++) { w.step(1 / 60, eye); each?.(); } }, free = () => { const w = createWater(); w.let(); run(w, 12); return w; };
const round = (n: number, f: (d: P3) => void) => { for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; f([Math.cos(a) * r, y, Math.sin(a) * r]); } };

describe('a ball of water', () => {
  it('wobbles as fast as real water of that size: a grapefruit takes about five seconds, a drop trembles', () => {
    expect(2 * Math.PI / wobble(2, 0.075)).toBeGreaterThan(4.5); expect(2 * Math.PI / wobble(2, 0.075)).toBeLessThan(6); expect(wobble(2, 0.01)).toBeGreaterThan(wobble(2, 0.075) * 15); expect(wobble(3, 0.075)).toBeGreaterThan(wobble(2, 0.075));
    const w = free(); run(w, 200); w.touch([0.42, -4, -3.9]); let last = 0; const turns: number[] = []; let t = 0; run(w, 24, FAR, () => { t += 1 / 60; const a = w.bend[0] + w.bend[3], k = Math.sign(a - last); if (turns.length % 2 === 0 ? k < 0 && a > 0.01 : k > 0 && a < -0.01) turns.push(t); last = a; }); expect(turns.length).toBeGreaterThan(3); const beat = (turns[3] - turns[1]); expect(beat).toBeGreaterThan(4); expect(beat).toBeLessThan(6.5);
  });
  it('comes out of the tap, grows, lets go and floats to where you can see it', () => {
    const w = createWater(); expect(w.state).toBe('none'); expect(w.r).toBe(0); w.let(); expect(w.state).toBe('grow'); run(w, 1); const small = w.r; expect(small).toBeGreaterThan(0.02); expect(Math.hypot(w.p[0] - TAP[0], w.p[1] - TAP[1], w.p[2] - TAP[2])).toBeLessThan(small * 1.4); run(w, 4); expect(w.state).toBe('free'); expect(w.r).toBeCloseTo(0.075, 3); run(w, 14); expect(Math.hypot(w.p[0] - HOVER[0], w.p[1] - HOVER[1], w.p[2] - HOVER[2])).toBeLessThan(0.3);
  });
  it('never makes more water or less: the shape changes, not what is in it', () => { const w = free(); for (let k = 0; k < 6; k++) w.touch([HOVER[0] - 0.5, HOVER[1] + 0.1 * k, HOVER[2]]); run(w, 14, FAR, () => { let v = 0; round(300, d => { v += (1 + bulge(d, w)) ** 3 / 300; }); expect(v).toBeGreaterThan(0.94); expect(v).toBeLessThan(1.08); }); });
  it('is never torn apart, however often you touch it', () => { const w = free(); for (let k = 0; k < 40; k++) { w.touch([w.p[0] - 0.4, w.p[1] + (k % 3) * 0.1, w.p[2] + 0.2]); run(w, 0.3); round(200, d => { const s = bulge(d, w); expect(s).toBeGreaterThan(-0.42); expect(s).toBeLessThan(0.5); }); } });
  it('drifts away from the hand and stays in its room, away from walls and table', () => {
    const w = free(), was: P3 = [...w.p]; w.touch([was[0] - 0.5, was[1], was[2]]); run(w, 1.5); expect(w.p[0]).toBeGreaterThan(was[0] + 0.03);
    for (let k = 0; k < 60; k++) { const a = k * 2.4; w.touch([w.p[0] + Math.cos(a), w.p[1] + 0.6 * Math.sin(k), w.p[2] + Math.sin(a)]); run(w, 1.2, FAR, () => { expect(clear(w.p).d).toBeGreaterThan(w.r * 1.1); expect(w.p.every(Number.isFinite)).toBe(true); }); }
  });
  it('makes way for your head', () => { const w = free(); run(w, 10); const eye: P3 = [w.p[0] - 0.3, w.p[1], w.p[2]]; for (let i = 0; i < 180; i++) { eye[0] = Math.min(0.5, eye[0] + 0.004); w.step(1 / 60, eye); expect(Math.hypot(w.p[0] - eye[0], w.p[1] - eye[1], w.p[2] - eye[2])).toBeGreaterThan(0.17); } });
  it('grows still and round again after a while', () => { const w = free(); w.touch([0, -4, -4]); run(w, 150); round(100, d => expect(Math.abs(bulge(d, w))).toBeLessThan(0.012)); });
  it('can be drunk, and then there can be another', () => { const w = free(), eye: P3 = [w.p[0] - 0.45, w.p[1], w.p[2]]; w.drink(); expect(w.state).toBe('drink'); run(w, 3, eye); expect(w.state).toBe('none'); expect(w.r).toBe(0); w.let(); expect(w.state).toBe('grow'); });
  it('takes long steps without harm, as after a pause', () => { const w = free(); w.touch([0, -4, -4]); for (const dt of [0.5, 0.1, 2, 0.25]) w.step(dt, FAR); expect(w.p.every(Number.isFinite)).toBe(true); expect(w.bend.every(Number.isFinite)).toBe(true); });
});

describe('what you can reach', () => {
  const me = (p: P3, yaw: number, pitch = 0) => ({ p, yaw, pitch, over: false }), none = createWater(), one = free();
  it('is what you look at: the bell on one side, the tap on the other', () => { expect(reach(me([0, -4.1, -4.4], -Math.PI / 2, 0.2), none)).toBe('bell'); expect(reach(me([0, -4.1, -4.4], Math.PI / 2), none)).toBe('tap'); expect(lookOf(me([0, 0, 0], Math.PI / 2))[0]).toBeCloseTo(1); });
  it('is nothing in the other rooms, and nothing behind you', () => { expect(reach(me([0, -4.1, 0.7], Math.PI / 2), none)).toBe(''); expect(reach(me([0, -4.1, -5], 0, 0), none)).not.toBe('tap'); expect(reach(me([0, -9.7, -5.6], 0), one)).toBe(''); });
  it('is the water, as soon as there is some', () => { const p: P3 = [one.p[0] - 0.6, one.p[1], one.p[2]]; expect(reach(me(p, Math.PI / 2), one)).toBe('ball'); expect(reach(me([0, -4.1, -4.4], Math.PI / 2), one)).not.toBe('tap'); });
  it('leaves the way through the rooms free, and the lens sees it when you lean back', () => {
    expect(clear(HOVER).d).toBeGreaterThan(0.3); const way = wayInside([0, -9.6, -5.6], [0, -4.2, 4]); for (let i = 1; i < way.length; i++) for (let k = 0; k <= 40; k++) { const p = way[i].map((v, j) => way[i - 1][j] + (v - way[i - 1][j]) * k / 40); expect(Math.hypot(p[0] - HOVER[0], p[1] - HOVER[1], p[2] - HOVER[2])).toBeGreaterThan(HEAD + 0.08); }
    const stop = TOUR.find(s => s.what === 'water')!; expect(stop).toBeTruthy(); expect(clear(stop.p).d).toBeGreaterThan(HEAD); expect(Math.hypot(stop.p[0] - HOVER[0], stop.p[1] - HOVER[1], stop.p[2] - HOVER[2])).toBeLessThan(1); expect(stop.stay).toBeGreaterThan(12); expect(INSIDE.find(o => o.id === 'ball')!.at).toEqual(HOVER);
  });
});
