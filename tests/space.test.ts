import { beforeEach, expect, test } from 'vitest';
import { ANCHORS, CRAFT, DOOR, DOOR_R, HEARTS, HULL, PARTS, SPACE_FOES, createSpace, heartAt, restartSpace, stepSpace, type Space, type SpaceEvent, type SpaceFoe, type SpaceFoeKind } from '../src/sim/space';
import type { FlightInput } from '../src/sim/flight';
import { seeded } from './helpers';

const still: FlightInput = { moveX: 0, moveZ: 0, lift: 0, yaw: 0, pitch: 0, guns: false, rockets: false };
let s: Space; let rng: () => number;
/** Nobody else around, and nothing about to start. */
beforeEach(() => { rng = seeded(); s = createSpace(); s.queue = 0; s.foes = []; s.phase = 'break'; s.phaseLeft = 999; });
const run = (seconds: number, over: Partial<FlightInput> = {}) => { const out: SpaceEvent[] = []; for (let i = 0; i < Math.round(seconds * 60); i++) out.push(...stepSpace(s, { ...still, ...over }, 1 / 60, rng)); return out; };
/** Time passes, and nobody dies of it. */
const wait = (seconds: number) => { for (let i = 0; i < seconds; i++) { s.craft.hp = 100; run(1, { moveZ: -1 }); } };
const add = (kind: SpaceFoeKind, x: number, y: number, z: number, hp = SPACE_FOES[kind].hp): SpaceFoe => { const c: SpaceFoe = { id: s.nextId++, kind, pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 }, hp, fireIn: 99, turn: 0, away: 0, spot: 0 }; s.foes.push(c); return c; };
const of = <T extends SpaceEvent['type']>(ev: SpaceEvent[], type: T) => ev.filter(e => e.type === type) as Extract<SpaceEvent, { type: T }>[];
const speed = () => Math.hypot(s.craft.vel.x, s.craft.vel.y, s.craft.vel.z);
const begin = (part: number) => { s.part = part; restartSpace(s); };

