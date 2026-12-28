import { describe, expect, it } from 'vitest';
import { dayText, keepStory, keepVisit, parseLog, storiesOf, tally, writeLog } from '../src/tour/log';
import { clean, PLACES } from '../src/tour/map';

const DAY = new Date('2026-12-28T17:30:00Z');
describe('the logbook', () => {
  it('writes down a place once, on the day you first came', () => { const l = parseLog(null); expect(keepVisit(l, 'moon', '2026-12-28')).toBe(true); expect(keepVisit(l, 'moon', '2027-03-01')).toBe(false); expect(l.moon!.day).toBe('2026-12-28'); });
  it('writes down a story once, and the place with it', () => { const l = parseLog(null); expect(keepStory(l, 'mars', 'opportunity', '2026-12-28')).toBe(true); expect(keepStory(l, 'mars', 'opportunity', '2026-12-28')).toBe(false); expect(l.mars).toEqual({ day: '2026-12-28', told: ['opportunity'] }); });
  it('comes back the same from the shelf, in the order you travelled', () => { const l = parseLog(null); keepVisit(l, 'saturn', '2026-12-28'); keepVisit(l, 'moon', '2026-12-29'); keepStory(l, 'moon', 'eagle', '2026-12-29'); const back = parseLog(writeLog(l)); expect(back).toEqual(l); expect(Object.keys(back)).toEqual(['saturn', 'moon']); });
  it('is never harmed by a torn page', () => { for (const bad of ['', '{', '[]', '7', 'null', '{"moon":4}', '{"nowhere":{"day":"2026-12-28","told":[]}}', '{"moon":{"day":5,"told":"x"}}']) expect(parseLog(bad), bad).toEqual({}); expect(parseLog('{"moon":{"day":"2026-12-28","told":["eagle",3,"never","eagle"]}}')).toEqual({ moon: { day: '2026-12-28', told: ['eagle'] } }); });
  it('knows every story there is, and never counts more than that', () => { const all = storiesOf('moon', DAY).map(s => s.id); expect(all).toContain('eagle'); expect(all).toContain('mirror'); expect(all).toContain('home'); expect(storiesOf('enceladus', DAY).map(s => s.id)).toContain('fountain'); expect(storiesOf('hole', DAY)).toEqual([]);
    const l = parseLog(null); for (const p of PLACES) { keepVisit(l, p.id, '2026-12-28'); for (const s of storiesOf(p.id, DAY)) { expect(clean(s.story)).toBe(true); keepStory(l, p.id, s.id, '2026-12-28'); } } const t = tally(l, DAY); expect(t.places).toBe(t.ofPlaces); expect(t.stories).toBe(t.ofStories); expect(t.ofPlaces).toBe(PLACES.length); expect(t.ofStories).toBeGreaterThan(40); expect(tally({}, DAY)).toEqual({ places: 0, ofPlaces: t.ofPlaces, stories: 0, ofStories: t.ofStories }); });
  it('says the day in words', () => { expect(dayText('2026-12-28')).toBe('28 December 2026'); expect(dayText('2027-01-03')).toBe('3 January 2027'); });
});
