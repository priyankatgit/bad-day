import { describe, expect, test } from 'vitest';
import { bearing, blip, centreFor, compassName, farDirection, FAR_SKY, galacticPole, LEVELS, levelAt, lightYears, onStrip, opened, outThere, riseTo, skyTo, spotOf, turnTo } from '../src/tour/birds';
import { longitude, placesFor, PLACES, REGIONS, type PlaceId, type RegionId, type V3 } from '../src/tour/map';
import { ahead } from '../src/tour/fly';

const D = Math.PI / 180, len = (v: readonly number[]) => Math.hypot(...v), day = new Date('2026-12-28T12:00:00Z');
describe('directions', () => {
  test('north is up on the map, east to the right', () => { expect(bearing([0, 0, 0], [0, 0, -10]).deg).toBeCloseTo(0); expect(bearing([0, 0, 0], [10, 0, 0]).deg).toBeCloseTo(90); expect(bearing([0, 0, 0], [0, 0, 10]).deg).toBeCloseTo(180); expect(bearing([0, 0, 0], [-10, 0, 0]).deg).toBeCloseTo(270); });
  test('up is counted from the plane of the planets', () => { expect(bearing([0, 0, 0], [0, 10, -10]).up).toBeCloseTo(45); expect(bearing([5, 5, 5], [5, -20, 5]).up).toBeCloseTo(-90); });
  test('the nose of the ship and the compass agree', () => { for (const yaw of [0.1, 1.3, 2.9, -2.2]) { const a = ahead(yaw, 0), b = bearing([0, 0, 0], a); expect(Math.cos(b.deg * D)).toBeCloseTo(Math.cos(yaw), 6); expect(Math.sin(b.deg * D)).toBeCloseTo(Math.sin(yaw), 6); } });
  test('eight names, each for an eighth of the round', () => { expect([0, 44, 90, 136, 180, 226, 270, 314, 359].map(compassName)).toEqual(['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north']); expect(compassName(-90)).toBe('west'); expect(compassName(725)).toBe('north'); });
  test('what the pilot should do, in words', () => { expect(turnTo(0, 0, { deg: 2, up: 1 })).toBe('Straight ahead'); expect(turnTo(0, 0, { deg: 80, up: 0 })).toBe('To your right'); expect(turnTo(0, 0, { deg: 280, up: 0 })).toBe('To your left'); expect(turnTo(0, 0, { deg: 180, up: 0 })).toBe('Behind you'); expect(turnTo(0, 0, { deg: 3, up: 60 })).toBe('Above you'); expect(turnTo(0, 0, { deg: 3, up: -60 })).toBe('Below you'); expect(turnTo(90 * D, 0, { deg: 90, up: 0 })).toBe('Straight ahead'); });
});
describe('the band of the compass', () => {
  test('ahead stands in the middle, and what is out of sight waits at the nearer end', () => { expect(onStrip(0, 0, 60).x).toBeCloseTo(0); expect(onStrip(0, 30, 60).x).toBeCloseTo(0.5); expect(onStrip(0, 330, 60).x).toBeCloseTo(-0.5); const r = onStrip(0, 120, 60), l = onStrip(0, 240, 60); expect([r.x, r.out, l.x, l.out]).toEqual([1, true, -1, true]); });
  test('it runs over north without a jump', () => { const a = onStrip(359 * D, 5, 60), b = onStrip(1 * D, 5, 60); expect(a.x - b.x).toBeCloseTo(2 / 60, 6); });
});
describe('the small round map', () => {
  test('heading up: what is in front stands above the middle', () => { const b = blip([0, 0, 0], 90 * D, [50, 0, 0], 300); expect(b.x).toBeCloseTo(0, 6); expect(b.y).toBeLessThan(-0.3); const right = blip([0, 0, 0], 90 * D, [0, 0, 50], 300); expect(right.x).toBeGreaterThan(0.3); });
  test('far things stay on the glass, and farther is never nearer to the middle', () => { let was = 0; for (const d of [2, 8, 30, 90, 280, 900, 1e5]) { const b = blip([0, 0, 0], 0, [0, 0, -d], 300), r = Math.hypot(b.x, b.y); expect(r).toBeGreaterThanOrEqual(was); expect(r).toBeLessThanOrEqual(1); was = r; } });
});
describe('where the other suns and galaxies really are', () => {
  test('the Sun passes the first point of the sky map in spring, so it is east', () => { const v = farDirection(0, 0); expect(v[0]).toBeCloseTo(1, 9); expect(v[1]).toBeCloseTo(0, 9); });
  test('the pole star stands 66.6 degrees over the plane of the planets', () => { const v = farDirection(2.5303, 89.264); expect(Math.asin(v[1]) / D).toBeGreaterThan(65.5); expect(Math.asin(v[1]) / D).toBeLessThan(67); });
  test('known places on the path of the Sun: Aldebaran at 70 degrees, Antares at 250', () => { const lon = (v: V3) => ((Math.atan2(-v[2], v[0]) / D) + 360) % 360; expect(lon(farDirection(4.5987, 16.509))).toBeCloseTo(69.8, 0); expect(lon(farDirection(16.4901, -26.432))).toBeCloseTo(249.8, 0); });
  test('a planet and a star use the same round: Saturn stands where the almanac puts it', () => { const s = placesFor('home', day).find(p => p.id === 'saturn')!, l = longitude('saturn', day); expect(((Math.atan2(-s.at[2], s.at[0]) / D) + 360) % 360).toBeCloseTo(l, 6); });
  test('every sun, wonder and galaxy of the tour has a true place in the sky', () => { for (const r of Object.keys(REGIONS) as RegionId[]) if (r !== 'home') { expect(FAR_SKY[r], r).toBeTruthy(); expect(len(farDirection(FAR_SKY[r]![0], FAR_SKY[r]![1]))).toBeCloseTo(1, 9); } });
  test('the disk of the Milky Way leans 60 degrees against our planets', () => { expect(Math.acos(galacticPole()[1]) / D).toBeCloseTo(60.2, 0); });
  test('light-years between two places are counted through space', () => { expect(lightYears('home', 'trappist')).toBeCloseTo(40.7, 0); expect(lightYears('home', 'home')).toBe(0); expect(lightYears('trappist', 'cancri')).toBeCloseTo(lightYears('cancri', 'trappist'), 6); expect(lightYears('trappist', 'cancri')).toBeGreaterThan(50); expect(lightYears('trappist', 'cancri')).toBeLessThanOrEqual(82); expect(Math.abs(lightYears('wasp', 'andromeda') / 2.5e6 - 1)).toBeLessThan(0.01); });
});
describe('one map from the ship to the last galaxy', () => {
  test('squeezed, but farther is always farther out', () => { let was = 0; for (const ly of [4.2, 41, 1300, 1560, 7000, 26000, 2.5e6, 28e6, 31e6, 500e6]) { const r = outThere(ly); expect(r).toBeGreaterThan(was); was = r; } expect(outThere(4.2)).toBeGreaterThan(900); });
  test('no other place stands inside our solar system', () => { for (const p of PLACES) { const s = spotOf(p.id, day); if (p.region !== 'home') expect(len(s), p.id).toBeGreaterThan(900); else expect(len(s), p.id).toBeLessThan(p.id === 'voyager' ? 600 : 300); } });
  test('five steps outwards, and each has its name', () => { expect(LEVELS.length).toBe(5); LEVELS.forEach((l, i) => { expect(levelAt(l.far)).toBe(i); if (i) expect(l.far).toBeGreaterThan(LEVELS[i - 1].far * 3); }); });
  test('close by the ship is the middle, from far away its star is, and from very far our own Sun', () => {
    const ship: V3 = [40, 2, -30], far = spotOf('amber', day), at: V3 = [far[0] + ship[0], far[1] + ship[1], far[2] + ship[2]]; expect(len(centreFor(ship, [0, 0, 0], 40).map((v, i) => v - ship[i]))).toBeLessThan(1); expect(len(centreFor(ship, [0, 0, 0], 700))).toBeLessThan(6);
    const c = centreFor(at, far, 700); expect(len(c.map((v, i) => v - far[i]))).toBeLessThan(6); expect(len(centreFor(at, far, 4e5))).toBeLessThan(len(far) * 0.1); });
  test('the lens leaves the ship softly and gets where it wants to', () => { const o: V3 = [30, 400, 200]; expect(len(riseTo(o, 0))).toBe(0); riseTo(o, 1).forEach((v, i) => expect(v).toBeCloseTo(o[i], 6)); let was = 0; for (let k = 0; k <= 1; k += 0.05) { const l = len(riseTo(o, k)); expect(l).toBeGreaterThanOrEqual(was); expect(l).toBeLessThan((was + 1) * 1.6); was = l; } });
  test('it opens wide enough to show the ship and where it goes', () => { const near = opened([44, 0, 0], [46, 0, 2]), out = opened([44, 0, 0], [-240, 2, 90]); expect(near).toBeGreaterThanOrEqual(200); expect(near).toBeLessThan(300); expect(out).toBeGreaterThan(400); expect(out).toBeLessThanOrEqual(900); expect(opened([44, 0, 0], null)).toBeGreaterThan(90); });
  test('the way to look from one place to another, across the whole map', () => { const v = skyTo('home', 'andromeda', day); expect(len(v)).toBeCloseTo(1, 9); const d = farDirection(FAR_SKY.andromeda![0], FAR_SKY.andromeda![1]); v.forEach((x, i) => expect(x).toBeCloseTo(d[i], 6)); const back = skyTo('trappist', 'home', day), out = skyTo('home', 'trappist', day); back.forEach((x, i) => expect(x).toBeCloseTo(-out[i], 6)); });
  test('no place is missing', () => { for (const p of PLACES) { const s = spotOf(p.id as PlaceId, day); expect(s.every(Number.isFinite), p.id).toBe(true); } });
});
import { LIGHT, LY, lyText, STEPS, tripText } from '../src/tour/map';
describe('how long the way takes', () => {
  test('light takes a year for a light-year', () => expect(tripText(LY * 41, LIGHT * 3600)).toBe('41 years'));
  test('in seconds, days, and more years than anybody has', () => { expect(tripText(LIGHT * 60, LIGHT * 3600)).toBe('60 seconds'); expect(tripText(LY * 41, 700000)).toBe('63,200 years'); expect(tripText(LY * 41, 28000)).toBe('1.6 million years'); expect(tripText(LY * 2.5e6, STEPS[2].kmh)).toBe('67 billion years'); expect(tripText(1e6, 0)).toContain('years'); });
  test('light-years as people say them', () => { expect(lyText(40.7)).toBe('41 light-years'); expect(lyText(1300)).toBe('1,300 light-years'); expect(lyText(2.5e6)).toBe('2.5 million light-years'); expect(lyText(31e6)).toBe('31 million light-years'); });
});
import { bringIn } from '../src/tour/birds';
describe('a chosen place comes into the picture', () => {
  const at = (deg: number, d: number): [number, number, number] => [Math.sin(deg * Math.PI / 180) * d, 0, -Math.cos(deg * Math.PI / 180) * d];
  test('what lies ahead and near changes nothing', () => expect(bringIn([0, 0, 0], at(10, 60), 0, 230)).toEqual({ turn: 0, far: 230 }));
  test('what lies behind the lens is turned to the front, the shorter way', () => { const a = bringIn([0, 0, 0], at(170, 60), 0, 230), b = bringIn([0, 0, 0], at(190, 60), 0, 230); expect(a.turn).toBeGreaterThan(1.5); expect(b.turn).toBeCloseTo(-a.turn, 5); });
  test('what is too far away makes the lens rise', () => { const a = bringIn([0, 0, 0], at(0, 400), 0, 230); expect(a.far).toBeGreaterThan(500); expect(a.turn).toBe(0); });
  test('the way round north does not matter', () => expect(Math.abs(bringIn([0, 0, 0], at(5, 60), 2 * Math.PI, 230).turn)).toBeLessThan(1e-6));
});
