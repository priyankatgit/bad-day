import { describe, expect, it } from 'vitest';
import { barAt, createSink, depthOf, daylight, DEEP, END, lineAt, warmAt } from '../src/tour/deep';
import { clean } from '../src/tour/map';
import { WORLDS } from '../src/tour/worlds';

const giants = ['jupiter', 'saturn', 'uranus', 'neptune'] as const;
describe('the way down where there is no ground', () => {
  it('is open on the four giants of our Sun, and nowhere else', () => { expect(Object.keys(DEEP).sort()).toEqual([...giants].sort()); for (const id of giants) expect(WORLDS[id].ground).toBe(false); });
  it('agrees with the one probe that went there: about 23 times our air, near 130 km down, hotter than boiling water', () => { const w = WORLDS.jupiter, km = depthOf(w, END); expect(km).toBeGreaterThan(115); expect(km).toBeLessThan(145); const c = warmAt(w, km); expect(c).toBeGreaterThan(130); expect(c).toBeLessThan(175); });
  it('grows heavier and warmer all the way, and starts as the deck has it', () => { for (const id of giants) { const w = WORLDS[id]; expect(barAt(w, 0)).toBeCloseTo(w.bar, 5); expect(warmAt(w, 0)).toBeCloseTo(w.temp[0], 5); let b = 0, c = -400; for (let km = 0; km < depthOf(w, END); km += 4) { expect(barAt(w, km)).toBeGreaterThan(b); expect(warmAt(w, km)).toBeGreaterThan(c); b = barAt(w, km); c = warmAt(w, km); expect(depthOf(w, b)).toBeCloseTo(km, 3); } } });
  it('takes the daylight away', () => { expect(daylight(1)).toBe(1); expect(daylight(5)).toBeLessThan(0.5); expect(daylight(END)).toBeLessThan(0.02); });
  it('goes down in about a minute, holds at the limit, and always comes up again', () => {
    for (const id of giants) { const s = createSink(WORLDS[id]); expect(s.deep).toBe(0); s.go(true); let t = 0, last = 0; while (s.deep < 1 && t < 200) { s.step(0.05); t += 0.05; expect(s.deep).toBeGreaterThanOrEqual(last); expect(s.deep - last).toBeLessThan(0.003); last = s.deep; } expect(t).toBeGreaterThan(45); expect(t).toBeLessThan(80); expect(s.bar).toBeCloseTo(END, 1); for (let i = 0; i < 400; i++) s.step(0.05); expect(s.deep).toBe(1); s.go(false); t = 0; while (s.deep > 0 && t < 200) { s.step(0.05); t += 0.05; } expect(t).toBeLessThan(26); expect(s.deep).toBe(0); }
  });
  it('can turn round halfway without a jerk', () => { const s = createSink(WORLDS.saturn); s.go(true); for (let i = 0; i < 300; i++) s.step(0.05); s.go(false); let a = s.deep, v = 0, first = true; for (let i = 0; i < 200; i++) { s.step(0.05); const n = s.deep - a; if (!first) expect(Math.abs(n - v)).toBeLessThan(0.0004); first = false; v = n; a = s.deep; } });
  it('says one thing at a time, plainly, with time to read it', () => { for (const id of giants) { const w = WORLDS[id], end = depthOf(w, END), l = DEEP[id]!; let last = -1; for (const [bar, text] of l.way) { const p = depthOf(w, bar) / end; expect(p - last).toBeGreaterThan(0.1); expect(p).toBeLessThan(0.93); last = p; expect(clean(text)).toBe(true); expect(text.length).toBeLessThan(74); expect(lineAt(w, bar + 0.02, true, 0)).toBe(text); } for (const text of l.end) { expect(clean(text)).toBe(true); expect(text.length).toBeLessThan(84); } expect(lineAt(w, END, true, 1)).toBe(l.end[0]); expect(lineAt(w, END, true, 99)).toBe(''); } });
});
