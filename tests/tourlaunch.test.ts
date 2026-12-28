import { describe, expect, it } from 'vitest';
import { END, LINES, MARKS, OUT, altAt, climbAt, countText, gAt, kmhAt, lineAt, missionAt, noseAt, screenAt } from '../src/tour/liftoff';
import { clean } from '../src/tour/map';

const every = (f: (s: number) => void) => { for (let s = 0; s <= END; s += 0.25) f(s); };
describe('the way up', () => {
  it('keeps the real order and the real times of the mission', () => {
    expect(MARKS.ignition).toBeCloseTo(-6.36, 2); expect(MARKS.liftoff).toBe(0); expect(MARKS.maxq).toBe(72); expect(MARKS.boosters).toBe(129); expect(MARKS.cutoff).toBe(482); expect(MARKS.core).toBe(494);
    const order = Object.values(MARKS); expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  it('squeezes eight minutes into about a minute and a half, never backwards', () => {
    expect(END).toBeGreaterThan(70); expect(END).toBeLessThan(110); let last = -Infinity; every(s => { const m = missionAt(s); expect(m).toBeGreaterThan(last); last = m; });
    for (const m of Object.values(MARKS)) expect(missionAt(screenAt(m))).toBeCloseTo(m, 3);
  });
  it('stays on the pad until the boosters light, then only goes up and faster', () => {
    expect(altAt(-3)).toBe(0); expect(kmhAt(-3)).toBe(0); let a = 0, v = 0; for (let m = 0; m <= 482; m += 1) { expect(altAt(m)).toBeGreaterThanOrEqual(a); expect(kmhAt(m)).toBeGreaterThanOrEqual(v); a = altAt(m); v = kmhAt(m); }
    expect(altAt(7)).toBeGreaterThan(0.09); expect(kmhAt(56)).toBeGreaterThan(1050); expect(kmhAt(56)).toBeLessThan(1400); expect(altAt(129)).toBeGreaterThan(40); expect(altAt(129)).toBeLessThan(55); expect(kmhAt(482)).toBeGreaterThan(27000);
  });
  it('leans over from straight up to level', () => { expect(noseAt(0)).toBe(0); expect(noseAt(494)).toBeCloseTo(Math.PI / 2, 2); for (let m = 0; m < 494; m += 2) expect(noseAt(m + 2)).toBeGreaterThanOrEqual(noseAt(m)); });
  it('climbs out softly at the end, and stops where free flight takes over', () => { let last = 0; every(s => { const c = climbAt(s); expect(c).toBeGreaterThanOrEqual(last - 1e-9); last = c; }); expect(climbAt(END - 9.1)).toBe(0); expect(altAt(missionAt(END)) + climbAt(END)).toBeCloseTo(OUT, 6); expect(climbAt(END) - climbAt(END - 0.05)).toBeLessThan(1); });
  it('presses you into the seat, but never more than people can take, and lets go at the end', () => { every(s => { const g = gAt(missionAt(s)); expect(g).toBeGreaterThanOrEqual(0); expect(g).toBeLessThanOrEqual(4); }); expect(gAt(-5)).toBe(1); expect(gAt(520)).toBe(0); });
  it('speaks in short plain lines', () => { for (const l of LINES) { expect(clean(l.text)).toBe(true); expect(l.text.length).toBeLessThan(74); } expect(lineAt(MARKS.boosters + 1)).toMatch(/booster/i); for (let m = 140; m < 480; m += 5) expect(lineAt(m)).toBe(''); /* The long quiet way up needs no words. */ expect(countText(-6.4)).toBe('T minus 7'); expect(countText(131)).toBe('T plus 2:11'); });
});
