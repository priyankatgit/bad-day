import { describe, expect, it } from 'vitest';
import { LEAVE, LENGTH, projector, REST, WORDS } from '../src/tour/film';

/** Runs the projector for some seconds and writes down what it said, and when. */
const run = (p: ReturnType<typeof projector>, seconds: number, painted = true, dt = 1 / 60) => { const said: [string, number][] = []; let last = p.step(0, painted); if (last.say) said.push([last.say, 0]); for (let i = 1; i <= seconds / dt; i++) { last = p.step(dt, painted); if (last.say) said.push([last.say, i * dt]); } return { said, last, names: said.map(x => x[0]) }; };
describe('the projector', () => {
  it('waits for the sunrise, then lays itself over it without a jump', () => {
    const p = projector({ wait: 3.4, seen: false }); expect(run(p, 3.3).last).toMatchObject({ t: 0, see: 0, dark: 1 }); let was = 0; for (let i = 0; i < 120; i++) { const s = p.step(1 / 60, true); expect(s.see).toBeGreaterThanOrEqual(was); expect(s.see - was).toBeLessThan(0.05); was = s.see; } expect(was).toBe(1);
  });
  it('does not roll before its first picture can be painted, and gives up if that never happens', () => {
    const p = projector({ wait: 3, seen: false }); expect(run(p, 5, false).last.see).toBe(0); expect(run(p, 2, true).names).toEqual(['rolling']); expect(run(projector({ wait: 3, seen: false }), 20, false).names).toEqual(['gone']);
  });
  it('is seen whole the first time, however soon the rocket is ready', () => {
    const p = projector({ wait: 1, seen: false }); p.ready(); const { said, names } = run(p, 60); expect(names).toEqual(['rolling', 'leaving', 'black', 'gone']); expect(said[1][1]).toBeGreaterThan(LENGTH); expect(said[3][1] - said[1][1]).toBeCloseTo(LEAVE, 1);
  });
  it('gives way at the end of a scene when it was seen before and the rocket is ready', () => {
    const p = projector({ wait: 1, seen: true }); expect(run(p, 12).names).toEqual(['rolling']); p.ready(); expect(run(p, 5).names).toEqual([]); const { names, last } = run(p, 8); expect(names).toEqual(['leaving', 'black', 'gone']); expect(last.t).toBeGreaterThan(REST[1][0]); expect(last.t).toBeLessThan(REST[1][1] + LEAVE);
    const quick = projector({ wait: 1, seen: true }); run(quick, 4); quick.ready(); expect(run(quick, 9).last.t).toBeLessThan(REST[0][1] + LEAVE);
  });
  it('does not even begin when the rocket is ready by then and the film is known', () => { const p = projector({ wait: 3, seen: true }); p.ready(); const { names, last } = run(p, 6); expect(names).toEqual(['gone']); expect(last.see).toBe(0); });
  it('circles the last scene for as long as the rocket needs', () => { const p = projector({ wait: 0, seen: false }); expect(run(p, 90).names).toEqual(['rolling']); p.ready(); expect(run(p, 3).names).toEqual(['leaving', 'black', 'gone']); });
  it('leaves through black: first dark, only then clear', () => { const p = projector({ wait: 0, seen: false }); run(p, 5); p.skip(); let black = false; for (let i = 0; i < 200; i++) { const s = p.step(1 / 60, true); if (s.say === 'black') { black = true; expect(s.dark).toBe(0); } if (!black) expect(s.see).toBe(1); else expect(s.dark).toBe(0); } expect(black).toBe(true); expect(p.step(1 / 60, true).see).toBe(0); });
  it('never leaves while words are being read', () => { for (const [a, b] of REST) for (const w of WORDS) expect(b < w.at || a > w.till - 0.7).toBe(true); });
  it('does not leap ahead after the computer held its breath', () => { const p = projector({ wait: 0, seen: false }); run(p, 2); const a = p.step(0, true).t; expect(p.step(9, true).t - a).toBeLessThan(0.11); });
});
