import { expect, test } from 'vitest';
import { BEAT, BOLTS, CUES, keepTime, LABELS, LAND, MOUTH, PUMP, SHOTS, shotAt, SLOW, slowed, startOf, STRIKES, TICKS, TOTAL, VOIDS, WAKE, type Cue, type ShotId } from '../src/cinema/timeline';

test('shots follow each other without gaps and last a film-trailer length', () => {
  let t = 0; for (const s of SHOTS) { expect(startOf(s.id)).toBeCloseTo(t); t += s.seconds; }
  expect(TOTAL).toBeCloseTo(t); expect(TOTAL).toBeGreaterThan(80); expect(TOTAL).toBeLessThan(200);
});
test('finds the shot and how far through it we are', () => {
  expect(shotAt(0)).toMatchObject({ id: 'earth', p: 0 });
  const w = startOf('wormhole'); expect(shotAt(w)!.id).toBe('wormhole'); expect(shotAt(w - 0.001)!.id).toBe('crew');
  expect(shotAt(TOTAL)).toBeNull(); expect(shotAt(TOTAL - 0.001)!.p).toBeGreaterThan(0.99);
});
test('labels and sound cues stay inside the film, in order', () => {
  for (const list of [LABELS, CUES]) for (let i = 0; i < list.length; i++) { expect(list[i].at).toBeGreaterThanOrEqual(i ? list[i - 1].at : 0); expect(list[i].at).toBeLessThan(TOTAL); }
});
test('every shot has sound', () => {
  for (const s of SHOTS) expect(CUES.some(c => c.at >= startOf(s.id) - 0.01 && c.at < startOf(s.id) + s.seconds), s.id).toBe(true);
});
const ROUTE = ['earth', 'moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'voyager', 'nebula', 'blackhole', 'milkyway', 'galaxies', 'fleet'];
test('the journey runs from Earth, past every planet, out of the galaxy, to the fleet', () => { expect(SHOTS.slice(0, ROUTE.length).map(s => s.id)).toEqual(ROUTE); });
test('every stop in space teaches one short fact, on screen long enough to read', () => {
  for (const name of ['EARTH', 'THE MOON', 'THE SUN', 'MERCURY', 'VENUS', 'MARS', 'JUPITER', 'SATURN', 'URANUS', 'NEPTUNE', 'VOYAGER 1', 'PILLARS OF CREATION', 'A BLACK HOLE', 'THE MILKY WAY', 'ANDROMEDA', 'WHIRLPOOL', 'SOMBRERO', 'CARTWHEEL']) {
    const l = LABELS.find(o => o.title === name); expect(l?.fact, name).toBeTruthy(); expect(l!.fact!.length, name).toBeLessThan(80); expect(l!.seconds, name).toBeGreaterThanOrEqual(3);
  }
});
test('no caption is cut off by the next one', () => { for (let i = 1; i < LABELS.length; i++) expect(LABELS[i].at).toBeGreaterThanOrEqual(LABELS[i - 1].at + LABELS[i - 1].seconds); });
test('the world slows down at the big moments and never runs backwards', () => {
  const rate = (t: number) => (slowed(t + 0.01) - slowed(t)) / 0.01;
  for (const s of SLOW) expect(rate((s.at + s.until) / 2)).toBeLessThan(0.4);
  expect(rate(1)).toBeCloseTo(1, 1); for (let t = 0; t < TOTAL; t += 0.05) expect(rate(t)).toBeGreaterThan(0.1);
});

const onBeat = (t: number, beat = BEAT) => Math.abs(t / beat - Math.round(t / beat)) < 1e-6;
const has = (cue: Cue, id: ShotId, t: number) => CUES.some(c => c.cue === cue && Math.abs(c.at - startOf(id) - t) < 1e-6);
test('every cut of the picture falls on the beat of the music', () => { for (const s of SHOTS) expect(onBeat(startOf(s.id)), s.id).toBe(true); });
test('the big moments on screen are the big moments in the sound', () => {
  expect(has('eye', 'crew', WAKE)).toBe(true); expect(has('enter', 'wormhole', MOUTH)).toBe(true); expect(has('pump', 'hero', PUMP)).toBe(true); expect(has('hit', 'hero', LAND)).toBe(true);
  for (const t of BOLTS) expect(has('bolt', 'arrival', t)).toBe(true);
  for (const t of STRIKES) { expect(has('strike', 'attack', t)).toBe(true); expect(onBeat(t, BEAT / 2), String(t)).toBe(true); }
});
test('the clock keeps the beat and slows down when the world does', () => {
  const near = (id: ShotId, a: number, b: number) => { const l = TICKS.filter(t => t >= startOf(id) + a && t < startOf(id) + b); return (l[l.length - 1] - l[0]) / (l.length - 1); };
  for (const t of TICKS) expect(onBeat(t)).toBe(true);
  expect(near('mercury', 0, 5)).toBeCloseTo(BEAT); expect(near('saturn', 4, 8)).toBeGreaterThan(BEAT * 2); expect(near('blackhole', 4, 9)).toBeGreaterThan(BEAT * 2);
});
test('true silence comes before the biggest moments', () => {
  for (const [id, t] of [['milkyway', 0], ['fleet', 0], ['crew', WAKE], ['wormhole', MOUTH], ['attack', 0]] as [ShotId, number][]) { const at = startOf(id) + t; expect(VOIDS.some(v => v < at && at - v <= 4.01), id).toBe(true); }
  for (const v of VOIDS) expect(TICKS.some(t => t > v && t < v + 0.2)).toBe(false);
});
test('the film follows the sound, even when the computer stutters, and never runs backwards', () => {
  let film = 0, sound = 0; for (let i = 0; i < 9000; i++) { const real = i % 397 === 0 ? 0.35 : 1 / 60; sound += real * 1.0004; const d = keepTime(film, sound, real); expect(d).toBeGreaterThanOrEqual(0); film += d; if (i > 60) expect(Math.abs(film - sound)).toBeLessThan(0.05); }
  expect(keepTime(5, null, 0.016)).toBeCloseTo(0.016); expect(keepTime(5, 5.0, 0.016)).toBeLessThan(0.02);
});
