import { describe, expect, it } from 'vitest';
import { clear, createDrift, followIn, HEAD, INSIDE, lookOf, roomAt, ROOMS, seesInside, START, sunThrough, THINGS, TOUR, wayInside, type RoomId, RAIL, PERCH, lensLook, railSpeed, PANES } from '../src/tour/rooms';
import { gap, type P3, type Solid } from '../src/tour/eva';
import { STATION } from '../src/tour/outpost';

const none = { x: 0, y: 0, lookX: 0, lookY: 0, run: false, up: false }, len = (v: P3) => Math.hypot(...v), off = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), all = Object.keys(ROOMS) as RoomId[];
const go = (f: ReturnType<typeof createDrift>, s: number, h: Partial<typeof none> = {}, fps = 60) => { for (let i = 0; i < Math.round(s * fps); i++) f.step(1 / fps, { ...none, ...h }); };
const dice = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

describe('the rooms', () => {
  it('fit into the hull that stands there', () => {
    // From everywhere inside it is still a bit to the outer wall, measured with the hull as you feel it from outside.
    const d = dice(11); let seen = 0; for (let i = 0; i < 30000; i++) { const p: P3 = [-1.2 + d() * 10, -10.8 + d() * 7.8, -8.4 + d() * 20.6]; if (clear(p).d < 0.02) continue; seen++; expect(gap(p, STATION).d, String(p.map(v => v.toFixed(2)))).toBeLessThan(-0.05); } expect(seen).toBeGreaterThan(2000);
  });
  it('are joined by doors that leave enough room for you', () => {
    for (const a of all) for (const b of all) { const w = wayInside(ROOMS[a].c, ROOMS[b].c); let least = 9; for (let i = 1; i < w.length; i++) for (let t = 0; t <= 1; t += 0.02) least = Math.min(least, clear(w[i - 1].map((v, k) => v + (w[i][k] - v) * t) as P3).d); expect(least, `${a} to ${b}`).toBeGreaterThan(HEAD); }
  });
  it('know which one you are in', () => { for (const id of all) expect(roomAt(ROOMS[id].c)).toBe(id); expect(roomAt(START)).toBe('table'); });
  it('have plain names', () => { for (const id of all) { expect(ROOMS[id].name.length).toBeGreaterThan(3); expect(ROOMS[id].name + ROOMS[id].sub).not.toMatch(/[—–]/); } });
});

describe('floating inside', () => {
  it('goes where you look, and glides on when you let go', () => { const f = createDrift([0, -4.2, -2]); f.me.yaw = Math.PI; go(f, 2, { y: 1 }); const v = f.me.v[2], z = f.me.p[2]; expect(v).toBeGreaterThan(0.6); expect(v).toBeLessThan(1.6); go(f, 1.5); expect(f.me.p[2] - z).toBeGreaterThan(0.7); expect(f.me.v[2]).toBeGreaterThan(0.2); go(f, 14); expect(len(f.me.v)).toBeLessThan(0.03); });
  it('never lets you out, whatever the hands do', () => {
    for (let seed = 1; seed <= 8; seed++) { const d = dice(seed * 6151), f = createDrift([...START]); let h = none, least = 9; const been = new Set<string>(); for (let i = 0; i < 30 * 120; i++) { if (i % 40 === 0) h = { x: d() * 2 - 1, y: d() > 0.15 ? 1 : -1, lookX: (d() - 0.5) * 0.06, lookY: (d() - 0.5) * 0.04, run: d() > 0.5, up: d() > 0.85 }; if (d() > 0.997) f.turn(); f.step(1 / 30, h); least = Math.min(least, clear(f.me.p).d); been.add(roomAt(f.me.p)); } expect(least, `seed ${seed}`).toBeGreaterThan(HEAD - 0.04); expect(been.size).toBeGreaterThan(0); }
  });
  it('touches the walls softly', () => { const f = createDrift([0, -4.2, 0]); f.me.yaw = Math.PI / 2; let hard = 0, n = 0; for (let i = 0; i < 400; i++) { f.step(1 / 60, { ...none, y: 1, run: true }); if (f.me.bump > 0) { n++; hard = Math.max(hard, f.me.bump); } } expect(n).toBeLessThan(5); expect(hard).toBeLessThan(0.9); expect(f.me.p[0]).toBeLessThan(1.06 - HEAD + 0.03); });
  it('finds the door even if you aim a little beside it', () => { for (const [x, y] of [[0.6, 0.5], [-0.7, 0], [0.3, -0.7], [-0.6, 0.6]]) { const f = createDrift([x, -4.2 + y, 2.5]); f.me.yaw = Math.PI; go(f, 7, { y: 1 }); expect(roomAt(f.me.p), `${x} ${y}`).toBe('sleep'); } const down = createDrift([0.5, -4.1, -5.3]); down.me.pitch = -1.35; go(down, 9, { y: 1 }); expect(roomAt(down.me.p)).toBe('cupola'); });
  it('does the same on a slow phone', () => { const a = createDrift([0, -4.2, -2]), b = createDrift([0, -4.2, -2]); for (const [f, fps] of [[a, 20], [b, 60]] as const) { f.me.yaw = Math.PI; go(f, 4, { y: 1, x: 0.1 }, fps); go(f, 2, {}, fps); } expect(off(a.me.p, b.me.p)).toBeLessThan(0.3); });
  it('pulls hand over hand', () => { const f = createDrift([0, -4.2, -2]); f.me.yaw = Math.PI; let hands = 0; for (let i = 0; i < 60 * 5; i++) { f.step(1 / 60, { ...none, y: 1 }); hands += f.me.hand ? 1 : 0; } expect(hands).toBeGreaterThan(1); expect(hands).toBeLessThan(8); go(f, 6); let still = 0; for (let i = 0; i < 120; i++) { f.step(1 / 60, none); still += f.me.hand ? 1 : 0; } expect(still).toBe(0); });
});

