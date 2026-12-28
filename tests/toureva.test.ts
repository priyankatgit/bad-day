import { describe, expect, it } from 'vitest';
import { BODY, createFloat, DIP, follow, gap, groundAt, heightOfSun, HIGH, LINE, shine, stationFrame, turnRate, warmthAt, wayThrough, type P3, type Solid } from '../src/tour/eva';
import { HATCH, STATION } from '../src/tour/outpost';

const none = { x: 0, y: 0, lookX: 0, lookY: 0, run: false, up: false }, len = (v: P3) => Math.hypot(...v), D = Math.PI / 180;
const fly = (f: ReturnType<typeof createFloat>, s: number, h: Partial<typeof none> = {}, fps = 60) => { for (let i = 0; i < Math.round(s * fps); i++) f.step(1 / fps, { ...none, ...h }); };
const dice = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

describe('what you can bump into', () => {
  const pill: Solid = { a: [0, 0, 0], b: [10, 0, 0], r: 1 }, slab: Solid = { c: [0, 20, 0], h: [5, 1, 2] };
  it('knows how far away a room is, and which way leads out', () => {
    const g = gap([5, 4, 0], [pill, slab]); expect(g.d).toBeCloseTo(3); expect(g.n[1]).toBeCloseTo(1); expect(gap([13, 0, 0], [pill]).d).toBeCloseTo(2);
    const s = gap([0, 23, 0], [pill, slab]); expect(s.d).toBeCloseTo(2); expect(s.n[1]).toBeCloseTo(1); const corner = gap([8, 25, 2], [slab]); expect(corner.d).toBeCloseTo(5); expect(corner.n[0]).toBeCloseTo(0.6); expect(corner.n[1]).toBeCloseTo(0.8);
  });
  it('leads out by the nearest side from inside, too', () => { const g = gap([0, 20.6, 0], [slab]); expect(g.d).toBeCloseTo(-0.4); expect(g.n).toEqual([0, 1, 0]); const p = gap([5, 0.5, 0], [pill]); expect(p.d).toBeCloseTo(-0.5); expect(p.n[1]).toBeCloseTo(1); });
});

describe('floating', () => {
  it('goes where you look', () => { const f = createFloat([], [0, 0, 0]); fly(f, 6, { y: 1 }); expect(f.me.p[2]).toBeLessThan(-8); expect(Math.abs(f.me.p[0]) + Math.abs(f.me.p[1])).toBeLessThan(0.01); const u = createFloat([], [0, 0, 0]); u.me.pitch = 1.2; fly(u, 6, { y: 1 }); expect(u.me.p[1]).toBeGreaterThan(7); const s = createFloat([], [0, 0, 0]); s.me.yaw = Math.PI / 2; fly(s, 6, { y: 1 }); expect(s.me.p[0]).toBeGreaterThan(8); });
  it('is slow, and a little faster when you want it', () => { const a = createFloat([], [0, 0, 0]), b = createFloat([], [0, 0, 0]); fly(a, 9, { y: 1 }); fly(b, 9, { y: 1, run: true }); expect(len(a.me.v)).toBeGreaterThan(2); expect(len(a.me.v)).toBeLessThan(3.2); expect(len(b.me.v)).toBeGreaterThan(4.5); expect(len(b.me.v)).toBeLessThan(6.5); });
  it('drifts on when you let go, and the small jets bring you softly to rest', () => { const f = createFloat([], [0, 0, 0]); fly(f, 5, { y: 1 }); const from = f.me.p[2], v = -f.me.v[2]; fly(f, 1); expect(-f.me.v[2]).toBeGreaterThan(v * 0.7); let back = 0; for (let i = 0; i < 1200; i++) { const z = f.me.p[2]; f.step(1 / 60, none); back = Math.max(back, f.me.p[2] - z); } expect(back).toBeLessThan(1e-6); expect(len(f.me.v)).toBeLessThan(0.01); expect(from - f.me.p[2]).toBeGreaterThan(4); expect(from - f.me.p[2]).toBeLessThan(15); });
  it('does the same on a slow phone', () => { const a = createFloat(STATION, HATCH), b = createFloat(STATION, HATCH); for (const [f, fps] of [[a, 20], [b, 60]] as const) { fly(f, 6, { y: 1, x: 0.3 }, fps); fly(f, 3, { up: true, y: 0.5 }, fps); fly(f, 4, {}, fps); } expect(len(a.me.p.map((v, i) => v - b.me.p[i]) as P3)).toBeLessThan(0.35); });
  it('looks up and down without falling over', () => { const f = createFloat([], [0, 0, 0]); fly(f, 3, { lookY: 0.05 }); expect(f.me.pitch).toBeLessThan(1.5); fly(f, 6, { lookY: -0.05 }); expect(f.me.pitch).toBeGreaterThan(-1.5); });
});

