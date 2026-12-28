import { describe, expect, test } from 'vitest';
import { craters, crests, dice, dunes, height, hasGround, hills, middle, noise } from '../src/tour/heights';
import { WORLDS, WORLD_IDS, jumpHeight, pressureAt, sunSize, weightOf } from '../src/tour/worlds';

const lands = WORLD_IDS.filter(id => WORLDS[id].ground);
describe('the shape of the ground', () => {
  test('the same place always has the same height', () => { for (const id of lands) expect(height(id, 1234.5, -987.25)).toBe(height(id, 1234.5, -987.25)); });
  test('every world with ground has a shape, and cloud worlds have none', () => { for (const id of WORLD_IDS) expect(hasGround(id)).toBe(WORLDS[id].ground); });
  test('nothing is broken: heights are real numbers of a sensible size, near and far', () => {
    for (const id of lands) for (let i = 0; i < 400; i++) { const x = (dice(i, 1, 1) - 0.5) * 2e5, z = (dice(i, 2, 1) - 0.5) * 2e5, h = height(id, x, z); expect(Number.isFinite(h)).toBe(true); expect(Math.abs(h)).toBeLessThan(13000); }
  });
  test('the ground is one piece: two places a hair apart are never far apart in height', () => {
    for (const id of lands) { let worst = 0; for (let i = 0; i < 1500; i++) { const x = (dice(i, 3, 1) - 0.5) * 2400, z = (dice(i, 4, 1) - 0.5) * 2400; worst = Math.max(worst, Math.abs(height(id, x + 0.002, z) - height(id, x, z))); } expect(worst, id).toBeLessThan(0.12); }
  });
  test('the landing place is flat enough to stand a ship on, and dry', () => {
    for (const id of lands) { const h: number[] = []; for (let a = 0; a < 6.28; a += 0.4) for (const r of [2, 5, 8]) h.push(height(id, Math.cos(a) * r, Math.sin(a) * r)); expect(Math.max(...h) - Math.min(...h), id).toBeLessThan(1.6); expect(Math.abs(h[0] - middle(id))).toBeLessThan(2); const sea = WORLDS[id].skin.sea; if (sea && id !== 'mirror') expect(Math.min(...h), id).toBeGreaterThan(sea.level); }
  });
  test('seen from far away the small shapes are left out, not the large ones', () => {
    for (const id of lands) { let off = 0; for (let i = 0; i < 200; i++) { const x = (dice(i, 5, 1) - 0.5) * 6e4, z = (dice(i, 6, 1) - 0.5) * 6e4; off += Math.abs(height(id, x, z, 100) - height(id, x, z)) / 200; } expect(off, id).toBeLessThan(90); }
  });
  test('the pieces: noise stays in range, craters dig, dunes rise, crests are sharp', () => {
    let lo = 9, hi = -9, bowl = 0; for (let i = 0; i < 4000; i++) { const n = noise(i * 0.37, i * 0.11, 3); lo = Math.min(lo, n); hi = Math.max(hi, n); bowl = Math.min(bowl, craters(i * 3.1, i * 1.7, 300, 3, 0.6, 5)); const d = dunes(i * 2, i, 100, 1); expect(d).toBeGreaterThanOrEqual(0); expect(d).toBeLessThanOrEqual(1); expect(crests(i, i * 2, 50, 4, 0.5, 2)).toBeGreaterThanOrEqual(0); } expect(lo).toBeLessThan(-0.5); expect(hi).toBeGreaterThan(0.5); expect(hi).toBeLessThan(1.3); expect(bowl).toBeLessThan(-5); expect(hills(5, 5, 100, 4, 0.5, 1)).not.toBe(0);
  });
  test('Mars has a wall some kilometres high within sight, and the Moon has mountains', () => { const top = (id: 'mars' | 'moon') => { let m = -1e9; for (let i = 0; i < 3000; i++) m = Math.max(m, height(id, (dice(i, 7, 1) - 0.5) * 5e4, (dice(i, 8, 1) - 0.5) * 5e4, 60)); return m - middle(id); }; expect(top('mars')).toBeGreaterThan(3500); expect(top('moon')).toBeGreaterThan(900); });
});
describe('the numbers of the worlds', () => {
  test('gravity is what the sources say', () => { const g = (id: keyof typeof WORLDS) => WORLDS[id].g; expect([g('moon'), g('mars'), g('venus'), g('mercury'), g('titan'), g('io'), g('europa'), g('pluto'), g('enceladus')]).toEqual([1.62, 3.73, 8.87, 3.7, 1.35, 1.8, 1.31, 0.62, 0.11]); });
  test('on the Moon you jump six times as high, on Enceladus over 40 metres', () => { expect(jumpHeight(1.62) / jumpHeight(9.82)).toBeCloseTo(6.06, 1); expect(jumpHeight(0.11)).toBeGreaterThan(40); });
  test('the Sun has its real size in every sky', () => { expect(sunSize(1)).toBeCloseTo(0.533, 2); expect(WORLDS.mercury.light.size).toBeCloseTo(1.38, 1); expect(WORLDS.mars.light.size).toBeCloseTo(0.35, 2); expect(WORLDS.jupiter.light.size).toBeCloseTo(0.1, 2); expect(WORLDS.trappist.light.size).toBeCloseTo(2.17, 1); expect(WORLDS.cancri.light.size).toBeCloseTo(33, 0); expect(WORLDS.wasp.light.size).toBeGreaterThan(14); expect(WORLDS.wasp.light.size).toBeLessThan(17); });
  test('the air gets thinner on the way up', () => { expect(pressureAt(WORLDS.venus, 0)).toBe(92); expect(pressureAt(WORLDS.venus, 50000)).toBeLessThan(5); expect(pressureAt(WORLDS.moon, 100)).toBe(0); expect(weightOf(WORLDS.jupiter)).toBeGreaterThan(180); });
  test('worlds round other suns and in other galaxies say that they are imagined, ours do not', () => { for (const id of WORLD_IDS) expect(!!WORLDS[id].imagined, id).toBe(['trappist', 'cancri', 'wasp', 'amber', 'coral', 'mirror', 'ember'].includes(id)); });
  test('lines on screen are short enough to read, and every fall has its trouble', () => { for (const w of Object.values(WORLDS)) { for (const f of [...w.facts, w.hello, ...w.entry.beats.flatMap(b => b.line ?? [])]) { expect(f.length, f).toBeLessThanOrEqual(96); expect(f).not.toMatch(/—/); } expect(w.facts.length).toBeGreaterThanOrEqual(4); expect(w.entry.beats.length).toBeGreaterThanOrEqual(2); for (const b of w.entry.beats) { expect(b.from).toBeLessThan(b.to); expect(b.to).toBeLessThanOrEqual(1); } } });
});
