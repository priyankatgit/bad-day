import { describe, expect, it } from 'vitest';
import { BODY, createFloat, follow, gap, groundAt, LINE, wayThrough, type P3 } from '../src/tour/eva';
import { storiesOf } from '../src/tour/log';
import { HATCH, STATION } from '../src/tour/outpost';
import { INSIDE } from '../src/tour/rooms';
import { below, BAG, OUTSIDE, ROLL, ROUND, seesIt } from '../src/tour/outing';
import { TALES } from '../src/tour/tales';

const far = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), DAY = new Date('2026-12-29T12:00:00Z');
describe('what there is to see outside', () => {
  it('every story is short, plain and told once', () => { expect(new Set(OUTSIDE.map(s => s.id)).size).toBe(OUTSIDE.length); expect(OUTSIDE.length).toBeGreaterThanOrEqual(6); for (const s of OUTSIDE) { expect(s.story.length, s.id).toBeLessThan(150); expect(s.story, s.id).not.toMatch(/[\u2013\u2014!]/); expect(s.name.length, s.id).toBeLessThan(26); } });
  it('they stand in the logbook with the other stories of the station', () => { const ids = storiesOf('station', DAY).map(s => s.id); expect(ids).toEqual([...TALES.station!, ...OUTSIDE, ...INSIDE].map(s => s.id)); });
  it('you can fly up to each of them on the line, and see it from there', () => { for (const s of OUTSIDE) { expect(gap(s.stand, STATION).d, s.id).toBeGreaterThan(BODY); expect(far(s.stand, HATCH), s.id).toBeLessThan(LINE - 3); expect(far(s.stand, s.at) - s.size, s.id).toBeLessThan(s.near); expect(seesIt(s.stand, s, STATION), s.id).toBe(true); } });
  it('a wall in between hides it', () => { const c = OUTSIDE.find(s => s.id === 'cupola')!; expect(seesIt([0, 6, -5.6], c, STATION)).toBe(false); expect(seesIt([0, -16, -5.6], c, STATION)).toBe(true); });
  it('the bag floats free, close to the first steps', () => { expect(gap(BAG, STATION).d).toBeGreaterThan(1.5); expect(far(BAG, HATCH)).toBeLessThan(32); expect(far(BAG, HATCH)).toBeGreaterThan(8); });
  it('the wing has room to roll out', () => { for (let z = 0; z <= ROLL.long; z += 1) expect(gap([ROLL.at[0], ROLL.at[1] + 0.4, ROLL.at[2] + z], STATION).d).toBeGreaterThan(0.05); });
});
describe('leaning back', () => {
  it('the pack takes you round the station and home again, in about two minutes, and never through a wall', () => {
    const f = createFloat(STATION, HATCH); let t = 0, deep = 9; for (const stop of [...ROUND, { p: HATCH, stay: 0 }]) { const way = wayThrough(f.me.p, stop.p, STATION); let n = 0; while (!follow(f, way, 1 / 30) && n++ < 30 * 60) { t += 1 / 30; deep = Math.min(deep, gap(f.me.p, STATION).d); } expect(far(f.me.p, stop.p)).toBeLessThan(1.2); t += stop.stay; }
    expect(deep).toBeGreaterThan(BODY - 0.05); expect(t).toBeGreaterThan(60); expect(t).toBeLessThan(170);
  });
});
describe('what lies below', () => {
  it('names the sea and the land you fly over', () => { expect(below(-1, 57)).toBe('Indian Ocean'); expect(below(13, 77)).toBe('India'); expect(below(23, 79)).toBe('India'); expect(below(33, 84)).toBe('The Himalaya and Tibet'); expect(below(0, -30)).toBe('The Atlantic'); expect(below(0, -150)).toBe('The Pacific'); });
  it('on the way from the first steps on there is the ocean, then India, then the mountains', () => { const seen: string[] = []; for (let t = 0; t < 260; t += 2) { const g = groundAt(t), b = below(g.lat, g.lon); if (seen[seen.length - 1] !== b) seen.push(b); } expect(seen.slice(0, 3)).toEqual(['Indian Ocean', 'India', 'The Himalaya and Tibet']); });
});
