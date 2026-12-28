import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BEFORE_RIM, soften } from '../src/tour/bodies';

describe('the Earth under a high Sun', () => {
  it('leaves everything below the brightest part as it was painted', () => { for (const x of [0, 0.1, 0.2, 0.34]) expect(soften(x)).toBeCloseTo(x, 6); });
  it('keeps the whitest cloud below the light at which the lens starts to glow', () => { for (const x of [1, 1.72, 3, 9]) expect(soften(x)).toBeLessThan(1); });
  it('still tells a bright cloud from a brighter one, without a step', () => { let was = 0; for (let x = 0; x < 1.8; x += 0.01) { const y = soften(x); expect(y).toBeGreaterThan(was - 1e-9); expect(y - was).toBeLessThan(0.0101); was = y; } expect(soften(1.7) - soften(1.1)).toBeGreaterThan(0.05); });
  it('finds its place in the painted Earth exactly once', () => { expect(readFileSync('src/cinema/planets.ts', 'utf8').split(BEFORE_RIM)).toHaveLength(2); });
});