describe('turning over', () => {
  it('keeps your eyes where they were, and only turns the world', () => {
    const f = createDrift([0, -4.2, 1]); f.me.yaw = 0.7; f.me.pitch = 0.3; const was = lookOf(f.me); f.turn(); const now = lookOf(f.me); for (let i = 0; i < 3; i++) expect(now[i]).toBeCloseTo(was[i], 6); expect(f.me.over).toBe(true); expect(f.me.roll).toBeCloseTo(Math.PI); go(f, 4); expect(f.me.roll).toBeCloseTo(0, 3); f.turn(); go(f, 4); expect(f.me.over).toBe(false); const back = lookOf(f.me); for (let i = 0; i < 3; i++) expect(back[i]).toBeCloseTo(was[i], 6);
  });
  it('still floats the way you look', () => { const f = createDrift([0, -4.2, -2]); f.me.yaw = Math.PI; f.turn(); go(f, 3); const z = f.me.p[2]; go(f, 2, { y: 1 }); expect(f.me.p[2] - z).toBeGreaterThan(0.8); /* What is to your right is now on the other side of the room. */ const g = createDrift([0, -4.2, 1]); g.turn(); go(g, 3); go(g, 1, { x: 1 }); expect(g.me.p[0]).toBeLessThan(-0.1); });
});

describe('the way to a place', () => {
  it('needs no hands', () => { const from: P3[] = [START, [7.8, -4.4, 9.4], [0.4, -4, 11], [0.3, -10.3, -5.4]], to: P3[] = [[0, -10.2, -5.6], [0.5, -4.3, 7.4], START]; for (const a of from) for (const b of to) { const f = createDrift([...a]), w = wayInside(a, b); let t = 0, least = 9; while (t < 90 && !followIn(f, w, 1 / 30, 1.6)) { t += 1 / 30; least = Math.min(least, clear(f.me.p).d); } expect(t, `${a} to ${b}`).toBeLessThan(60); expect(off(f.me.p, b)).toBeLessThan(0.4); expect(least).toBeGreaterThan(HEAD - 0.05); } });
});

