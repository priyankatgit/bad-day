import { describe, expect, it } from 'vitest';
import { createAboard, FOOT, STAIR, tread } from '../src/tour/aboard';
import { ankleOf, bonesTo, createGait, HIP, SIDE, type P3, type Pose } from '../src/tour/gait';
import { createWalk, type Legs } from '../src/tour/walk';
import { WORLDS } from '../src/tour/worlds';

const go: Legs = { x: 0, z: -1, run: false, jump: false }, rest: Legs = { ...go, z: 0 }, dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
interface Seen { p: Pose; me: ReturnType<typeof createWalk>['me']; i: number }
/** Walks and looks at every picture. */
function stroll(id: keyof typeof WORLDS, land: (x: number, z: number) => number, secs: number, hands: (t: number, me: Seen['me']) => Legs, look: (s: Seen) => void, start: [number, number, number] = [0, 0, 0], rate = 60) {
  const w = createWalk(WORLDS[id], land), g = createGait({ sole: land }); w.place(...start); for (let i = 0; i < secs * rate; i++) { w.step(1 / rate, hands(i / rate, w.me)); look({ p: g.step(1 / rate, w.me), me: w.me, i }); }
}
/** Where the drawn ankle really is in the world. */
const drawn = ({ p, me }: Seen, i: number): P3 => { const b = p.legs[i], a = ankleOf(b), s = Math.sin(me.yaw), c = Math.cos(me.yaw), x = a[0] + (i ? 1 : -1) * SIDE + p.shift; return [me.x + c * x - s * a[2], me.y + HIP + p.drop + a[1], me.z + s * x + c * a[2]]; };

describe('the leg', () => {
  it('puts the ankle where it is wanted', () => { for (const t of [[0, -0.8, 0], [0.05, -0.7, -0.35], [-0.08, -0.6, 0.4], [0.02, -0.5, -0.1]] as P3[]) expect(dist(ankleOf(bonesTo(t)), t)).toBeLessThan(0.002); });
  it('stretches towards what it cannot reach, and never bends the wrong way', () => { const b = bonesTo([0, -0.9, -0.5]), a = ankleOf(b); expect(Math.hypot(...a)).toBeGreaterThan(0.8); expect(a[2]).toBeLessThan(-0.3); for (let x = -0.6; x < 0.6; x += 0.1) for (let y = -0.8; y < -0.35; y += 0.1) expect(bonesTo([0, y, x]).knee).toBeLessThan(0); });
});

