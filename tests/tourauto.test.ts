import { describe, expect, it } from 'vitest';
import { createAuto, ROUTE, type Seen } from '../src/tour/auto';
import { PLACES, regionOf, type PlaceId } from '../src/tour/map';
import { WORLDS } from '../src/tour/worlds';

/** A tour that is only pretended: everything the ship is told to do simply takes a while. */
function pretend(limit = 9000) {
  const auto = createAuto(), been: PlaceId[] = [], s: Seen = { stage: 'space', place: null, phase: null, t: 0, arrived: false, busy: false }; const drops: PlaceId[] = []; let lives = 0, falls = false, goal: PlaceId | null = null, way = 0, steps = 0, jumps = 0, hands = 0; const dt = 0.1;
  for (let time = 0; time < limit; time += dt) {
    s.t += dt; const w = auto.step(dt, s); if (w.hands.jump) jumps++; if (w.hands.drop) drops.push(goal!); if (w.hands.deeper && s.stage === 'pillars') { lives++; s.stage = 'other'; s.t = 0; } if (s.stage === 'other' && s.t > 160) { s.stage = 'pillars'; s.t = 0; } if (Math.hypot(w.hands.x ?? 0, w.hands.y ?? 0) > 0) hands++; if (w.over) return { been, time, steps, jumps, hands, lives, drops };
    if (w.travel) { goal = w.travel; way = 3; s.arrived = false; s.place = null; s.stage = 'space'; s.phase = null; steps++; s.t = 0; }
    if (goal && s.stage === 'space' && (way -= dt) < 0 && !s.arrived) { s.arrived = true; s.place = goal; been.push(goal); s.t = 0; const r = regionOf(goal); if (r === 'pillars' || r === 'hole') s.stage = r; }
    if (w.go) { if (s.stage === 'space' && goal === 'sun') { s.busy = true; s.t = 0; } else if (s.stage === 'space') { s.stage = 'visit'; s.phase = 'fall'; s.t = 0; } else if (s.phase === 'walk') { s.phase = 'lift'; s.t = 0; } else if (s.stage === 'hole') falls = true; }
    /* The fall into the hole goes on for a while before the ship is home. */ if (falls && s.stage === 'hole' && s.t > 40) { falls = false; s.stage = 'space'; s.place = 'earth'; s.arrived = false; s.t = 0; goal = null; }
    if (s.busy && s.t > 5) { /* Past the Sun the ship is out in the open again, beside nothing. */ s.busy = false; s.arrived = false; s.place = null; goal = null; s.t = 0; } if (s.phase === 'fall' && s.t > 4) { s.phase = 'walk'; s.t = 0; } if (s.phase === 'lift' && s.t > 4) { s.phase = null; s.stage = 'space'; s.t = 0; }
  }
  throw new Error(`never finished: ${been.join(' ')}`);
}
describe('the tour that flies itself', () => {
  it('goes to every world, the Sun, the nebula, the black hole and all four galaxies, once each, and ends at home', () => {
    const { been } = pretend(); for (const id of Object.keys(WORLDS)) expect(been.filter(b => b === id).length).toBe(1); for (const id of ['sun', 'pillars', 'hole'] as PlaceId[]) expect(been).toContain(id); expect(been[been.length - 1]).toBe('earth'); expect(new Set(been).size).toBe(been.length);
  });
  it('sees one star live and die, where stars are born', () => { expect(pretend().lives).toBe(1); });
  it('drops a hammer and a feather twice: on the Moon, and in the end at home', () => { expect(pretend().drops).toEqual(['moon', 'earth']); });
  it('only names places that are on the map', () => { for (const id of ROUTE) expect(PLACES.some(p => p.id === id)).toBe(true); });
  it('keeps to one neighbourhood before it leaps to the next', () => { const r = ROUTE.map(regionOf), runs = r.filter((x, i) => i === 0 || x !== r[i - 1]); expect(runs.filter(x => x !== 'home').length).toBe(new Set(runs.filter(x => x !== 'home')).size); });
  it('walks and jumps on the ground, and stays long enough to look', () => { const { jumps, hands, time } = pretend(); expect(jumps).toBeGreaterThan(10); expect(hands).toBeGreaterThan(100); expect(time / ROUTE.length).toBeGreaterThan(20); });
  it('asks again when the ship was turned away and never arrives', () => { const a = createAuto(['mars', 'earth']), s: Seen = { stage: 'space', place: null, phase: null, t: 0, arrived: false, busy: false }; let asked = 0; for (let t = 0; t < 200; t += 0.5) { s.t = t; if (a.step(0.5, s).travel) asked++; } expect(asked).toBeGreaterThan(1); });
  it('carries on from where you are, not from the start of the list', () => {
    const open: Seen = { stage: 'space', place: null, phase: null, t: 9, arrived: false, busy: false }, a = createAuto(['moon', 'mars', 'jupiter', 'earth']);
    a.join('jupiter', false); expect(a.step(0.1, open).travel).toBe('jupiter'); a.join('mars', true); expect(a.step(0.1, open).travel).toBe('jupiter');
    // Turned away on the way there, then given back: the same place once more. After the last one comes the first.
    a.join(null, false); expect(a.step(0.1, open).travel).toBe('jupiter'); a.join('earth', true); expect(a.step(0.1, open).travel).toBe('moon');
  });
  it('at the station it floats outside, then through the rooms, and then flies on', () => { const a = createAuto(['station', 'moon']); a.skip('station'); const s: Seen = { stage: 'space', place: 'station', phase: null, t: 99, arrived: true, busy: false }, w = a.step(0.1, s); expect(w.go).toBe(true); expect(w.hands.deeper).toBeFalsy(); s.t = 1; expect(a.step(0.1, s).hands.deeper).toBeFalsy(); s.t = 9; const r = a.step(0.1, s); expect(r.go).toBe(false); expect(r.hands.deeper).toBe(true); s.t = 9; a.step(0.1, s); expect(a.step(0.1, s).travel).toBe('moon'); });
  it('starts with the next place when you take over and give it back', () => { const a = createAuto(['mars', 'venus', 'earth']); expect(a.step(0.1, { stage: 'space', place: 'moon', phase: null, t: 9, arrived: false, busy: false }).travel).toBe('mars'); a.skip('venus'); const n = a.step(0.1, { stage: 'space', place: 'venus', phase: null, t: 99, arrived: true, busy: false }); expect(n.go).toBe(true); });
});
