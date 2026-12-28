import { describe, expect, it } from 'vitest';
import { placeCard } from '../src/tour/card';
import { clean, PLACES } from '../src/tour/map';

describe('the place screen in the cockpit', () => {
  it('has something to say about every place, in words that fit', () => { for (const p of PLACES) { const c = placeCard(p.id); expect(c.length, p.id).toBeGreaterThanOrEqual(3); expect(c.length).toBeLessThanOrEqual(6); for (const [a, b] of c) { expect(clean(a + b)).toBe(true); expect(a.length).toBeLessThan(15); expect(b.length, `${p.id}: ${b}`).toBeLessThan(28); expect(b).not.toMatch(/undefined|NaN/); } } });
  it('tells the truth about the Moon and Jupiter', () => { const m = Object.fromEntries(placeCard('moon')), j = Object.fromEntries(placeCard('jupiter')); expect(m['Your weight']).toBe('0.17 times'); expect(m.Across).toBe('3,470 km'); expect(m['One day']).toBe('29.5 Earth days'); expect(j['Your weight']).toMatch(/^2\.[4-6]/); expect(j.Ground).toBe('None, only gas'); });
  it('does not promise numbers for a world we made up', () => { expect(Object.fromEntries(placeCard('amber')).World).toBe('Imagined'); });
});
