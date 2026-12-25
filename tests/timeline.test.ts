import { expect, test } from 'vitest';
import { CUES, LABELS, SHOTS, shotAt, startOf, TOTAL } from '../src/cinema/timeline';

test('shots follow each other without gaps and last a film-trailer length', () => {
  let t = 0; for (const s of SHOTS) { expect(startOf(s.id)).toBeCloseTo(t); t += s.seconds; }
  expect(TOTAL).toBeCloseTo(t); expect(TOTAL).toBeGreaterThan(80); expect(TOTAL).toBeLessThan(125);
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
