import { expect, test } from 'vitest';
import { BANK, RATE, render, type SoundId } from '../src/audio/foundry';

const peak = (a: Float32Array) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const loud = (a: Float32Array, from: number, to: number) => { let s = 0; const i0 = Math.floor(from * RATE), i1 = Math.min(a.length, Math.floor(to * RATE)); for (let i = i0; i < i1; i++) s += a[i] * a[i]; return Math.sqrt(s / Math.max(1, i1 - i0)); };
/** Share of the loudness below 160 Hz. */
const bass = (a: Float32Array) => { const k = 1 - Math.exp(-2 * Math.PI * 160 / RATE); let y = 0, z = 0, lo = 0, all = 0; for (const v of a) { y += k * (v - y); z += k * (y - z); lo += z * z; all += v * v; } return lo / all; };

test('every sound is clean: loud enough, never clipped, ends in silence', () => {
  for (const id of Object.keys(BANK) as SoundId[]) for (let i = 0; i < BANK[id].takes; i++) {
    const a = render(id, i); expect(a.every(Number.isFinite), id).toBe(true); expect(peak(a), id).toBeGreaterThan(0.5); expect(peak(a), id).toBeLessThanOrEqual(1);
    expect(loud(a, a.length / RATE - 0.01, a.length / RATE), id).toBeLessThan(0.01);
  }
}, 60000);
test('gunshots crack at once, then thump, then ring out over the city', () => {
  for (const id of ['shotgun', 'minigun', 'sniper'] as const) { const a = render(id, 0); expect(peak(a.subarray(0, RATE * 0.012)), id).toBeGreaterThan(0.6); expect(bass(a), id).toBeGreaterThan(0.12); }
  const s = render('sniper', 0); expect(loud(s, 0, 0.05)).toBeGreaterThan(loud(s, 0.5, 0.7) * 4); expect(loud(s, 0.5, 0.9)).toBeGreaterThan(0.004);
});
test('repeated sounds have several takes that really differ', () => {
  for (const id of ['shotgun', 'minigun', 'flesh', 'explosion'] as const) {
    expect(BANK[id].takes, id).toBeGreaterThanOrEqual(3); const a = render(id, 0), b = render(id, 1); let same = 0, e = 0; for (let i = 0; i < Math.min(a.length, b.length); i++) { same += a[i] * b[i]; e += a[i] * a[i]; } expect(Math.abs(same / e), id).toBeLessThan(0.9);
  }
});
test('the same take always comes out the same', () => { expect(render('shotgun', 1)).toEqual(render('shotgun', 1)); });
test('the stolen ship: its lance cracks at once and is gone, breath is soft air, glass only creaks', () => {
  const l = render('lance', 0); expect(peak(l.subarray(0, RATE * 0.02))).toBeGreaterThan(0.5); expect(loud(l, 0, 0.05)).toBeGreaterThan(loud(l, 0.2, 0.3) * 6); expect(bass(l)).toBeGreaterThan(0.08);
  const b = render('breath', 0); expect(peak(b.subarray(0, RATE * 0.02))).toBeLessThan(0.2); expect(bass(b)).toBeLessThan(0.05); expect(loud(b, 0.3, 0.6)).toBeGreaterThan(loud(b, 0, 0.1));
  expect(render('creak', 0)).not.toEqual(render('creak', 1));
});
test('the giant: steps you feel more than hear, a voice lower than any other, a stare that climbs, a strike you hear coming', () => {
  const t = render('tread', 0); expect(bass(t)).toBeGreaterThan(0.6); expect(loud(t, 1.5, 2.5)).toBeGreaterThan(0.01);
  const v = render('titan', 0); expect(v.length / RATE).toBeGreaterThan(4); expect(bass(v)).toBeGreaterThan(bass(render('roar', 0))); expect(loud(v, 1, 2.5)).toBeGreaterThan(loud(v, 4.4, 5) * 1.5); expect(render('titan', 0)).not.toEqual(render('titan', 1));
  const s = render('stare', 0); expect(s.length / RATE).toBeCloseTo(1.15, 1); expect(loud(s, 0.9, 1.05)).toBeGreaterThan(loud(s, 0.05, 0.3) * 3);
  const w = render('swing', 0); expect(loud(w, 0.75, 0.95)).toBeGreaterThan(loud(w, 0, 0.3) * 3); const b = render('burst', 0); expect(peak(b.subarray(0, RATE * 0.05))).toBeGreaterThan(0.5); expect(loud(render('sear', 0), 0.2, 0.9)).toBeGreaterThan(0.08);
});
