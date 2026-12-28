import { describe, expect, it } from 'vitest';
import { BAR, CHORDS, createTheme, TUNE } from '../src/tour/theme';

const seeded = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, SCALE = new Set([2, 4, 5, 7, 9, 10, 0, 1]);
const bars = (n: number, heat: number, seed = 7) => { const t = createTheme(seeded(seed)); return Array.from({ length: n }, () => t.bar(heat)); };
describe('the music of the tour', () => {
  it('stays in its key, and its tune fits the chords it stands on', () => { for (const b of bars(64, 1)) for (const n of b) expect(SCALE.has(n.note % 12)).toBe(true); expect(TUNE.length).toBe(CHORDS.length); });
  it('grows with the speed: more notes and louder', () => { const sum = (h: number) => bars(24, h).flat().reduce((a, n) => a + n.peak * n.len, 0), count = (h: number) => bars(24, h).flat().length; expect(count(0.5)).toBeGreaterThan(count(0.2)); expect(count(1)).toBeGreaterThan(count(0.5) * 1.3); expect(sum(1)).toBeGreaterThan(sum(0.3) * 1.5); });
  it('has no clock in it: at rest no note comes back at even steps', () => { const at = bars(40, 0.05).flatMap((b, i) => b.map(n => i * BAR + n.at)).sort((a, b) => a - b), gaps = at.slice(1).map((x, i) => x - at[i]).filter(g => g > 0.05); let run = 1, most = 1; for (let i = 1; i < gaps.length; i++) { run = Math.abs(gaps[i] - gaps[i - 1]) < 0.02 && gaps[i] < 2 ? run + 1 : 1; most = Math.max(most, run); } expect(most).toBeLessThan(4); });
  it('leaves long silences when nothing happens', () => { const b = bars(80, 0.08), quiet = b.filter(x => !x.length).length; expect(quiet).toBeGreaterThan(20); expect(quiet).toBeLessThan(70); });
  it('does not play the same running figure twice in a row', () => { const run = bars(40, 0.9).map(b => b.filter(n => n.run).map(n => n.note % 12).join()); for (let i = 1; i < run.length; i++) expect(run[i] === run[i - 1] && run[i] !== '').toBe(false); });
  it('keeps every note inside its reach', () => { for (const b of bars(60, 0.95)) for (const n of b) { expect(n.at).toBeGreaterThanOrEqual(0); expect(n.at).toBeLessThan(BAR); expect(n.note).toBeGreaterThan(20); expect(n.note).toBeLessThan(100); expect(n.peak).toBeLessThanOrEqual(0.6); } });
});
