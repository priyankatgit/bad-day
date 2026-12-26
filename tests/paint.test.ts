import { describe, expect, it } from 'vitest';
import { cityLights, soften } from '../src/cinema/nightlights';
import { fit } from '../src/cinema/fit';

const flat = (w: number, h: number, v: (x: number, y: number) => number) => { const a = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = v(x, y); return a; };
const sum = (a: Uint8Array) => a.reduce((n, v) => n + v, 0);

describe('a picture that fits the phone', () => {
  it('is left alone when it is small enough', () => { expect(fit(2048, 1024, 2.1e6)).toEqual([2048, 1024]); expect(fit(4096, 2048, Infinity)).toEqual([4096, 2048]); });
  it('keeps its shape when it is made smaller', () => { expect(fit(4096, 2048, 2.1e6)).toEqual([2048, 1024]); const [w, h] = fit(1536, 2304, 2.1e6); expect(w * h).toBeLessThanOrEqual(2.1e6); expect(w * h).toBeGreaterThan(1.9e6); expect(w / h).toBeCloseTo(2 / 3, 2); });
});

describe('coasts', () => {
  it('get a soft edge, half way at the shore, and stay solid inland', () => {
    const w = 120, h = 60, s = soften(flat(w, h, x => x < 60 ? 255 : 0), w, h, 5), at = (x: number) => s[30 * w + x];
    expect(at(10)).toBeGreaterThan(250); expect(at(110)).toBeLessThan(5); expect((at(59) + at(60)) / 2).toBeGreaterThan(118); expect((at(59) + at(60)) / 2).toBeLessThan(138);
    expect(at(55)).toBeGreaterThan(at(59)); expect(at(65)).toBeLessThan(at(60));
  });
});

describe('city lights', () => {
  const towns = [-90, 40, -80, 35, 60, 20];
  it('shine on land and never on the sea', () => {
    const w = 1024, h = 512, land = flat(w, h, x => x < 512 ? 255 : 0), g = cityLights(land, w, h, towns); let sea = 0, shore = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (x > 514) sea += g[y * w + x]; else shore += g[y * w + x]; }
    expect(sea).toBe(0); expect(shore).toBeGreaterThan(1000);
  });
  it('are brightest in the middle of a town', () => {
    const w = 1024, h = 512, g = cityLights(flat(w, h, () => 255), w, h, towns), cx = Math.round((60 + 180) / 360 * w), cy = Math.round((90 - 20) / 180 * h);
    const box = (x0: number, y0: number, r: number) => { let n = 0; for (let y = y0 - r; y <= y0 + r; y++) for (let x = x0 - r; x <= x0 + r; x++) n += g[y * w + x]; return n; };
    expect(box(cx, cy, 2)).toBeGreaterThan(box(cx + 14, cy + 9, 2) * 2);
  });
  it('look the same on a smaller map', () => {
    const big = cityLights(flat(2048, 1024, () => 255), 2048, 1024, towns), small = cityLights(flat(1024, 512, () => 255), 1024, 512, towns);
    const a = sum(big) / big.length, b = sum(small) / small.length; expect(b / a).toBeGreaterThan(0.85); expect(b / a).toBeLessThan(1.15);
  });
});
