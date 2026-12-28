import { describe, expect, it } from 'vitest';
import { curve, dot, LENGTH, look, mayEnd, MOON, onScreen, PASS, RING_POLE, SATURN, size, swell, unit, WORDS, words, type V3 } from '../src/tour/film';

const LIGHT = 299792.458, EARTH = 6371, each = (from: number, to: number, step: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step), turn = (a: V3, b: V3) => Math.acos(Math.min(1, dot(a, b))) * 180 / Math.PI;
describe('the film while the rocket is fuelled', () => {
  it('draws a line through all its points and never swings past them', () => {
    const f = curve([[0, 1], [1, 2], [2, 2], [4, 9]]); expect(f(-1)).toBe(1); expect(f(1)).toBeCloseTo(2); expect(f(9)).toBeCloseTo(9); for (const t of each(1, 2, 0.05)) expect(f(t)).toBeCloseTo(2); for (const t of each(0, 4, 0.05)) { expect(f(t)).toBeGreaterThanOrEqual(1); expect(f(t + 0.05)).toBeGreaterThanOrEqual(f(t) - 1e-9); }
  });
  it('is one shot: the lens never jumps and never snaps round', () => {
    for (const wide of [16 / 9, 9 / 19.5]) { let was = look(0, wide), last = 0; for (const t of each(1 / 60, LENGTH + 6, 1 / 60)) { const l = look(t, wide); expect(turn(was.f, l.f)).toBeLessThan(1.25); expect(turn(was.up, l.up)).toBeLessThan(1.3); const speed = turn(was.f, l.f); expect(Math.abs(speed - last)).toBeLessThan(0.35); last = speed; expect(Math.abs(dot(l.f, l.up))).toBeLessThan(1e-6); expect(size(l.right)).toBeCloseTo(1); was = l; } }
  });
  it('keeps what stands far away where it was when one way of measuring hands over to the next', () => {
    for (const t of [11.2, 11.3, 11.6, 21.9, 22, 30.4]) { const a = look(t - 1e-4), b = look(t + 1e-4); expect(turn(a.f, b.f)).toBeLessThan(0.1); expect(turn(unit(a.sun), unit(b.sun))).toBeLessThan(0.25); expect(size(a.sun) / size(b.sun)).toBeCloseTo(1, 1); expect(turn(unit(a.isle), unit(b.isle))).toBeLessThan(0.5); }
  });
  it('starts as the sunrise ends: the Sun just over the edge of the Earth, a little below the middle', () => {
    for (const wide of [16 / 9, 9 / 19.5]) { const l = look(0, wide), s = onScreen(l, l.sun); expect(s.ahead).toBe(true); expect(Math.abs(s.x)).toBeLessThan(0.02); expect(s.y).toBeCloseTo(-0.19, 1); const edge = Math.asin(1 / size(l.earth)) * 180 / Math.PI; expect(turn(unit(l.sun), unit(l.earth)) - edge).toBeGreaterThan(0.1); expect(turn(unit(l.sun), unit(l.earth)) - edge).toBeLessThan(1.5); }
  });
  it('keeps to the real distances', () => { expect(MOON.far * EARTH / LIGHT).toBeCloseTo(1.3, 1); expect(SATURN.far * EARTH / LIGHT / 60).toBeCloseTo(80, 0); });
  it('comes close to the Moon and to Saturn, and never into them or into the rings', () => {
    let moon = 99, sat = 99, through = 0, was = 0; for (const t of each(0, 21.8, 0.02)) { const l = look(t); expect(size(l.earth)).toBeGreaterThan(1.15); moon = Math.min(moon, size(l.moon)); if (t > 11.3) { sat = Math.min(sat, size(l.ringed)); const side = dot(l.ringed, RING_POLE); if (was && side * was < 0) { through++; expect(size(l.ringed)).toBeGreaterThan(2.36); expect(size(l.ringed)).toBeLessThan(4); } was = side; } }
    expect(moon).toBeGreaterThan(MOON.r * 1.4); expect(moon).toBeLessThan(MOON.r * 2.6); expect(sat).toBeGreaterThan(1.45); expect(sat).toBeLessThan(2.4); expect(through).toBe(1);
  });
  it('lets Saturn cover the Sun, and stays there for a while', () => { let dark = 0; for (const t of each(17, 21, 0.02)) { const l = look(t), to = unit(l.sun), b = dot(l.ringed, to), off = Math.sqrt(size(l.ringed) ** 2 - b * b); if (off < 0.9) dark += 0.02; } expect(dark).toBeGreaterThan(1.8); });
  it('always shows something, and no two pictures stand in for each other', () => { for (const t of each(0, LENGTH, 0.05)) { const p = look(t).part; expect(Math.max(p.home, p.ring, p.isle, p.hole, t > 21.8 && t < 23.6 ? 1 : 0)).toBeGreaterThan(0.45); for (const v of Object.values(p)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); } } });
  it('names a thing only while it can be seen, in few words, one at a time and long enough to read', () => {
    WORDS.forEach((w, i) => { expect(w.till - w.at).toBeGreaterThan(2.5); expect((w.name + ' ' + w.note).split(' ').length).toBeLessThanOrEqual(12); expect(w.name + w.note).not.toMatch(/[–—]/); if (i) expect(w.at).toBeGreaterThan(WORDS[i - 1].till); });
    expect(words(1).see).toBe(0); expect(words(8.4)).toEqual({ i: 0, see: 1 });
    for (const wide of [16 / 9, 9 / 19.5]) { for (const t of each(7.8, 8.9, 0.1)) { const l = look(t, wide), m = onScreen(l, l.moon), e = onScreen(l, l.earth), r = MOON.r / size(l.moon) / l.tan[0]; expect(m.ahead || r > 1).toBe(true); expect(Math.abs(e.x)).toBeLessThan(0.9); expect(Math.abs(e.y)).toBeLessThan(0.9); } for (const t of each(17.2, 19.8, 0.1)) { const l = look(t, wide), p = onScreen(l, unit(l.ringed).map(x => -x) as V3); expect(p.ahead).toBe(true); expect(Math.abs(p.x)).toBeLessThan(0.8); expect(Math.abs(p.y)).toBeLessThan(0.9); } }
  });
  it('is seen whole the first time, and only fills the wait after that', () => { expect(mayEnd(20, true, false)).toBe(false); expect(mayEnd(LENGTH, false, false)).toBe(false); expect(mayEnd(LENGTH, true, false)).toBe(true); expect(mayEnd(9.7, true, true)).toBe(true); expect(mayEnd(9.7, false, true)).toBe(false); expect(mayEnd(5, true, true)).toBe(false); });
  it('has music that grows towards the galaxies and falls silent before the black hole', () => { expect(swell(30)).toBeGreaterThan(swell(5) + 0.5); expect(swell(36)).toBeLessThan(0.5); for (const p of PASS) expect(p.at + p.long).toBeLessThan(LENGTH); });
});
