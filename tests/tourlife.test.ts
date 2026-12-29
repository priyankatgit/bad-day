import { describe, expect, it } from 'vitest';
import { ageText, barsOf, CHAPTERS, fateOf, FATES, GAS, heatText, lastOf, lensAt, lineAt, LINES, longOf, nameOf, PLAN, starAt, startOf, tintOf, track, WORLD, type Chapter, type Fate, dialsOf } from '../src/tour/life';
import { clean } from '../src/tour/map';
import { BAR } from '../src/tour/theme';

const every = (f: Fate, step = 0.05) => Array.from({ length: Math.floor(longOf(f) / step) + 1 }, (_, i) => i * step), all = FATES as readonly Fate[];
describe('how much gas decides everything', () => {
  it('small ones last, middling ones end as a white dwarf, heavy ones blow up', () => { expect(fateOf(0.1)).toBe('ember'); expect(fateOf(1)).toBe('dwarf'); expect(fateOf(7)).toBe('dwarf'); expect(fateOf(12)).toBe('pulsar'); expect(fateOf(40)).toBe('hole'); });
  it('begins with as much as our Sun, and every other choice leads to another end', () => { expect(GAS[0].mass).toBe(1); expect(new Set(GAS.map(g => fateOf(g.mass))).size).toBe(4); });
  it('the heavier, the shorter it lives', () => { const by = [...GAS].sort((a, b) => a.mass - b.mass).map(g => lastOf(g.mass)); for (let i = 1; i < by.length; i++) expect(by[i]).toBeLessThan(by[i - 1]); expect(lastOf(1)).toBeGreaterThan(9e9); expect(lastOf(1)).toBeLessThan(13e9); expect(lastOf(0.1)).toBeGreaterThan(5e12); expect(lastOf(40)).toBeLessThan(7e6); expect(lastOf(12)).toBeGreaterThan(1.2e7); expect(lastOf(12)).toBeLessThan(2.5e7); });
});
describe('one clock for the picture and the music', () => {
  it.each(all)('%s: is made of whole bars, two to three minutes of them', f => { for (const [, n] of PLAN[f]) expect(Number.isInteger(n) && n > 0).toBe(true); expect(longOf(f)).toBeCloseTo(barsOf(f) * BAR); expect(longOf(f)).toBeGreaterThan(110); expect(longOf(f)).toBeLessThan(170); });
  it.each(all)('%s: falls together, holds its breath, and lights up', f => { expect(PLAN[f].slice(0, 3).map(x => x[0])).toEqual(['fall', 'hush', 'light']); expect(PLAN[f].at(-1)![0]).toBe('rest'); });
  it('only the heavy ones blow up, and only after a moment of silence', () => { for (const f of all) { const c = PLAN[f].map(x => x[0]), i = c.indexOf('burst'); expect(i >= 0).toBe(f === 'pulsar' || f === 'hole'); if (i >= 0) expect(c[i - 1]).toBe('still'); } });
  it('knows where it is at every moment', () => { for (const f of all) { let was = -1; for (const t of every(f, 0.4)) { const s = starAt(f, t), i = PLAN[f].findIndex(x => x[0] === s.chapter); expect(i).toBeGreaterThanOrEqual(was); was = i; expect(s.k).toBeGreaterThanOrEqual(0); expect(s.k).toBeLessThanOrEqual(1); } expect(starAt(f, 1e5).chapter).toBe('rest'); expect(starAt(f, startOf(f, 'light') * BAR + 0.01).chapter).toBe('light'); } });
});
describe('what the star is like', () => {
  it.each(all)('%s: nothing jumps, but for the moments that are meant to', f => {
    let a = starAt(f, 0); const loud: Chapter[] = ['light', 'burst']; for (const t of every(f).slice(1)) { const b = starAt(f, t), fast = loud.includes(b.chapter) ? 12 : 1; for (const key of ['r', 'cloud', 'flat', 'core', 'disc', 'worlds', 'burn', 'inner', 'beams', 'sky', 'thin'] as const) expect(Math.abs(b[key] - a[key]), `${key} at ${t.toFixed(2)} in ${b.chapter}`).toBeLessThan(0.13 * fast); expect(b.years).toBeGreaterThanOrEqual(a.years); a = b; }
  });
  it('shines like the Sun when it is one', () => { const s = starAt('dwarf', (startOf('dwarf', 'shine') + 3) * BAR); expect(s.heat).toBeGreaterThan(5600); expect(s.heat).toBeLessThan(6000); expect(s.suns).toBeGreaterThan(0.85); expect(s.suns).toBeLessThan(1.3); expect(s.years).toBeGreaterThan(5e8); });
  it('swells to a red giant two hundred times as wide, and ends as small as the Earth', () => { const g = starAt('dwarf', (startOf('dwarf', 'shell') - 0.2) * BAR), e = starAt('dwarf', 1e4); expect(g.suns).toBeGreaterThan(150); expect(g.heat).toBeLessThan(3600); expect(e.suns).toBeLessThan(0.012); expect(e.suns).toBeGreaterThan(0.007); expect(g.r).toBeLessThan(WORLD.far - WORLD.r); });
  it('a heavy one is blue and then a red supergiant', () => { for (const f of ['pulsar', 'hole'] as const) { expect(starAt(f, (startOf(f, 'shine') + 2) * BAR).heat).toBeGreaterThan(24000); const s = starAt(f, (startOf(f, 'layers') + 1) * BAR); expect(s.heat).toBeLessThan(4000); expect(s.suns).toBeGreaterThan(500); } });
  it('a small one never swells, and outlives every other star in the sky', () => { let most = 0; for (const t of every('ember', 0.5)) if (t > startOf('ember', 'shine') * BAR) most = Math.max(most, starAt('ember', t).suns); expect(most).toBeLessThan(0.3); expect(starAt('ember', startOf('ember', 'shine') * BAR).sky).toBeGreaterThan(0.9); expect(starAt('ember', startOf('ember', 'fade') * BAR).sky).toBeLessThan(0.02); expect(starAt('ember', 1e4).years).toBeGreaterThan(5e12); });
  it('is dark before it lights up, and brightest just after', () => { for (const f of all) { const hush = starAt(f, (startOf(f, 'hush') + 0.9) * BAR), light = starAt(f, startOf(f, 'light') * BAR + 0.5); expect(hush.light).toBeLessThan(0.4); expect(light.flash).toBeGreaterThan(hush.flash); expect(light.light).toBeGreaterThan(1); } });
});
describe('the lens', () => {
  it.each(all)('%s: glides, and never flies into the star or the world', f => {
    for (const aspect of [0.56, 1, 1.78, 2.3]) { let a = lensAt(f, 0, aspect), v = [0, 0, 0]; for (const t of every(f).slice(1)) { const b = lensAt(f, t, aspect), s = starAt(f, t), d = Math.hypot(...b.eye); expect(d, `at ${t.toFixed(1)}`).toBeGreaterThan(s.r * 1.15); if (s.worlds > 0.01) expect(Math.hypot(b.eye[0] - WORLD.at[0], b.eye[1] - WORLD.at[1], b.eye[2] - WORLD.at[2]), `world at ${t.toFixed(1)}`).toBeGreaterThan(WORLD.r * 1.6); const n = b.eye.map((x, i) => (x - a.eye[i]) / 0.05); expect(Math.hypot(...n), `speed at ${t.toFixed(1)}`).toBeLessThan(6); if (t > 0.2) expect(Math.hypot(n[0] - v[0], n[1] - v[1], n[2] - v[2]), `jerk at ${t.toFixed(1)}`).toBeLessThan(0.3); v = n; a = b; } }
  });
  it('sees the Sun rise behind the world', () => { const t0 = (startOf('dwarf', 'shine') + 1.2) * BAR, hidden = (t: number) => { const { eye } = lensAt('dwarf', t, 1.78), d = Math.hypot(...eye), w = [WORLD.at[0] - eye[0], WORLD.at[1] - eye[1], WORLD.at[2] - eye[2]], l = Math.hypot(w[0], w[1], w[2]), c = -(w[0] * eye[0] + w[1] * eye[1] + w[2] * eye[2]) / l / d; return Math.asin(WORLD.r / l) - Math.acos(Math.min(1, c)) - Math.asin(starAt('dwarf', t).r / d); }; expect(hidden(t0)).toBeGreaterThan(0); expect(hidden((startOf('dwarf', 'shine') + 7) * BAR)).toBeLessThan(0); });
  it('its curves run through their points and never beyond them', () => { const c = track([[0, 1], [2, 5], [3, 5], [6, 0]]); expect(c(0)).toBe(1); expect(c(2)).toBe(5); expect(c(9)).toBe(0); expect(c(-3)).toBe(1); for (let x = 0; x < 6; x += 0.05) { expect(c(x)).toBeLessThanOrEqual(5.0001); expect(c(x)).toBeGreaterThanOrEqual(-0.0001); } expect(c(2.5)).toBeCloseTo(5); });
});
describe('the words', () => {
  it.each(all)('%s: are few, short, plain, and stay long enough to be read', f => { let end = -1; const list = LINES[f]; expect(list.length).toBeGreaterThan(4); expect(list.length).toBeLessThan(12); for (const l of list) { expect(clean(l.text), l.text).toBe(true); expect(l.text.length, l.text).toBeLessThanOrEqual(78); const from = (startOf(f, l.chapter) + l.bar) * BAR; expect(from, l.text).toBeGreaterThan(end + 0.8); end = from + l.long; expect(l.long, l.text).toBeGreaterThanOrEqual(Math.max(4.2, l.text.length / 12)); expect(lineAt(f, from + 0.1)).toBe(l.text); expect(lineAt(f, end + 0.1)).toBe(''); } });
  it('nobody speaks into the silence', () => { for (const f of all) for (const c of ['hush', 'still'] as const) if (PLAN[f].some(x => x[0] === c)) for (let i = 0; i < 10; i++) expect(lineAt(f, (startOf(f, c) + 0.1 + i * 0.09) * BAR)).toBe(''); });
  it('counts years the way people say them', () => { expect(ageText(0)).toBe('The first day'); expect(ageText(123456)).toBe('120,000 years'); expect(ageText(5e7)).toBe('50 million years'); expect(ageText(4.6e9)).toBe('4.6 billion years'); expect(ageText(6e12)).toBe('6 trillion years'); expect(ageText(9.96e8)).toBe('1 billion years'); });
  it('names heat as a person would', () => { expect(heatText(13)).toBe('-260 °C'); expect(heatText(5772)).toBe('5,500 °C'); expect(heatText(1e5)).toBe('100,000 °C'); });
  it('every chapter has a name that is short, or none', () => { for (const f of all) for (const c of CHAPTERS) { const n = nameOf(f, c); expect(n.length).toBeLessThan(24); expect(clean(n)).toBe(true); } expect(nameOf('pulsar', 'rest')).toBe('Neutron star'); expect(nameOf('hole', 'rest')).toBe('Black hole'); });
});
describe('the colour of heat', () => {
  it('goes from red over white to blue', () => { const [r1, , b1] = tintOf(3000), [r2, g2, b2] = tintOf(5800), [r3, , b3] = tintOf(30000); expect(r1 / b1).toBeGreaterThan(3); expect(r2).toBeGreaterThan(b2 * 0.95); expect(g2).toBeGreaterThan(0.7); expect(b3).toBeGreaterThan(r3 * 1.4); for (const k of [800, 3000, 9000, 1e5]) for (const c of tintOf(k)) { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThanOrEqual(1.0001); } });
});
describe('the numbers beside the picture', () => {
  const at = (f: Fate, c: Chapter, bar: number) => dialsOf(f, starAt(f, (startOf(f, c) + bar) * BAR)), names = (f: Fate, c: Chapter, bar: number) => at(f, c, bar).map(d => d[0]);
  it('are gone in the silence', () => { for (const f of FATES) expect(at(f, 'hush', 0.5)).toEqual([]); expect(at('pulsar', 'still', 0.5)).toEqual([]); expect(at('hole', 'still', 0.5)).toEqual([]); });
  it('say no width for a cloud that falls', () => { for (const f of FATES) expect(names(f, 'fall', 3)).toEqual(['Age', 'Heat']); });
  it('say only how old it is while a heavy star flies apart', () => { for (const f of ['pulsar', 'hole'] as Fate[]) { expect(names(f, 'burst', 2)).toEqual(['Age']); expect(names(f, 'shell', 2)).toEqual(['Age']); } });
  it('say what is left', () => { expect(at('pulsar', 'rest', 7)).toEqual([['Age', '18 million years'], ['Heat', '1,000,000 °C'], ['Width', '20 km']]); expect(at('hole', 'rest', 7)[1]).toEqual(['Light', 'None']); expect(at('dwarf', 'rest', 7)[2]).toEqual(['Width', 'Like the Earth']); });
});
