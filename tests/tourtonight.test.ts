import { describe, expect, it } from 'vitest';
import { front } from '../src/tour/front';
import { kitOf } from '../src/tour/hud';
import { INK, skyInk } from '../src/tour/nightbar';
import { ROWS } from '../src/tour/night';
import { beside, faintest, landLight, nameMoons, nearing, wideEye } from '../src/tour/tonight';

const light = (css: string) => css.match(/[\d.]+/g)!.slice(0, 3).map(Number).reduce((a, b) => a + b, 0);

describe('the eye at night', () => {
  it('opens as it gets dark, and never jumps', () => { expect(wideEye(5)).toBe(1); expect(wideEye(-20)).toBeGreaterThan(14); let was = wideEye(6); for (let s = 5.9; s > -20; s -= 0.1) { const now = wideEye(s); expect(now).toBeGreaterThanOrEqual(was); expect(now / was).toBeLessThan(1.08); was = now; } });
  it('sees no star by day, the first ones after sunset, and all of them in the dark', () => { expect(faintest(20, -30, 0)).toBeLessThan(-4); expect(faintest(-5, -30, 0)).toBeGreaterThan(-0.5); expect(faintest(-5, -30, 0)).toBeLessThan(2); expect(faintest(-18, -30, 0)).toBeCloseTo(6.5, 1); });
  it('loses the small stars when the full Moon stands high, not when it is down or new', () => { const dark = faintest(-30, -40, 1); expect(faintest(-30, 50, 1)).toBeLessThan(dark - 1.5); expect(faintest(-30, 50, 0.02)).toBeGreaterThan(dark - 0.02); });
  it('lights the land from the Sun, then the Moon, and leaves a little for the stars', () => { expect(landLight(3, -20, 0)).toBeGreaterThan(landLight(-6, -20, 0)); expect(landLight(-30, 40, 1)).toBeGreaterThan(landLight(-30, -20, 1)); expect(landLight(-30, -20, 1)).toBeGreaterThan(0.03); });
});
describe('the round picture in the telescope', () => {
  it('has west on the right when north is up, and turns with the sky', () => { const [x, y] = beside({ x: 0, y: 1 }, 5, 1); expect(x).toBeCloseTo(5, 6); expect(y).toBeCloseTo(1, 6); const [a, b] = beside({ x: 1, y: 0 }, 5, 0); expect(a).toBeCloseTo(0, 6); expect(b).toBeCloseTo(-5, 6); });
  it('keeps the names of the moons inside the glass, and apart', () => {
    for (let turn = 0; turn < 360; turn += 5) for (const far of [[0.12, 0.2, 0.34, 0.62], [0.1, -0.13, 0.16, -0.7], [-0.09, 0.11, -0.5, 0.52]]) {
      const c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), moons = ['Io', 'Europa', 'Ganymede', 'Callisto'].map((name, i) => ({ name, x: far[i] * c, y: far[i] * s })), named = nameMoons(moons, 0.86); expect(named.length).toBeGreaterThan(1);
      for (const n of named) expect(Math.hypot(n.x, n.y)).toBeLessThan(0.86);
      for (const a of named) for (const b of named) if (a !== b) expect(Math.abs(a.x - b.x) > (a.name.length + b.name.length) * 0.0135 || Math.abs(a.y - b.y) > 0.05, `${turn} ${a.name} ${b.name}`).toBe(true);
    }
  });
  it('brings every world closer without a jump, and lets Jupiter wait until you have seen its moons', () => {
    for (const id of ROWS) { let was = nearing(id, 0); for (let t = 0.05; t < 16; t += 0.05) { const now = nearing(id, t); expect(now).toBeGreaterThanOrEqual(was - 1e-9); expect(now / was, `${id} ${t}`).toBeLessThan(1.05); was = now; } expect(was).toBeGreaterThan(0.25); }
    expect(nearing('jupiter', 6, 1, 26) * 26).toBeLessThan(0.75); expect(nearing('jupiter', 16)).toBeGreaterThan(0.35); expect(nearing('saturn', 10, 0.5)).toBeLessThan(nearing('saturn', 10, 1));
  });
});
describe('what stands on the glass', () => {
  it('knows the hill and the eyepiece apart', () => { expect(kitOf({ stage: 'tonight', phase: 'hill' })).toBe('night'); expect(kitOf({ stage: 'tonight', phase: 'aim' })).toBe('night'); expect(kitOf({ stage: 'tonight', phase: 'tube' })).toBe('tube'); });
  it('paints the hours from day to night, and gives every world its own colour', () => { let was = Infinity; for (const up of [0, -3, -7, -12, -18]) { const l = light(skyInk(up)); expect(l).toBeLessThan(was); was = l; } expect(light(skyInk(-40))).toBe(light(skyInk(-18))); for (const id of ROWS) expect(INK[id]).toMatch(/^#/); expect(new Set(ROWS.map(id => INK[id])).size).toBe(ROWS.length); });
  it('offers the night on the first page', () => { for (const thumbs of [true, false]) { const page = front(thumbs); expect(page).toContain('data-to="tonight"'); expect(page).not.toMatch(/[–—]/); } });
});
