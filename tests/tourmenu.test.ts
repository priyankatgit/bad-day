import { describe, expect, it } from 'vitest';
import { ART, createErrand, deedAt, offers, type Here } from '../src/tour/menu';
import { clean, PLACES } from '../src/tour/map';

const here = (x: Partial<Here> = {}): Here => ({ stage: 'space', act: '', also: '', leaning: false, high: false, film: true, home: false, place: null, ...x }), ids = (x: Partial<Here> = {}) => offers(here(x)).map(o => o.id);
describe('everything is in the menu', () => {
  it('offers all there is to do while you fly, the spacewalk first', () => { expect(ids()).toEqual(['walk', 'tonight', 'above', 'lean', 'drift', 'view', 'launch', 'film', 'settings']); });
  it('offers the same from the ground, from the tether, from the hill and from the black hole, only never what you are doing now', () => {
    expect(ids({ stage: 'visit', act: 'Take off', also: 'Sink deeper' })).toEqual(['act', 'also', 'walk', 'tonight', 'above', 'lean', 'drift', 'view', 'launch', 'film', 'settings']);
    const out = ids({ stage: 'outside', also: 'Back to the ship' }); expect(out).not.toContain('walk'); expect(out).toContain('also'); expect(out).toContain('tonight'); expect(out).toContain('launch');
    const hill = ids({ stage: 'tonight', also: 'Back to the ship' }); expect(hill).not.toContain('tonight'); expect(hill).not.toContain('view'); expect(hill).toContain('walk'); expect(hill).toContain('above'); expect(hill).toContain('launch');
    const hole = ids({ stage: 'hole', act: 'Fall in' }); expect(hole[0]).toBe('act'); expect(hole).toContain('walk'); expect(hole).not.toContain('above');
  });
  it('says nothing twice', () => { expect(ids({ act: 'Go outside' })).not.toContain('act'); expect(ids({ act: 'Land on Earth', also: 'Tonight’s sky' })).toEqual(['act', 'walk', 'tonight', 'above', 'lean', 'drift', 'view', 'launch', 'film', 'settings']); });
  it('leaves flying somewhere to the places themselves', () => { for (const act of ['Fly round it', 'Fly to Mars', 'Leap to TRAPPIST-1e', 'Set course for Amber', 'Go through the wormhole', 'Go in']) expect(ids({ act }), act).not.toContain('act'); expect(ids({ act: 'Fly through its fire' })).toContain('act'); });
  it('says where the buttons of the moment belong', () => { expect(offers(here({ stage: 'visit', place: 'mars', act: 'Take off' }))[0].where).toBe('Mars, here and now'); });
  it('shows the way home only where the Earth stands in the sky', () => { expect(ids({ stage: 'visit', home: true })).toContain('home'); expect(ids({ stage: 'visit' })).not.toContain('home'); });
  it('turns round what is already on', () => { const o = offers(here({ leaning: true, high: true })); expect(o.find(x => x.id === 'lean')!.name).toBe('Fly yourself'); expect(o.find(x => x.id === 'above')!.name).toBe('Back to the ship'); });
  it('leaves the film out where it cannot be shown', () => { expect(ids({ film: false })).not.toContain('film'); });
  it('stays in the universe: the monster game is something else', () => { for (const s of ['space', 'visit', 'outside', 'tonight', 'hole', 'pillars'] as const) for (const o of offers(here({ stage: s, act: 'Take off', also: 'Sink deeper', home: true }))) expect(`${o.id} ${o.name} ${o.where} ${o.go}`).not.toMatch(/bad day|monster|gun|game/i); });
  it('is short and plain, and everything has a picture', () => { for (const o of offers(here({ stage: 'visit', act: 'Take off', also: 'Sink deeper', home: true }))) { expect(o.name.length, o.name).toBeLessThanOrEqual(20); expect(o.where.length, o.where).toBeLessThanOrEqual(46); expect(o.go.length, o.go).toBeLessThanOrEqual(18); expect(clean(o.name) && clean(o.where) && clean(o.go), o.name).toBe(true); if (o.id !== 'act' && o.id !== 'also') expect(ART[o.id], o.id).toMatch(/^<.*>$/s); } });
});
describe('a second button at every place', () => {
  it('says what can be done there', () => { expect(deedAt('station', 'space', 'earth')).toBe('Go outside'); expect(deedAt('mars', 'space', 'earth')).toBe('Land there'); expect(deedAt('sun', 'space', null)).toBe('Fly through it'); expect(deedAt('hole', 'space', null)).toBe('Fall in'); for (const id of ['webb', 'belt', 'comet', 'voyager', 'pillars', 'wormhole'] as const) expect(deedAt(id, 'space', null), id).toBe(''); for (const p of PLACES) if (p.world) expect(deedAt(p.id, 'space', p.id), p.id).toBe('Land there'); });
  it('does not offer what you are doing', () => { expect(deedAt('moon', 'visit', 'moon')).toBe(''); expect(deedAt('mars', 'visit', 'moon')).toBe('Land there'); expect(deedAt('station', 'outside', 'station')).toBe(''); expect(deedAt('hole', 'hole', 'hole')).toBe('Fall in'); });
});
describe('an errand: go there, and do it', () => {
  const at = (place: string | null, act: string, off = false) => ({ off, place: place as never, act });
  it('waits for the way there, lets you look for a moment, and presses once', () => { const e = createErrand(); e.set('station'); let n = 0; for (let i = 0; i < 200; i++) if (e.step(0.1, at('earth', 'Land on Earth'))) n++; expect(n).toBe(0); let when = -1; for (let i = 0; i < 100; i++) if (e.step(0.1, at('station', 'Go outside'))) { n++; when = i * 0.1; } expect(n).toBe(1); expect(when).toBeGreaterThan(2); expect(when).toBeLessThan(4); expect(e.id).toBeNull(); });
  it('knows the four things that can be done, and presses nothing else', () => { for (const [id, act, yes] of [['mars', 'Land on Mars', 1], ['sun', 'Fly through its fire', 1], ['hole', 'Fall in', 1], ['mars', 'Fly to Mars', 0], ['station', 'Fly round it', 0], ['mars', '', 0]] as const) { const e = createErrand(); e.set(id); let n = 0; for (let i = 0; i < 100; i++) if (e.step(0.1, at(id, act))) n++; expect(n, act).toBe(yes); } });
  it('is forgotten when you take the stick and fly somewhere else', () => { const e = createErrand(); e.set('mars'); e.step(0.1, at(null, '')); e.step(0.1, at(null, '', true)); expect(e.id).toBeNull(); for (let i = 0; i < 100; i++) expect(e.step(0.1, at('mars', 'Land on Mars'))).toBe(false); });
});