describe('the station and the line', () => {
  it('never lets you through a wall, whatever the hands do', () => {
    for (let seed = 1; seed <= 8; seed++) { const d = dice(seed * 7919), f = createFloat(STATION, HATCH); let h = none, least = 9; for (let i = 0; i < 30 * 90; i++) { if (i % 45 === 0) h = { x: d() * 2 - 1, y: 1, lookX: (d() - 0.5) * 0.05, lookY: (d() - 0.55) * 0.03, run: d() > 0.4, up: d() > 0.8 }; f.step(1 / 30, h); least = Math.min(least, gap(f.me.p, STATION).d); } expect(least, `seed ${seed}`).toBeGreaterThan(BODY - 0.02); }
  });
  it('touches softly, even at full speed', () => { const wall: Solid[] = [{ c: [0, 0, -30], h: [20, 20, 1] }], f = createFloat(wall, [0, 0, 0]); let hard = 0, bumps = 0; for (let i = 0; i < 900; i++) { f.step(1 / 60, { ...none, y: 1, run: true }); if (f.me.bump > 0) { bumps++; hard = Math.max(hard, f.me.bump); } } expect(bumps).toBeGreaterThan(0); expect(bumps).toBeLessThan(6); expect(hard).toBeLessThan(1.01); expect(f.me.p[2]).toBeGreaterThan(-29 + BODY - 0.01); });
  it('holds you on the line', () => { const f = createFloat([], [0, 0, 0]); let far = 0, taut = 0; for (let i = 0; i < 60 * 60; i++) { f.step(1 / 60, { ...none, y: 1, run: true }); far = Math.max(far, len(f.me.p)); taut = Math.max(taut, f.me.taut); } expect(far).toBeGreaterThan(LINE - 2); expect(far).toBeLessThan(LINE + 2.5); expect(taut).toBeGreaterThan(0.5); });
});

