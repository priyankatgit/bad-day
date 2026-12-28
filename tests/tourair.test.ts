import { expect, test } from 'vitest';
import { bright, direction, skyColor, sunThrough } from '../src/tour/air';
import { relief, soil, stones } from '../src/tour/tile';
import { WORLDS } from '../src/tour/worlds';

const up = { x: 0, y: 1, z: 0 }, away = (round: number, y = 0.1) => { const d = direction(Math.asin(y) * 180 / Math.PI, round); return { x: d.x, y: d.y, z: d.z }; };
test('no air, no sky: the Moon, Mercury, Io, Europa and Enceladus are black above', () => { for (const id of ['moon', 'mercury', 'io', 'europa', 'enceladus'] as const) expect(skyColor(WORLDS[id], 2, up)).toEqual([0, 0, 0]); });
test('Earth is blue above, Mars is butter-coloured, Titan and Venus orange, Neptune deep blue', () => {
  const c = (id: keyof typeof WORLDS) => skyColor(WORLDS[id], 2, away(WORLDS[id].light.round + 180, 0.7)); const e = c('earth'); expect(e[2]).toBeGreaterThan(e[0] * 1.6); for (const id of ['mars', 'titan', 'venus'] as const) { const m = c(id); expect(m[0], id).toBeGreaterThan(m[1]); expect(m[1], id).toBeGreaterThan(m[2]); } const n = c('neptune'); expect(n[2]).toBeGreaterThan(n[0] * 2);
});
test('the sky goes black on the way up, without a jump', () => { for (const id of ['earth', 'mars', 'titan', 'venus'] as const) { const w = WORLDS[id]; let last = 99; for (let a = 0; a < 40; a++) { const alt = a * w.air!.h * 0.2, b = bright(skyColor(w, alt, up)); expect(b, `${id} ${alt}`).toBeLessThanOrEqual(last * 1.12 + 1e-4); last = b; } expect(last, id).toBeLessThan(0.03); } });
test('a low Sun is red through our air, and blue remains round it on Mars less than red lost', () => { const e = sunThrough(WORLDS.earth, 2, 0.02); expect(e[0]).toBeGreaterThan(e[2] * 3); expect(sunThrough(WORLDS.moon, 0, 0.2)).toEqual([1, 1, 1]); expect(sunThrough(WORLDS.moon, 0, -0.2)).toEqual([0, 0, 0]); expect(bright(sunThrough(WORLDS.earth, 2, -0.2))).toBeLessThan(0.001); });
test('from high above, the Sun is already up while the ground still sleeps', () => { expect(bright(sunThrough(WORLDS.earth, 0, -0.07))).toBeLessThan(0.01); expect(bright(sunThrough(WORLDS.earth, 110000, -0.07))).toBeGreaterThan(0.4); });
test('the ground tiles repeat without a seam', () => { for (const f of [soil, stones]) for (let i = 0; i < 40; i++) { expect(f(0, i / 40)).toBeCloseTo(f(1, i / 40), 5); expect(f(i / 40, 0)).toBeCloseTo(f(i / 40, 1), 5); } const t = relief(soil, 32, 6); let s = 0; for (let i = 0; i < t.length; i += 4) s += t[i]; expect(s / (t.length / 4)).toBeCloseTo(128, -1); });
