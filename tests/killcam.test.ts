import { expect, test } from 'vitest';
import { bulletAt, IMPACT, KILLCAM_SECONDS } from '../src/render/killcam';

test('bullet leaves the gun, only moves forward, and arrives at impact', () => {
  for (const distance of [50, 80, 125]) {
    let last = 0;
    for (let t = 0; t <= IMPACT; t += 0.01) { const d = bulletAt(t, distance); expect(d).toBeGreaterThanOrEqual(last - 1e-9); last = d; }
    expect(bulletAt(IMPACT, distance)).toBeCloseTo(distance);
  }
});
test('the whole shot lasts at most 2.5 seconds', () => {
  expect(KILLCAM_SECONDS).toBeLessThanOrEqual(2.5); expect(IMPACT).toBeLessThan(KILLCAM_SECONDS);
});
