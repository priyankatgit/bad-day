import { describe, expect, it } from 'vitest';
import { apart, horizon, julian, moonAt, moonsOf, planetAt, POLES, rise, SEEN, sidereal, skyTurn, sunAt, toDate, type SkyBall } from '../src/tour/heavens';

/** What NASA's JPL Horizons says: right ascension and declination in degrees, seen from the middle of the Earth. */
const DAYS = [new Date('2024-06-15T03:00:00Z'), new Date('2026-12-29T15:00:00Z'), new Date('2031-03-07T20:00:00Z')];
const NASA: Record<string, [number, number][]> = {
  sun: [[84.02815, 23.32487], [278.60015, -23.20218], [348.0862, -5.1134]], moon: [[184.27282, -1.02759], [173.03697, 0.00907], [151.17185, 6.44884]],
  mercury: [[84.57678, 24.35765], [276.7315, -24.84741], [0.36828, 0.09516]], venus: [[87.12836, 23.76597], [229.61935, -14.79616], [18.1982, 7.37352]],
  mars: [[32.50396, 11.96315], [162.35329, 10.93652], [227.20419, -15.74998]], jupiter: [[62.85971, 20.38016], [149.12781, 13.52066], [266.46495, -22.85853]],
  saturn: [[350.87276, -6.01716], [8.54732, 1.00414], [61.34869, 19.07647]], uranus: [[52.65672, 18.74852], [60.33038, 20.49642], [77.90657, 23.07278]], neptune: [[0.36644, -1.22038], [2.10238, -0.59189], [11.69681, 3.39607]],
};
const ball = (id: string, d: Date): SkyBall => (id === 'sun' ? sunAt(d) : id === 'moon' ? moonAt(d) : planetAt(id as 'mars', d));
describe('where everything stands', () => {
  for (const id of Object.keys(NASA)) /* The simple paths of the far giants are off by up to a tenth of a degree: a fifth of the width of the Moon. */ it(`${id}, as NASA has it`, () => { DAYS.forEach((d, i) => { const b = ball(id, d), [ra, dec] = NASA[id][i]; expect(apart(b.ra, b.dec, ra, dec)).toBeLessThan(id === 'saturn' ? 0.1 : 0.05); }); });
  it('how far, how bright and how much of it is lit', () => {
    const d = DAYS[1], v = planetAt('venus', d), m = planetAt('mars', d), j = planetAt('jupiter', d), s = planetAt('saturn', d);
    expect(v.au).toBeCloseTo(0.63532, 3); expect(m.au).toBeCloseTo(0.93282, 3); expect(j.au).toBeCloseTo(4.63434, 2); expect(s.au).toBeCloseTo(9.3501, 2);
    expect(v.lit).toBeCloseTo(0.474, 2); expect(planetAt('mercury', DAYS[2]).lit).toBeCloseTo(0.844, 1); expect(planetAt('venus', DAYS[2]).lit).toBeCloseTo(0.836, 1);
    expect(v.size * 3600).toBeCloseTo(26.27, 0); expect(j.size * 3600).toBeCloseTo(42.5, 0);
    for (const [b, mag] of [[v, -4.59], [m, -0.143], [j, -2.39], [s, 0.72], [planetAt('uranus', d), 5.6], [planetAt('neptune', d), 7.8]] as const) expect(Math.abs(b.mag - mag)).toBeLessThan(0.25);
  });
  it('the Moon: its light and its distance', () => { [0.5865, 0.6245, 0.9786].forEach((k, i) => expect(moonAt(DAYS[i]).lit).toBeCloseTo(k, 2)); [0.00270001, 0.00252667, 0.00262214].forEach((k, i) => expect(Math.abs(moonAt(DAYS[i]).au / k - 1)).toBeLessThan(0.004)); expect(moonAt(DAYS[1]).size).toBeGreaterThan(0.48); expect(moonAt(DAYS[1]).size).toBeLessThan(0.57); });
  it('the Sun is on the lit side of every world', () => { const m = moonAt(DAYS[2]), s = sunAt(DAYS[2]); expect(Math.hypot(...m.sun)).toBeCloseTo(1, 6); /* Nearly full: the Sun shines from behind you. */ const away = m.at.map(v => -v); expect(m.sun[0] * away[0] + m.sun[1] * away[1] + m.sun[2] * away[2]).toBeGreaterThan(0.9); expect(s.lit).toBe(1); });
});
describe('the clock of the stars', () => {
  it('counts days as astronomers do', () => { expect(julian(new Date('2000-01-01T12:00:00Z'))).toBe(2451545); expect(julian(new Date('1987-04-10T00:00:00Z'))).toBe(2446895.5); });
  it('knows how far the Earth has turned', () => { /* Meeus, example 12.a and 12.b */ expect(sidereal(new Date('1987-04-10T00:00:00Z'), 0)).toBeCloseTo(197.693195, 3); expect(sidereal(new Date('1987-04-10T19:21:00Z'), 0)).toBeCloseTo(128.7378734, 3); });
  it('finds Venus from Washington', () => { /* Meeus, example 13.b */ const h = horizon(347.3193375, -6.719892, new Date('1987-04-10T19:21:00Z'), 38.921389, -77.065556, false); expect(h.up).toBeCloseTo(15.1249, 2); expect(h.round).toBeCloseTo(68.0337 + 180, 2); });
  it('carries the stars of the year 2000 to today', () => { /* Meeus, example 21.b */ const [ra, dec] = toDate(41.054063, 49.22775, new Date('2028-11-13T04:33:00Z')); expect(ra).toBeCloseTo(41.547214, 3); expect(dec).toBeCloseTo(49.348483, 3); });
  it('turns the whole sky the same way', () => {
    const d = DAYS[1], lat = 23, lon = 72.6, m = skyTurn(d, lat, lon), D = Math.PI / 180; for (const [ra, dec] of [[10, 20], [200, -50], [101.287, -16.716], [0, 90]]) { const v = [Math.cos(dec * D) * Math.cos(ra * D), Math.cos(dec * D) * Math.sin(ra * D), Math.sin(dec * D)], h = horizon(ra, dec, d, lat, lon, false), w = [Math.sin(h.round * D) * Math.cos(h.up * D), Math.sin(h.up * D), -Math.cos(h.round * D) * Math.cos(h.up * D)]; for (let i = 0; i < 3; i++) expect(m[i * 3] * v[0] + m[i * 3 + 1] * v[1] + m[i * 3 + 2] * v[2]).toBeCloseTo(w[i], 6); }
    /* The pole star stands as high as you live north. */ expect(horizon(37.95, 89.26, d, lat, lon, false).up).toBeGreaterThan(22); expect(horizon(37.95, 89.26, d, lat, lon, false).up).toBeLessThan(24);
  });
  it('lifts what stands low, as the air does', () => { const d = DAYS[1]; let low = 0; for (let h = 0; h < 24; h += 0.02) { const t = new Date(d.getTime() + h * 36e5), a = horizon(100, 10, t, 23, 72, false).up, b = horizon(100, 10, t, 23, 72).up; if (Math.abs(a) < 0.15) { low++; expect(b - a).toBeGreaterThan(0.4); expect(b - a).toBeLessThan(0.62); } if (a > 45) expect(b - a).toBeLessThan(0.02); } expect(low).toBeGreaterThan(0); });
});
describe('rising and setting', () => {
  const near = (a: Date | null, b: string, min = 4) => { expect(a).not.toBeNull(); expect(Math.abs(a!.getTime() - Date.parse(b)) / 6e4).toBeLessThan(min); };
  it('the Sun over Greenwich in March', () => { const r = rise(d => sunAt(d), new Date('2026-03-20T00:00:00Z'), 24, 51.4779, 0, -0.833); near(r.up, '2026-03-20T06:04:00Z'); near(r.down, '2026-03-20T18:14:00Z'); });
  it('says so when something stays up, or never comes', () => { const n = new Date('2026-06-21T00:00:00Z'); expect(rise(d => sunAt(d), n, 24, 80, 20)).toEqual({ up: null, down: null, always: true }); expect(rise(d => sunAt(d), new Date('2026-12-21T00:00:00Z'), 24, 80, 20)).toEqual({ up: null, down: null, always: false }); });
});
describe('what a telescope shows', () => {
  it('the four moons of Jupiter', () => { /* Meeus, example 44.a: 1992 December 16, 0h. In widths of half a Jupiter, positive to the west. */ const m = moonsOf(new Date('1992-12-16T00:00:00Z')); [-3.44, 7.44, 1.24, 7.08].forEach((x, i) => expect(m[i].west).toBeCloseTo(x, 1)); expect(m.map(q => q.name)).toEqual(['Io', 'Europa', 'Ganymede', 'Callisto']); for (const q of m) expect(Math.hypot(q.west, q.near)).toBeGreaterThan(5); });
  it('Saturn’s rings, as open as they are', () => { /* In 2025 they were edge on; by 2032 they are wide open. */ const tilt = (d: string) => { const s = planetAt('saturn', new Date(d)), D = Math.PI / 180, [a, b] = POLES.saturn, p = [Math.cos(b * D) * Math.cos(a * D), Math.cos(b * D) * Math.sin(a * D), Math.sin(b * D)]; return Math.asin(-(p[0] * s.at[0] + p[1] * s.at[1] + p[2] * s.at[2])) / D; }; expect(Math.abs(tilt('2025-03-23T12:00:00Z'))).toBeLessThan(0.8); expect(Math.abs(tilt('2032-06-01T00:00:00Z'))).toBeGreaterThan(24); expect(tilt('2017-10-15T00:00:00Z')).toBeCloseTo(27, 0); });
  it('names what the bare eye can find', () => { expect(SEEN).toEqual(['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']); });
});