describe('the way home', () => {
  const free = (w: P3[]) => { let least = 99; for (let i = 1; i < w.length; i++) { const a = w[i - 1], b = w[i], l = len([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), n = Math.ceil(l / 0.25); for (let j = i === 1 ? Math.ceil(n * 0.2) : 0; j <= n; j++) least = Math.min(least, gap([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n, a[2] + (b[2] - a[2]) * j / n], STATION).d); } return least; };
  const places: P3[] = [[0, -12.4, -5.6], [32.5, 2.7, 1], [-45, -4, -30], [10, 6, -20], [4, -8, -15], [-6, -9, 2], [20, 3, 10], [38.7, 0, 20], [5, -1, -12], [-20, 12, -36], [3.5, -1, 6], [0, 4, 0]];
  it('leads round every room and wing', () => { for (const p of places) { const w = wayThrough(p, HATCH, STATION); expect(w.length, String(p)).toBeGreaterThan(1); expect(w[w.length - 1]).toEqual(HATCH); expect(free(w), String(p)).toBeGreaterThan(BODY - 0.05); } });
  it('needs no hands, and stops at the hatch', () => { for (const p of places.slice(0, 7)) { const f = createFloat(STATION, HATCH); f.me.p = [...p]; const w = wayThrough(p, HATCH, STATION); let t = 0; while (t < 90 && !follow(f, w, 1 / 30)) t += 1 / 30; expect(t, String(p)).toBeLessThan(45); expect(len(f.me.p.map((v, i) => v - HATCH[i]) as P3)).toBeLessThan(0.5); expect(len(f.me.v)).toBeLessThan(0.8); } });
});

describe('day and night', () => {
  it('sees the edge of the Earth as low as it really is from there', () => { expect(HIGH).toBeCloseTo(420, 0); expect(DIP / D).toBeCloseTo(Math.acos(6371 / (6371 + 420)) / D, 1); expect(heightOfSun([0, 1, 0]) / D).toBeCloseTo(90 + DIP / D, 1); expect(heightOfSun([0, 0, 1]) / D).toBeCloseTo(DIP / D, 1); });
  it('turns the light red, then takes it away', () => { const at = (h: number) => { const a = h * D - DIP; return shine([0, Math.sin(a), Math.cos(a)]); }; expect(at(40)).toEqual({ k: 1, red: 0 }); expect(at(1.5).red).toBeGreaterThan(0.5); expect(at(1.5).k).toBeGreaterThan(0.5); expect(at(-1).k).toBe(0); });
  it('brings the sunset while you are out, and a sunrise after it', () => { let a = 34 * D, t = 0, set = 0, rise = 0; const dt = 1 / 30, beta = 0.35, s = (): P3 => [Math.sin(beta), Math.cos(beta) * Math.cos(a), Math.cos(beta) * Math.sin(a)]; while (t < 600 && !rise) { a -= turnRate(s()) * dt; t += dt; const k = shine(s()).k; if (!set && k === 0) set = t; if (set && k > 0.9) rise = t; } expect(set).toBeGreaterThan(75); expect(set).toBeLessThan(150); expect(rise - set).toBeGreaterThan(40); expect(rise - set).toBeLessThan(100); });
  it('is hot in the sunshine and cold in the shade', () => { expect(warmthAt(1)).toBe(121); expect(warmthAt(0)).toBe(-157); });
  it('flies over India in the night', () => { let over = 0; for (let t = 95; t < 190; t++) { const g = groundAt(t); if (g.lat > 8 && g.lat < 34 && g.lon > 67 && g.lon < 90) over++; } expect(over).toBeGreaterThan(60); });
  it('moves over the ground steadily', () => { for (let t = 0; t < 300; t += 10) { const a = groundAt(t).way, b = groundAt(t + 10).way, c = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) / D; expect(c).toBeGreaterThan(1); expect(c).toBeLessThan(3.5); } });
});

describe('how the station lies over the Earth', () => {
  it('has the Earth below, the Sun in front and above', () => { for (const [e, s] of [[[1, 0, 0], [0.8, 0.02, 0.59]], [[0, 0, -1], [0.55, 0, -0.83]], [[-0.7, 0, 0.71], [-0.98, 0, 0.17]]] as [P3, P3][]) { const f = stationFrame(e, s), dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], l = Math.hypot(...s); expect(dot(f.y, e)).toBeCloseTo(1, 2); expect(dot(f.x, f.y)).toBeCloseTo(0); expect(dot(f.x, f.z)).toBeCloseTo(0); expect([f.y[1] * f.z[2] - f.y[2] * f.z[1], f.y[2] * f.z[0] - f.y[0] * f.z[2], f.y[0] * f.z[1] - f.y[1] * f.z[0]].every((v, i) => Math.abs(v - f.x[i]) < 1e-6)).toBe(true); expect(dot(f.z, s) / l).toBeGreaterThan(0.1); expect(Math.abs(Math.asin(dot(f.x, s) / l)) / D).toBeLessThan(35); } });
});