describe('what there is to see', () => {
  it('has a story in every room, short and plain', () => {
    for (const id of all) expect(INSIDE.some(o => roomAt(o.stand) === id), id).toBe(true);
    for (const o of INSIDE) { expect(o.story.length, o.id).toBeLessThan(150); expect(o.name.length, o.id).toBeLessThan(24); expect(o.name + o.story, o.id).not.toMatch(/[—–]/); }
    expect(new Set(INSIDE.map(o => o.id)).size).toBe(INSIDE.length);
  });
  it('can be seen from the place it is meant for, and not through walls', () => {
    for (const o of INSIDE) { expect(clear(o.stand).d, o.id).toBeGreaterThan(HEAD - 0.01); expect(seesInside(o.stand, o.at, o.size), o.id).toBe(true); expect(off(o.stand, o.at) - o.size, o.id).toBeLessThan(o.near); }
    const bed = INSIDE.find(o => o.id === 'bed')!; expect(seesInside([0, -4.2, -7], bed.at, bed.size)).toBe(false); expect(seesInside([0, -9, -5.6], INSIDE.find(o => o.id === 'flame')!.at, 0.3)).toBe(false);
  });
  it('leads you through every room when you lean back, and ends at the great window', () => { const seen = TOUR.map(s => roomAt(s.p)); for (const id of all) expect(seen).toContain(id); expect(seen[seen.length - 1]).toBe('cupola'); for (const s of TOUR) expect(clear(s.p).d).toBeGreaterThan(HEAD - 0.01); const s = TOUR.reduce((a, b) => a + b.stay, 0); expect(s).toBeGreaterThan(40); expect(s).toBeLessThan(150); });
  it('leaves room round everything that stands in the way', () => { for (const t of THINGS as Solid[]) if ('c' in t) expect(clear(t.c, []).d).toBeGreaterThan(-0.1); });
});

describe('the Sun in the seven windows', () => {
  const D = Math.PI / 180, way = (az: number, el: number): P3 => [Math.cos(el * D) * Math.sin(az * D), Math.sin(el * D), Math.cos(el * D) * Math.cos(az * D)];
  it('shines in from the side and from below, never from above', () => { const eye: P3 = [0, -10.3, -5.6]; for (let i = 0; i < 6; i++) expect(sunThrough(eye, way(i * 60, -5)), `window ${i}`).toBe(true); expect(sunThrough(eye, [0, -1, 0])).toBe(true); expect(sunThrough(eye, way(0, 60))).toBe(false); expect(sunThrough(eye, [0, 1, 0])).toBe(false); });
  it('is cut by the frames between them', () => { const eye: P3 = [0, -10.3, -5.6]; for (let i = 0; i < 6; i++) expect(sunThrough(eye, way(30 + i * 60, -5)), `frame ${i}`).toBe(false); });
  it('does not reach the rooms above while it stands low', () => { expect(sunThrough([0.9, -7, -5.6], way(270, -15))).toBe(false); expect(sunThrough([0, -4.2, -5.6], way(0, -18))).toBe(false); expect(sunThrough([0, -4.2, -5.6], [0, -1, 0])).toBe(true); });
  it('draws a patch on the wall across', () => { let n = 0; for (let y = -9.7; y < -8.9; y += 0.02) if (sunThrough([-0.93 * Math.sin(60 * D), y, -5.6 - 0.93 * Math.cos(60 * D)], way(60, -20))) n++; expect(n).toBeGreaterThan(3); });
});

describe('the lens on its way in', () => {
  it('comes from below, through the middle of the round pane, and touches nothing', () => {
    for (let s = 0; s <= RAIL.long; s += 0.05) { const p = RAIL.at(s); if (p[1] < PANES.y2 - 1.6) expect(gap(p, STATION).d, p.map(v => v.toFixed(1)).join(' ')).toBeGreaterThan(1); else if (p[1] < PANES.y2 + 0.24) expect(Math.hypot(p[0], p[2] - PANES.z)).toBeLessThan(0.16); else expect(clear(p).d).toBeGreaterThan(0.22); }
    expect(RAIL.at(0)).toEqual(PERCH); expect(Math.hypot(...RAIL.at(RAIL.long).map((v, i) => v - START[i]))).toBeLessThan(0.01);
  });
  it('looks up at the light, and then along the rooms, without a jerk', () => { let was = lensLook(RAIL.at(0)); expect(was.pitch).toBeGreaterThan(0.4); let top = 0; for (let s = 0.05; s <= RAIL.long; s += 0.05) { const l = lensLook(RAIL.at(s)); expect(Math.abs(l.pitch - was.pitch)).toBeLessThan(0.06); expect(Math.abs(l.yaw - was.yaw)).toBeLessThan(0.06); top = Math.max(top, l.pitch); was = l; } expect(top).toBeGreaterThan(1.5); expect(was.pitch).toBeLessThan(0.02); expect(was.yaw).toBeCloseTo(Math.PI, 1); });
  it('gets slower the closer it comes', () => { let s = 0, t = 0, v = 0; while (s < RAIL.long - 0.02 && t < 60) { v += (Math.min(railSpeed(RAIL.long - s), v + 0.1) - v); s += v / 60; t += 1 / 60; } expect(t).toBeGreaterThan(9); expect(t).toBeLessThan(17); expect(v).toBeLessThan(0.4); });
});