describe('walking', () => {
  it('a boot on the ground stays exactly where it is, until it is lifted', () => {
    for (const [id, run] of [['earth', false], ['earth', true], ['venus', false], ['mars', false]] as const) { const was: (P3 | null)[] = [null, null]; let slid = 0, n = 0; stroll(id, () => 3, 9, () => ({ ...go, run }), s => { s.p.boots.forEach((b, i) => { const at: P3 = [b.x, b.y, b.z]; if (b.down && was[i]) { slid = Math.max(slid, dist(at, was[i]!)); n++; } was[i] = b.down ? at : null; }); }); expect(slid, id).toBeLessThan(1e-6); expect(n).toBeGreaterThan(150); }
  });
  it('and the drawn leg really reaches it', () => { for (const [id, run] of [['earth', false], ['earth', true], ['mars', false], ['titan', false]] as const) { let worst = 0; stroll(id, (x, z) => 3 + 0.25 * Math.sin(x * 0.4) + 0.3 * Math.sin(z * 0.31), 12, () => ({ ...go, run }), s => { if (s.i < 20) return; s.p.boots.forEach((b, i) => { if (!b.down) return; worst = Math.max(worst, dist(drawn(s, i), s.p.ankles[i])); }); }); expect(worst, `${id} ${run}`).toBeLessThan(run ? 0.12 : 0.03); } });
  it('no boot ever goes through the land', () => { const land = (x: number, z: number) => 0.3 * Math.sin(x * 0.7) + 0.35 * Math.sin(z * 0.6); for (const id of ['earth', 'moon'] as const) stroll(id, land, 14, t => ({ ...go, jump: t > 6 && t < 6.1 }), s => { for (const b of s.p.boots) expect(b.y - land(b.x, b.z), `${id} ${s.i}`).toBeGreaterThan(-0.03); }, [0, 0, 0.6]); });
  it('left and right in turn, and one of them always carries you', () => { const order: number[] = [], was = [true, true]; let none = 0; stroll('earth', () => 0, 9, () => ({ ...go, z: -0.6 }), s => { if (s.i > 40 && !s.p.boots.some(b => b.down)) none++; s.p.boots.forEach((b, i) => { if (b.down && !was[i]) order.push(i); was[i] = b.down; }); }); expect(none).toBe(0); expect(order.length).toBeGreaterThan(9); for (let i = 1; i < order.length; i++) expect(order[i]).not.toBe(order[i - 1]); });
  it('nothing jerks: hips and knees move on from picture to picture', () => { for (const id of ['earth', 'moon', 'mars'] as const) { let last: number[] | null = null, worst = 0, at = 0; stroll(id, () => 0, 16, t => (t < 1 || (t > 6 && t < 7.5) || t > 13 ? rest : { ...go, run: t > 9, jump: t > 11 && t < 11.05 }), s => { const now = s.p.legs.flatMap(l => [l.hip, l.knee]).concat(s.p.drop * 4); if (last && s.i > 5) now.forEach((x, k) => { if (Math.abs(x - last![k]) > worst) { worst = Math.abs(x - last![k]); at = s.i; } }); last = now; }); expect(worst, `${id} at ${(at / 60).toFixed(2)} s`).toBeLessThan(0.67); } let worst = 0, last: number[] | null = null; stroll('earth', () => 0, 9, () => ({ ...go, z: -0.7 }), s => { const now = s.p.legs.flatMap(l => [l.hip, l.knee, l.foot]); if (last && s.i > 60) now.forEach((x, k) => { worst = Math.max(worst, Math.abs(x - last![k])); }); last = now; }); expect(worst).toBeLessThan(0.33); });
  it('when you stand still, you stand well: both boots under you and flat', () => { let end: Seen | null = null; stroll('earth', () => 0, 6, t => (t < 3 ? go : rest), s => { end = s; }); const { p, me } = end!; for (const b of p.boots) { expect(b.down).toBe(true); expect(Math.hypot(b.x - me.x, b.z - me.z)).toBeLessThan(0.3); expect(Math.abs(b.pitch)).toBeLessThan(0.05); } });
  it('when you turn on the spot, the boots follow in small steps', () => { stroll('mars', () => 0, 8, (_t, me) => { me.yaw += 0.025; return rest; }, s => { if (s.i > 60) for (const b of s.p.boots) expect(Math.hypot(b.x - s.me.x, b.z - s.me.z)).toBeLessThan(0.36); }); });
});

describe('on the steps of the ship', () => {
  it('each boot lands on the middle of a step, one step after the other, up and down', () => {
    const a = createAboard(() => 5, () => 5), w = createWalk(WORLDS.mars, a.floor, () => [], a), g = createGait(a); w.place(FOOT.x, FOOT.z, -Math.PI / 2); const landed: number[] = [], was = [true, true];
    for (let i = 0; i < 900 && w.me.x > 1.5; i++) { w.step(1 / 60, go); const p = g.step(1 / 60, w.me); p.boots.forEach((b, k) => { expect(b.y, `boot ${k} at ${b.x.toFixed(2)}`).toBeGreaterThan(a.sole(b.x, b.z, w.me.y) - 0.21); if (b.down && !was[k] && b.x > STAIR.x && b.x < STAIR.x + STAIR.n * STAIR.run) { const n = Math.round((b.x - STAIR.x) / STAIR.run + 0.5); expect(Math.abs(b.x - tread(n).x)).toBeLessThan(0.02); expect(b.y - 5).toBeCloseTo(tread(n).y, 3); landed.push(n); } was[k] = b.down; }); }
    expect(landed.length).toBeGreaterThanOrEqual(8); for (let i = 1; i < landed.length; i++) { expect(landed[i]).toBeLessThan(landed[i - 1]); expect(landed[i - 1] - landed[i]).toBeLessThanOrEqual(2); }
  });
});
