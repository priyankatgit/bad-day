import { describe, expect, it } from 'vitest';
import type { P3 } from '../src/tour/eva';
import { clear, HEAD, INSIDE, reach, roomAt, TOUR } from '../src/tour/rooms';
import { BELT, cadence, createRun, EASY, FAST, OFF, TALL } from '../src/tour/run';
import { createWater } from '../src/tour/water';

const go = (r: ReturnType<typeof createRun>, s: number, hurry = false, each?: () => void) => { for (let i = 0; i < s * 60; i++) { r.step(1 / 60, hurry); each?.(); } };

describe('running on the wall', () => {
  it('starts softly and finds an easy pace, as astronauts run', () => { const r = createRun(); r.start(); go(r, 0.5); expect(r.v).toBeLessThan(0.6); go(r, 6); expect(r.v).toBeCloseTo(EASY, 2); expect(EASY * 3.6).toBeGreaterThan(8); expect(FAST * 3.6).toBeLessThan(16); go(r, 4, true); expect(r.v).toBeCloseTo(FAST, 2); });
  it('takes as many steps as people do, one foot after the other', () => { const r = createRun(); r.start(); go(r, 6); let n = 0, last = r.foot; go(r, 20, false, () => { if (r.down) { n++; expect(r.foot).toBe(-last); last = r.foot; } }); expect(n / 20).toBeGreaterThan(2.4); expect(n / 20).toBeLessThan(3); expect(cadence(FAST)).toBeLessThan(3.2); expect(cadence(0)).toBe(0); });
  it('counts the way', () => { const r = createRun(); r.start(); go(r, 6); const was = r.far; go(r, 10); expect(r.far - was).toBeCloseTo(EASY * 10, 1); });
  it('never throws your head about', () => { const r = createRun(); r.start(); let last: P3 = [...r.head]; go(r, 20, true, () => { for (let i = 0; i < 3; i++) { expect(Math.abs(r.head[i])).toBeLessThan(0.035); expect(Math.abs(r.head[i] - last[i])).toBeLessThan(0.012); } expect(Math.abs(r.lean)).toBeLessThan(0.01); last = [...r.head]; }); const calm = createRun(); calm.start(); for (let i = 0; i < 600; i++) { calm.step(1 / 60, false, 0); expect(Math.hypot(...calm.head)).toBe(0); } });
  it('slows down and stands still when you stop', () => { const r = createRun(); r.start(); go(r, 8); r.stop(); go(r, 0.4); expect(r.v).toBeGreaterThan(0.5); go(r, 2); expect(r.v).toBe(0); expect(Math.hypot(...r.head)).toBeCloseTo(0, 6); });
  it('has room for a whole person, standing on the wall', () => { for (let s = 0.1; s <= TALL + 0.05; s += 0.05) expect(roomAt([BELT[0], BELT[1], BELT[2] + OFF[2] * s])).toBe('garden'); const eye: P3 = [BELT[0], BELT[1], BELT[2] + OFF[2] * TALL]; expect(clear(eye).d).toBeGreaterThan(HEAD + 0.15); });
  it('is what your hand finds there when you look at it', () => { const w = createWater(), at = (p: P3, yaw: number) => reach({ p, yaw, pitch: 0, over: false }, w); expect(at([4.9, -4.2, 9.6], Math.PI)).toBe('run'); expect(at([4.9, -4.2, 9.6], 0)).toBe(''); expect(at([0, -4.2, 9.6], Math.PI)).toBe(''); });
  it('is told in few words, and you are led there', () => { for (const id of ['sport', 'marathon']) { const o = INSIDE.find(x => x.id === id)!; expect(o.story.length).toBeLessThan(150); } expect(TOUR.find(s => s.what === 'run')!.stay).toBeGreaterThan(12); });
});
