import { describe, expect, it } from 'vitest';
import { FIGURES } from '../src/tour/starlist';
import { apart, stand, sunAt } from '../src/tour/heavens';
import { colourOf, lightLine, NAMED, STARS } from '../src/tour/starry';
import { clockText, dateText, guess, HOME_KEY, HOMES, keepHome, readHome, seek } from '../src/tour/homes';
import { best, darkness, nightOf, ROWS, rowsOf, storyOf, whiteNight, grassSings } from '../src/tour/night';
import { KNOWN } from '../src/tour/birds';
import { clean } from '../src/tour/map';

const place = (name: string) => HOMES.find(h => h.name === name)!;
describe('the stars', () => {
  it('are all there: every one the bare eye can see', () => { expect(STARS.n).toBe(5080); expect(STARS.mag[0]).toBeCloseTo(-1.46, 1); for (let i = 1; i < STARS.n; i++) expect(STARS.mag[i]).toBeGreaterThanOrEqual(STARS.mag[i - 1]); expect(STARS.mag[STARS.n - 1]).toBeLessThan(6.05); });
  it('stand where the old list says', () => { for (const [name, h, dec] of KNOWN) { if (name.startsWith('Proxima')) continue; let near = 9; for (let i = 0; i < 400; i++) near = Math.min(near, apart(h * 15, dec, STARS.ra[i], STARS.dec[i])); expect(near, name).toBeLessThan(0.02); } });
  it('red ones are red and blue ones blue', () => { const r = colourOf(1.85), b = colourOf(-0.2), w = colourOf(0.6); expect(r[0]).toBeGreaterThan(r[2] * 1.5); expect(b[2]).toBeGreaterThan(b[0] * 1.2); expect(Math.abs(w[0] - w[2])).toBeLessThan(0.45); });
  it('have names, and every name belongs to a star', () => { expect(NAMED.length).toBeGreaterThan(22); expect(new Set(NAMED.map(n => n.id)).size).toBe(NAMED.length); for (const n of NAMED) { expect(clean(n.name + n.story), n.name).toBe(true); expect(n.story.length, n.name).toBeLessThan(125); if (n.soft) continue; let near = 9; for (let i = 0; i < 600; i++) near = Math.min(near, apart(n.ra, n.dec, STARS.ra[i], STARS.dec[i])); expect(near, n.name).toBeLessThan(0.06); } });
  it('tell when their light set out', () => { const s = (id: string) => NAMED.find(n => n.id === id)!; expect(lightLine(s('sirius'), 2026.99)).toBe('Its light set out in 2018.'); expect(lightLine(s('vega'), 2026.99)).toBe('Its light set out in 2001.'); expect(lightLine(s('rigel'), 2026.99)).toBe('Its light set out around the year 1170.'); expect(lightLine(s('andromeda'), 2026.99)).toBe(''); });
  it('make figures of short lines', () => { expect(FIGURES.length).toBeGreaterThan(35); for (const [name, chains] of FIGURES) for (const c of chains) for (let i = 1; i < c.length; i++) { const d = apart(STARS.ra[c[i]], STARS.dec[c[i]], STARS.ra[c[i - 1]], STARS.dec[c[i - 1]]); expect(d, name).toBeGreaterThan(0.1); expect(d, name).toBeLessThan(23); } });
});
describe('where you live', () => {
  it('knows many places, and each only once', () => { expect(HOMES.length).toBeGreaterThan(130); expect(new Set(HOMES.map(h => `${h.name}, ${h.land}`)).size).toBe(HOMES.length); expect(HOMES.filter(h => h.land === 'India').length).toBeGreaterThan(30); for (const h of HOMES) { expect(Math.abs(h.lat), h.name).toBeLessThan(72); expect(Math.abs(h.lon), h.name).toBeLessThanOrEqual(180); expect(() => new Intl.DateTimeFormat('en', { timeZone: h.zone }), h.name).not.toThrow(); } });
  it('its clock fits its place on the globe', () => { for (const h of HOMES) { const d = new Date('2026-12-29T00:00:00Z'), p = new Intl.DateTimeFormat('en-GB', { timeZone: h.zone, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(d), t = Number(p.find(x => x.type === 'hour')!.value) + Number(p.find(x => x.type === 'minute')!.value) / 60, off = ((t - h.lon / 15 + 36) % 24) - 12; expect(Math.abs(off), `${h.name} ${off}`).toBeLessThan(3.4); } });
  it('guesses from the clock of the device, and never asks where you are', () => { expect(guess('Asia/Kolkata', 330).land).toBe('India'); expect(guess('Asia/Calcutta', 330).land).toBe('India'); expect(guess('Europe/Berlin', 60).name).toBe('Berlin'); expect(guess('Nowhere/Land', -300).zone).toBeTruthy(); expect(guess(undefined, 330).land).toBe('India'); });
  it('finds a place by a few letters', () => { expect(seek('ahm')[0].name).toBe('Ahmedabad'); expect(seek('são')[0].name).toBe('São Paulo'); expect(seek('sao')[0].name).toBe('São Paulo'); expect(seek('india').every(h => h.land === 'India')).toBe(true); expect(seek('bombay')[0].name).toBe('Mumbai'); expect(seek('zzzz')).toEqual([]); });
  it('keeps it on the device', () => { const box = new Map<string, string>(), s = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v); } }; expect(readHome(s)).toBeNull(); keepHome(place('Pune'), s); expect(readHome(s)?.name).toBe('Pune'); box.set(HOME_KEY, 'rubbish'); expect(readHome(s)).toBeNull(); });
  it('writes the time as it is there', () => { const d = new Date('2026-12-29T15:00:00Z'); expect(clockText(d, place('Ahmedabad'))).toBe('20:30'); expect(clockText(d, place('London'))).toBe('15:00'); expect(dateText(new Date('2026-12-29T20:00:00Z'), place('Ahmedabad'))).toBe('30 December'); });
});
describe('the right night, at any hour', () => {
  const town = (name: string) => HOMES.find(h => h.name === name)!;
  it('never sends you back to an evening that is over', () => { for (const name of ['Ahmedabad', 'Sydney', 'London', 'Tromsø']) for (const day of [Date.UTC(2026, 11, 29), Date.UTC(2027, 5, 21)]) for (let h = 0; h < 48; h++) { const now = new Date(day + h * 36e5), n = nightOf(now, town(name)), at = `${name} ${now.toISOString()}`; expect(n.start.getTime(), at).toBeGreaterThanOrEqual(now.getTime() - 1); expect(n.start.getTime() - now.getTime(), at).toBeLessThan(26 * 36e5); expect(n.start.getTime(), at).toBeLessThanOrEqual(n.to.getTime()); } });
});
describe('the far north', () => {
  it('hears the grass sing where the night is mild, and never in the snow', () => { const dec = new Date('2026-12-29T18:00:00Z'), july = new Date('2027-07-10T18:00:00Z'); expect(grassSings(9, dec)).toBeGreaterThan(0.9); expect(grassSings(23, dec)).toBeGreaterThan(0.2); expect(grassSings(69.6, dec)).toBe(0); expect(grassSings(51.5, dec)).toBe(0); expect(grassSings(51.5, july)).toBeGreaterThan(0.7); expect(grassSings(-33.9, july)).toBeLessThan(0.1); expect(grassSings(-33.9, dec)).toBeGreaterThan(0.9); });
  const north = HOMES.find(h => h.name === 'Tromsø')!, west = HOMES.find(h => h.name === 'Ahmedabad')!;
  it('knows where the Sun does not set', () => { const june = new Date('2027-06-21T18:00:00Z'), dec = new Date('2026-12-29T18:00:00Z'); expect(whiteNight(nightOf(june, north), north)).toBe(true); expect(whiteNight(nightOf(dec, north), north)).toBe(false); expect(whiteNight(nightOf(june, west), west)).toBe(false); });
});
describe('the night', () => {
  const home = place('Ahmedabad'), H = 36e5;
  it('goes from sunset to sunrise', () => { const n = nightOf(new Date('2026-12-29T08:00:00Z'), home); /* About 18:04 to 07:20 there */ expect(clockText(n.down, home)).toMatch(/^18:0/); expect(clockText(n.up, home)).toMatch(/^07:[12]/); expect(n.from.getTime()).toBeLessThan(n.down.getTime()); expect(n.to.getTime()).toBeGreaterThan(n.up.getTime()); });
  it('is this night, if it is night now', () => { const now = new Date('2026-12-29T21:00:00Z'), n = nightOf(now, home); expect(n.from.getTime()).toBeLessThan(now.getTime()); expect(n.to.getTime()).toBeGreaterThan(now.getTime()); expect(n.start.getTime()).toBe(now.getTime()); expect(n.now).toBe(true); });
  it('begins in the blue hour, if it is day now', () => { const n = nightOf(new Date('2026-12-29T08:00:00Z'), home), up = stand(sunAt(n.start), n.start, home.lat, home.lon).up; expect(n.now).toBe(false); expect(up).toBeLessThan(-5); expect(up).toBeGreaterThan(-11); });
  it('works where the Sun does not set, or does not rise', () => { for (const d of ['2026-06-21T12:00:00Z', '2026-12-21T12:00:00Z']) for (const h of HOMES.filter(h => Math.abs(h.lat) > 59)) { const n = nightOf(new Date(d), h); expect(n.to.getTime() - n.from.getTime(), h.name).toBeGreaterThan(3 * H); expect(n.to.getTime() - n.from.getTime(), h.name).toBeLessThan(25 * H); expect(n.start.getTime()).toBeGreaterThanOrEqual(n.from.getTime()); expect(n.start.getTime()).toBeLessThanOrEqual(n.to.getTime()); } });
  it('for every home, all year round', () => { for (const h of HOMES.filter((_, i) => i % 9 === 0)) for (let m = 0; m < 12; m += 1) { const now = new Date(Date.UTC(2027, m, 11, 5 + m)), n = nightOf(now, h); expect(n.to.getTime()).toBeGreaterThan(n.from.getTime() + 2 * H); expect(Math.abs(n.down.getTime() - now.getTime())).toBeLessThan(30 * H); } });
  it('says when each of them is up', () => {
    const n = nightOf(new Date('2026-12-29T08:00:00Z'), home), r = rowsOf(n, home), row = (id: string) => r.find(x => x.id === id)!; expect(r.map(x => x.id)).toEqual(ROWS);
    /* That winter: Saturn in the evening, Jupiter and Mars from late evening on, Venus before sunrise. */ expect(row('saturn').spans[0][0]).toBe(0); expect(row('saturn').spans[0][1]).toBeLessThan(0.6); expect(row('venus').spans[0][1]).toBe(1); expect(row('venus').spans[0][0]).toBeGreaterThan(0.6); expect(row('jupiter').spans[0][0]).toBeGreaterThan(0.1); expect(row('jupiter').spans[0][0]).toBeLessThan(0.4); expect(row('mars').spans.length).toBe(1);
    for (const x of r) for (const [a, b] of x.spans) { expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(1); expect(b).toBeGreaterThan(a); }
  });
  it('finds the best moment for each', () => { const n = nightOf(new Date('2026-12-29T08:00:00Z'), home); for (const id of ['venus', 'mars', 'jupiter', 'saturn', 'moon'] as const) { const t = best(id, n, home); expect(t, id).not.toBeNull(); const s = stand(sunAt(t!), t!, home.lat, home.lon).up; expect(s, id).toBeLessThan(-3); } });
  it('gets dark slowly', () => { expect(darkness(5)).toBe(0); expect(darkness(-20)).toBe(1); expect(darkness(-8)).toBeGreaterThan(0.2); expect(darkness(-8)).toBeLessThan(0.8); });
  it('tells what is true tonight', () => { const d = new Date('2026-12-29T18:30:00Z'); for (const id of ROWS) { const s = storyOf(id, d); expect(clean(s), id).toBe(true); expect(s.length, id).toBeLessThan(150); } expect(storyOf('jupiter', d)).toContain('693 million km'); expect(storyOf('jupiter', d)).toContain('39 min'); });
});