test('it always drifts on, roars ahead at full thrust and can almost stop', () => {
  run(3); expect(speed()).toBeGreaterThan(CRAFT.drift * 0.8); run(3, { moveZ: 1 }); expect(speed()).toBeGreaterThan(CRAFT.thrust * 0.9); run(4, { moveZ: -1 }); expect(speed()).toBeLessThan(CRAFT.drift * 0.5);
});
test('it flies where you look, straight up too', () => { run(3, { moveZ: 1, pitch: 1.3 }); expect(s.craft.pos.y).toBeGreaterThan(150); run(3, { moveZ: 1, yaw: Math.PI / 2 }); expect(s.craft.pos.x).toBeLessThan(-100); });
test('far from the battle it is turned back gently, never lost', () => { run(60, { moveZ: 1, yaw: Math.PI }); expect(s.craft.pos.z).toBeLessThan(CRAFT.far); expect(s.phase).not.toBe('dead'); });
test('the lances hit what is under the sight, and only that', () => {
  const near = add('darter', 0, 0, -160, 1e5), side = add('darter', 80, 0, -160, 1e5); s.foes.forEach(c => { c.vel = { x: 0, y: 0, z: 0 }; }); const ev = run(0.2, { guns: true });
  expect(of(ev, 'shot').some(e => e.hit)).toBe(true); expect(near.hp).toBeLessThan(1e5); expect(side.hp).toBe(1e5); expect(new Set(of(ev, 'shot').map(e => e.side)).size).toBe(2);
});
test('twelve seekers find different ships by themselves', () => {
  for (let i = 0; i < 6; i++) add('darter', (i - 2.5) * 40, 20, -260); const ev = run(0.1, { rockets: true }); expect(of(ev, 'salvo')).toHaveLength(1); expect(s.rockets).toHaveLength(12); expect(new Set(s.rockets.map(r => r.target)).size).toBe(6);
  expect(of(run(4), 'down').length).toBeGreaterThanOrEqual(4);
});
test('fighters come close, fire where you will be, and break away', () => {
  add('darter', 0, 10, -240).fireIn = 0.2; const ev = run(8); expect(of(ev, 'foeFired').length).toBeGreaterThan(1); const c = s.foes[0]; expect(Math.hypot(c.pos.x - s.craft.pos.x, c.pos.y - s.craft.pos.y, c.pos.z - s.craft.pos.z)).toBeLessThan(260);
});
test('health returns after quiet seconds', () => { s.craft.hp = 40; s.craft.sinceHit = 0; run(2); expect(s.craft.hp).toBe(40); run(8); expect(s.craft.hp).toBe(100); });
test('running into the great ship bumps you off with a scratch', () => {
  begin(2); wait(14); s.foes = s.foes.filter(c => c.kind === 'heart'); const f = s.flagship!; s.craft.pos = { x: f.pos.x, y: f.pos.y + 90, z: f.pos.z }; s.craft.vel = { x: 0, y: -100, z: 0 }; s.craft.hp = 100; const ev = run(1.2, { moveZ: 1, pitch: -1.4 });
  expect(of(ev, 'bump').length).toBeGreaterThan(0); expect(s.craft.hp).toBeGreaterThan(40); const d = { x: s.craft.pos.x - f.pos.x, y: s.craft.pos.y - f.pos.y, z: s.craft.pos.z - f.pos.z }, along = d.x * Math.sin(f.yaw) + d.z * Math.cos(f.yaw); expect(Math.hypot(d.x - along * Math.sin(f.yaw), d.y, d.z - along * Math.cos(f.yaw))).toBeGreaterThan(HULL.radius);
});
test('nobody can fall through the door', () => { s.craft.pos = { x: 0, y: 0, z: DOOR.z + 260 }; run(8, { moveZ: 1 }); expect(Math.hypot(s.craft.pos.x - DOOR.x, s.craft.pos.y - DOOR.y, s.craft.pos.z - DOOR.z)).toBeGreaterThan(DOOR_R * 0.5); });
test('the first part is a swarm, and the door comes after it', () => {
  begin(0); expect(s.queue).toBe(PARTS[0].darters); let downed = 0; for (let i = 0; i < 200 && s.part === 0; i++) { s.foes.forEach(c => { c.hp = 0; }); downed += of(run(0.5), 'down').length; }
  expect(downed).toBe(PARTS[0].darters); expect(s.part).toBe(1); expect(s.foes.filter(c => c.kind === 'anchor')).toHaveLength(ANCHORS.length);
});
test('fighters keep coming until the last anchor breaks', () => {
  begin(1); wait(12); s.craft.hp = 100; expect(s.foes.filter(c => c.kind === 'darter').length).toBeGreaterThan(2);
  const [a, b, c] = s.foes.filter(x => x.kind === 'anchor'); a.hp = b.hp = 0; run(0.1); expect(s.part).toBe(1); expect(s.phase).toBe('flying'); c.hp = 0; const ev = run(0.1); expect(of(ev, 'clear')).toHaveLength(1); expect(s.phase).toBe('break');
});
test('the great ship arrives with four hearts that travel along', () => {
  begin(2); const hearts = s.foes.filter(c => c.kind === 'heart'); expect(hearts).toHaveLength(HEARTS.length); const before = { ...s.flagship!.pos }; run(3); const f = s.flagship!; expect(Math.hypot(f.pos.x - before.x, f.pos.y - before.y, f.pos.z - before.z)).toBeGreaterThan(20);
  for (const h of s.foes.filter(c => c.kind === 'heart')) { const w = heartAt(f, h.spot); expect(Math.hypot(h.pos.x - w.x, h.pos.y - w.y, h.pos.z - w.z)).toBeLessThan(1); }
});
test('putting out the last heart wins, and every fighter dies with it', () => {
  begin(2); wait(10); s.craft.hp = 100; add('darter', 0, 60, -200); s.foes.filter(c => c.kind === 'heart').forEach(c => { c.hp = 0; }); const ev = run(0.1); expect(of(ev, 'won')).toHaveLength(1); expect(s.phase).toBe('won'); expect(s.foes).toHaveLength(0); expect(of(ev, 'down').some(e => e.kind === 'darter')).toBe(true);
  s.craft.hp = 1; run(3); expect(s.phase).toBe('won');
});
test('what you broke before you were lost stays broken', () => {
  begin(2); s.foes = s.foes.filter(c => c.kind !== 'heart' || c.spot > 1); s.foes.find(c => c.spot === 3)!.hp = 900; s.craft.hp = 0; s.phase = 'dead'; restartSpace(s);
  expect(s.foes.filter(c => c.kind === 'heart').map(c => [c.spot, c.hp])).toEqual([[2, SPACE_FOES.heart.hp], [3, 900]]);
  begin(1); s.foes = s.foes.filter(c => c.kind !== 'anchor' || c.spot !== 0); s.phase = 'dead'; restartSpace(s); expect(s.foes.filter(c => c.kind === 'anchor').map(c => c.spot)).toEqual([1, 2]);
  begin(0); s.queue = 9; s.foes = []; s.phase = 'dead'; restartSpace(s); expect(s.queue).toBe(9);
  // A part begun afresh is always whole.
  s.phase = 'flying'; begin(2); expect(s.foes.filter(c => c.kind === 'heart')).toHaveLength(4);
});
test('after being lost you begin the same part again, whole', () => {
  begin(1); s.craft.hp = 1; s.bolts.push({ id: 9999, pos: { ...s.craft.pos }, vel: { x: 0, y: 0, z: 0 }, age: 0 }); const ev = run(0.05); expect(of(ev, 'lost')).toHaveLength(1); expect(s.phase).toBe('dead');
  restartSpace(s); expect(s.part).toBe(1); expect(s.craft.hp).toBe(100); expect(s.phase).toBe('flying'); expect(s.bolts).toHaveLength(0); expect(s.foes.filter(c => c.kind === 'anchor')).toHaveLength(3);
});
test('the great ship is as wide as it looks: wings at the sides bump, open space above does not', () => {
  const near = (x: number, y: number) => { const s = createSpace(); s.part = 2; restartSpace(s, () => 0.5); s.foes = s.foes.filter(c => c.kind !== 'darter'); s.queue = 0; const f = s.flagship!; f.pos = { x: 0, y: -10, z: -820 }; f.yaw = 0; s.craft.pos = { x: f.pos.x + x, y: f.pos.y + y, z: f.pos.z - 60 }; const at = { ...s.craft.pos }; stepSpace(s, { moveX: 0, moveZ: 0, lift: 0, yaw: 0, pitch: 0, guns: false, rockets: false }, 1 / 60, () => 0.5); return Math.hypot(s.craft.pos.x - at.x, s.craft.pos.y - at.y); };
  expect(near(30, 0)).toBeGreaterThan(1); expect(near(-30, 0)).toBeGreaterThan(1); expect(near(0, 30)).toBeLessThan(0.5); expect(near(44, 0)).toBeLessThan(0.5);
});
