import { expect, test } from 'vitest';
import { clockTick, hall, take, ZONES, type Voice } from '../src/audio/orchestra';

const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
const rms = (d: Float32Array, a = 0, b = d.length) => { let q = 0; for (let i = a; i < b; i++) q += d[i] * d[i]; return Math.sqrt(q / (b - a)); };
/** How strongly one exact pitch sounds. */
const pitch = (d: Float32Array, rate: number, f: number, a: number, b: number) => { let x = 0, y = 0; for (let i = a; i < b; i++) { const w = 2 * Math.PI * f * i / rate; x += d[i] * Math.cos(w); y += d[i] * Math.sin(w); } return Math.hypot(x, y) / (b - a); };
const HELD: Voice[] = ['flute', 'full', 'pedal', 'strings', 'choir'];

test('held notes loop without a click', () => {
  for (const v of HELD) for (const n of [ZONES[v][0], ZONES[v][ZONES[v].length - 1]]) {
    const s = take(v, n), [a, b] = s.loop!;
    for (const d of [s.left, s.right]) {
      let step = 0; for (let i = a + 1; i < b; i++) step = Math.max(step, Math.abs(d[i] - d[i - 1]));
      expect(Math.abs(d[a] - d[b - 1]), `${v} ${n}`).toBeLessThanOrEqual(step * 1.05); expect(b).toBeLessThanOrEqual(d.length); expect(b - a).toBeGreaterThan(s.rate);
    }
  }
});
test('every instrument is in tune', () => {
  for (const v of [...HELD, 'piano'] as Voice[]) { const n = ZONES[v][Math.floor(ZONES[v].length / 2)], s = take(v, n), a = Math.floor(s.rate * 0.8), b = Math.min(s.left.length, a + s.rate * 2), f = hz(n); expect(pitch(s.left, s.rate, f, a, b), v).toBeGreaterThan(4 * pitch(s.left, s.rate, f * 1.045, a, b)); }
});
test('nothing clips, and one instrument is as loud low as high', () => {
  for (const v of HELD) { const l = [ZONES[v][0], ZONES[v][ZONES[v].length - 1]].map(n => { const s = take(v, n); for (const d of [s.left, s.right]) for (const x of d) if (!(Math.abs(x) <= 1)) throw new Error(`${v} ${n} clips`); return rms(s.left, ...s.loop!); }); expect(l[0] / l[1], v).toBeGreaterThan(0.5); expect(l[0] / l[1], v).toBeLessThan(2); }
});
test('the piano dies away, the clock is short, the cathedral rings for seconds', () => {
  const p = take('piano', 64); expect(p.loop).toBeNull(); expect(rms(p.left, p.rate * 3, p.rate * 4)).toBeLessThan(rms(p.left, 0, p.rate) * 0.4); expect(Math.abs(p.left[p.left.length - 1])).toBeLessThan(0.001);
  const c = clockTick(0); expect(rms(c, Math.floor(c.length * 0.7))).toBeLessThan(rms(c, 0, 900) * 0.1);
  const [l, r] = hall(44100); expect(l.length / 44100).toBeGreaterThan(4); expect(rms(l, 44100 * 2, 44100 * 2.5)).toBeGreaterThan(rms(l, 4000, 26000) * 0.05); expect(l[30000]).not.toBe(r[30000]);
});
test('every pitch has a take close enough to sound natural', () => { for (const v of [...HELD, 'piano'] as Voice[]) for (let i = 1; i < ZONES[v].length; i++) expect(ZONES[v][i] - ZONES[v][i - 1]).toBeLessThanOrEqual(5); });
