import { describe, expect, it } from 'vitest';
import { AU, clean, kmTo, LIGHT, lightTime, longitude, placesFor, PLACES, REGIONS, regionOf, STEPS, stepNear, timeText, squeeze, unsqueeze, distanceText, speedText } from '../src/tour/map';
import { WORLD_IDS } from '../src/tour/worlds';

const DAY = new Date('2026-12-28T12:00:00Z'), len = (a: readonly number[], b: readonly number[] = [0, 0, 0]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
describe('the star map', () => {
  it('has a place for every world, and nothing is locked', () => { for (const id of WORLD_IDS) expect(PLACES.some(p => p.world === id), id).toBe(true); expect(PLACES.every(p => !('locked' in p))).toBe(true); });
  it('knows the Sun, the wormhole, the black hole, the Pillars and four galaxies', () => { for (const id of ['sun', 'wormhole', 'hole', 'pillars']) expect(PLACES.some(p => p.id === id), id).toBe(true); expect(new Set(PLACES.filter(p => p.group === 'galaxies').map(p => p.region)).size).toBe(4); });
  it('puts the Earth where it stands in late December: about 97 degrees round the Sun', () => { const l = longitude('earth', DAY); expect(Math.abs(l - 97)).toBeLessThan(3); });
  it('puts Mars and Jupiter in Leo or nearby at the end of 2026', () => { expect(longitude('jupiter', DAY)).toBeGreaterThan(125); expect(longitude('jupiter', DAY)).toBeLessThan(150); expect(longitude('mars', DAY)).toBeGreaterThan(110); expect(longitude('mars', DAY)).toBeLessThan(150); });
  it('keeps the true order from the Sun, and no two bodies touch', () => { const home = placesFor('home', DAY), sun = home.find(p => p.id === 'sun')!; const far = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].map(id => len(home.find(p => p.id === id)!.at)); for (let i = 1; i < far.length; i++) expect(far[i]).toBeGreaterThan(far[i - 1]); for (const a of home) for (const b of home) if (a !== b) expect(len(a.at, b.at), a.id + b.id).toBeGreaterThan((a.r + b.r) * 1.35); expect(sun.r).toBeGreaterThan(6); });
  it('the sizes keep their true order', () => { const r = (id: string) => PLACES.find(p => p.id === id)!.r; expect(r('jupiter')).toBeGreaterThan(r('saturn')); expect(r('saturn')).toBeGreaterThan(r('uranus')); expect(r('neptune')).toBeGreaterThan(r('earth')); expect(r('earth')).toBeGreaterThan(r('venus')); expect(r('venus')).toBeGreaterThan(r('mars')); expect(r('mars')).toBeGreaterThan(r('moon')); });
  it('squeezes and unsqueezes without losing anything', () => { for (const au of [0.387, 1, 5.2, 39.5]) expect(unsqueeze(squeeze(au))).toBeCloseTo(au, 6); });
  it('shows real distances: the Moon is 384,000 km from the Earth, the Sun 8 light minutes', () => { const home = placesFor('home', DAY), at = (id: string) => home.find(p => p.id === id)!; const e = at('earth'), m = at('moon'); expect(kmTo(e.at, m, home)).toBeGreaterThan(300000); expect(kmTo(e.at, m, home)).toBeLessThan(460000); const s = kmTo([e.at[0] + 0.01, e.at[1], e.at[2]], at('sun'), home); expect(s / AU).toBeGreaterThan(0.93); expect(s / AU).toBeLessThan(1.05); });
  it('counts down smoothly all the way to the ground', () => { const home = placesFor('home', DAY); for (const id of ['mars', 'saturn', 'moon', 'titan']) { const b = home.find(p => p.id === id)!; let last = Infinity; for (let i = 0; i <= 300; i++) { const d = b.r * 1.02 + 40 * (1 - i / 300) ** 3, p: [number, number, number] = [b.at[0], b.at[1] + d, b.at[2]], km = kmTo(p, b, home); expect(km, `${id} ${d}`).toBeLessThanOrEqual(last + 1e-6); expect(km).toBeGreaterThanOrEqual(0); last = km; } expect(last).toBeLessThan(b.km * 0.05); } });
  it('light needs 1.3 seconds from the Moon and 8 minutes 19 from the Sun', () => { expect(lightTime(384400)).toBeCloseTo(1.28, 1); expect(timeText(lightTime(AU))).toBe('8 min 19 s'); expect(timeText(lightTime(384400))).toBe('1.3 seconds'); expect(timeText(4.16 * 3600)).toBe('4 h 10 min'); });
  it('writes distances the way people say them', () => { expect(distanceText(384400)).toBe('384,000 km'); expect(distanceText(778.5e6)).toBe('779 million km'); expect(distanceText(5.9e9)).toBe('5.9 billion km'); expect(distanceText(120)).toBe('120 km'); });
});
describe('speed', () => {
  it('grows step by step, from holding still to far beyond light', () => { expect(STEPS[0].kmh).toBe(0); for (let i = 1; i < STEPS.length; i++) { expect(STEPS[i].kmh).toBeGreaterThan(STEPS[i - 1].kmh); expect(STEPS[i].units).toBeGreaterThan(STEPS[i - 1].units); } expect(STEPS.some(s => Math.abs(s.kmh / (LIGHT * 3600) - 1) < 0.001)).toBe(true); expect(STEPS.at(-1)!.kmh).toBeGreaterThan(LIGHT * 3600 * 100); });
  it('finds the step for any speed on screen', () => { STEPS.forEach((s, i) => expect(stepNear(s.units)).toBe(i)); });
  it('writes speeds plainly', () => { expect(speedText(28000)).toBe('28,000 km/h'); expect(speedText(LIGHT * 3600)).toBe('light speed'); expect(speedText(LIGHT * 360)).toBe('10% of light speed'); expect(speedText(LIGHT * 3600 * 1000)).toBe('1,000 × light speed'); });
});
describe('regions', () => {
  it('every place belongs to one, and each can be flown in', () => { for (const p of PLACES) expect(REGIONS[regionOf(p.id)], p.id).toBeTruthy(); });
  it('has short plain texts without long dashes', () => { for (const p of PLACES) { expect(clean(p.name + p.where + p.far)).toBe(true); expect(p.where.length).toBeLessThan(64); } });
});
