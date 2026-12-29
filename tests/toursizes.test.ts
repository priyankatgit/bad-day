import { describe, expect, it } from 'vitest';
import { hymn, silent } from '../src/tour/hymn';
import { clean } from '../src/tour/map';
import { offers } from '../src/tour/menu';
import { AU, BACK, BARS, dialsOf, EARTH, LONG, lineAt, moveOf, namedAt, nextAt, nowAt, paceAt, PLACES, restOf, ROW, STARTS, SUN, UP, viewAt, WAYS } from '../src/tour/sizes';
import { CORONA } from '../src/tour/star';
import { BAR } from '../src/tour/theme';
import { readFileSync } from 'node:fs';

const of = (id: string) => ROW.find(b => b.id === id)!;
describe('how big is it: the row', () => {
  it('begins with the Moon, and everything is larger than what came before', () => { expect(ROW[0].id).toBe('moon'); expect(ROW).toHaveLength(12); ROW.forEach((b, i) => { if (i) expect(b.km, b.id).toBeGreaterThan(ROW[i - 1].km); }); });
  it('says what is true', () => {
    expect(of('neptune').km / EARTH).toBeCloseTo(3.9, 1); expect(Math.round(of('jupiter').km / EARTH)).toBe(11); expect(Math.round(of('saturn').km / EARTH)).toBe(9); expect(Math.round(SUN / EARTH)).toBe(109); expect((SUN / EARTH) ** 3).toBeGreaterThan(1e6); expect(EARTH / of('moon').km).toBeCloseTo(3.67, 1); expect(of('trappist').km / of('jupiter').km).toBeLessThan(1.25);
    /* The Earth would be inside Betelgeuse, Jupiter inside the last one, but not inside Betelgeuse. */ expect(WAYS.earth).toBe(AU); expect(of('betelgeuse').km).toBeGreaterThan(WAYS.mars); expect(of('betelgeuse').km).toBeLessThan(WAYS.jupiter); expect(of('giant').km).toBeGreaterThan(WAYS.jupiter); expect(2 * Math.PI * of('giant').km / 900 / 24 / 365.25).toBeGreaterThan(800); expect(2 * Math.PI * of('giant').km / 900 / 24 / 365.25).toBeLessThan(860);
  });
  it('stands side by side: nothing touches, and the night between two is never wider than the smaller one asks for', () => { for (let i = 1; i < ROW.length; i++) { const a = ROW[i - 1], b = ROW[i], gap = PLACES[i] - (b.reach ?? b.km) - PLACES[i - 1] - (a.reach ?? a.km); expect(gap, b.id).toBeGreaterThan(0); expect(gap, b.id).toBeLessThanOrEqual(2.21 * (a.reach ?? a.km)); } expect(PLACES[1]).toBe(0); });
  it('is short and plain', () => { for (const b of ROW) { expect(b.name.length).toBeLessThanOrEqual(12); expect(b.sub.length, b.sub).toBeLessThanOrEqual(46); expect((b.line ?? '').length, b.line).toBeLessThanOrEqual(92); expect(clean(`${b.name}${b.sub}${b.line ?? ''}`)).toBe(true); } });
});
for (const upright of [false, true]) describe(`the lens, ${upright ? 'upright' : 'wide'}`, () => {
  const wide = upright ? 1 / 0.56 : 1.7;
  it('only ever moves back until the last one, without a jump', () => { let was = viewAt(0, upright); for (let t = 0.05; t < UP * BAR; t += 0.05) { const v = viewAt(t, upright), step = v.half / was.half; expect(step, `${t}`).toBeGreaterThan(0.9999); expect(step, `${t}`).toBeLessThan(1.3); expect(Math.abs(v.at - was.at) / v.half, `${t}`).toBeLessThan(0.3); was = v; } });
  it('shows each one whole once it is there, and what came before beside it', () => { ROW.forEach((b, i) => { const v = viewAt(STARTS[i] * BAR + moveOf(i) + 0.1, upright), x = (PLACES[i] - v.at) / v.half, R = b.km / v.half; expect(R, b.id).toBeGreaterThan(0.36); expect(R, b.id).toBeLessThan(upright ? 0.76 : 0.62); expect(x + (b.reach ?? b.km) / v.half, b.id).toBeLessThan(wide); if (i) expect((PLACES[i - 1] - v.at) / v.half, b.id).toBeGreaterThan(-wide); expect(restOf(i, upright).half).toBeGreaterThan(0); }); });
  it('lets no name wait longer than its turn, and comes home to the Earth in silence', () => { ROW.forEach((b, i) => expect(namedAt(i) + 3.4, b.id).toBeLessThan(b.bars * BAR + 0.01)); const v = viewAt(LONG, upright); expect(v.at).toBe(0); expect(EARTH / v.half).toBeGreaterThan(0.2); expect(EARTH / v.half).toBeLessThan(0.5); expect(paceAt((UP + BACK / 2) * BAR, upright)).toBeGreaterThan(paceAt((STARTS[8] - 0.2) * BAR, upright)); });
});
describe('its clock and its words', () => {
  it('goes on to the next one at a press, and from the last one home', () => { for (let i = 0; i < ROW.length - 1; i++) { const n = nowAt(nextAt(STARTS[i] * BAR + 1) + 1e-3); expect(n.part).toBe('up'); expect(n.i).toBe(i + 1); } expect(nextAt((UP - 1) * BAR)).toBeGreaterThan((UP - 1) * BAR); });
  it('tells how wide each one is', () => { expect(dialsOf(1)).toEqual([['Across', '12,742 km']]); expect(dialsOf(0)[1][1]).toBe('0.3'); expect(dialsOf(6)).toEqual([['Across', '1.4 million km'], ['Earths across', '109']]); expect(dialsOf(11)).toEqual([['Across', '2.1 billion km'], ['Suns across', '1,500']]); });
  it('is silent on the way back, and ends with a word about us', () => { expect(lineAt((UP + 1) * BAR)).toBe(''); expect(lineAt((UP + BACK) * BAR + 2)).toBe('And this is us.'); });
});
it('lets the outer fire of a star begin at the edge it really has', () => { const s = readFileSync('src/tour/scale.ts', 'utf8'); expect(CORONA).toContain('void main(){ float q = length(vP);'); expect(s).toContain('fragmentShader: FIRE'); expect(s).not.toContain('fragmentShader: CORONA'); });
describe('its music', () => {
  const h = hymn('size');
  it('has one bar of notes for every bar of the picture, and none on the way back', () => { expect(h).toHaveLength(BARS); for (let i = 0; i < UP; i++) expect(h[i].length, `${i}`).toBeGreaterThan(0); for (let i = UP; i < UP + BACK; i++) expect(h[i]).toEqual([]); expect(silent('size', (UP + 1) * BAR)).toBe(true); expect(silent('size', 1)).toBe(false); });
  it('grows with what you see', () => { const loud = (i: number) => h[i].reduce((s, n) => s + n.peak, 0); expect(loud(STARTS[6])).toBeGreaterThan(loud(1)); expect(loud(UP - 2)).toBeGreaterThan(1.5 * loud(STARTS[3])); expect(loud(BARS - 1)).toBeLessThan(loud(1) * 2); });
});
it('is in the menu, everywhere but in itself', () => { const at = (stage: string, sizing = false) => offers({ stage, telling: sizing ? 'size' : 'life', place: null, act: '', also: '', leaning: false, high: false, film: true, home: false }).map(o => o.id); for (const s of ['pad', 'space', 'visit', 'dive', 'tonight']) expect(at(s), s).toContain('size'); expect(at('star')).toContain('size'); expect(at('star')).not.toContain('life'); expect(at('star', true)).not.toContain('size'); expect(at('star', true)).toContain('life'); });
