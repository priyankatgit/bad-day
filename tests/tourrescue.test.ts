import { describe, expect, it } from 'vitest';
import { rescue } from '../src/tour/rescue';

const MIN = 60_000;
describe('when the system takes the graphics chip away', () => {
  it('starts again by itself', () => { expect(rescue({ film: false, away: Infinity, before: [], now: 1e6 })).toEqual({ again: true, film: true, times: [1e6] }); });
  it('never shows the film again on a device where it happened during the film', () => { expect(rescue({ film: true, away: Infinity, before: [], now: 1e6 }).film).toBe(false); });
  it('does not blame the film when a phone had put the page to sleep', () => { expect(rescue({ film: true, away: 800, before: [], now: 1e6 }).film).toBe(true); expect(rescue({ film: true, away: 0, before: [], now: 1e6 }).film).toBe(true); });
  it('gives up before the browser does: two new starts in five minutes, not three', () => {
    let times: number[] = []; const go = (now: number) => { const r = rescue({ film: false, away: Infinity, before: times, now }); times = r.times; return r.again; };
    expect(go(10 * MIN)).toBe(true); expect(go(11 * MIN)).toBe(true); expect(go(12 * MIN)).toBe(false);
  });
  it('forgets what is long ago', () => { const r = rescue({ film: false, away: Infinity, before: [MIN, 2 * MIN], now: 30 * MIN }); expect(r.again).toBe(true); expect(r.times).toEqual([30 * MIN]); });
  it('is not confused by rubbish it finds', () => { expect(rescue({ film: false, away: Infinity, before: [NaN, 9e15, -4], now: 1e6 }).times).toEqual([1e6]); });
});
