import { beforeEach, expect, test } from 'vitest';
import { AIR_WAVES, FOES, createFlight, restartFlight, stepFlight, type Flight, type FlightEvent, type FlightInput, type Foe, type FoeKind } from '../src/sim/flight';
import { seeded } from './helpers';

const still: FlightInput = { moveX: 0, moveZ: 0, lift: 0, yaw: 0, pitch: 0, guns: false, rockets: false };
const tower = { x: 0, z: -60, w: 20, d: 20, h: 50 };
let f: Flight; let rng: () => number;
beforeEach(() => { rng = seeded(); f = createFlight([tower], { x: 0, y: 30, z: 0 }); f.queue = []; f.phase = 'break'; f.phaseLeft = 999; });
const run = (seconds: number, over: Partial<FlightInput> = {}) => { const out: FlightEvent[] = []; for (let i = 0; i < Math.round(seconds * 60); i++) out.push(...stepFlight(f, { ...still, ...over }, 1 / 60, rng)); return out; };
const add = (kind: FoeKind, x: number, y: number, z: number, hp = FOES[kind].hp): Foe => { const c: Foe = { id: f.nextId++, kind, pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 }, hp, fireIn: 99, spawnIn: 99, turn: 0, away: 0 }; f.foes.push(c); return c; };
const of = <T extends FlightEvent['type']>(ev: FlightEvent[], type: T) => ev.filter(e => e.type === type) as Extract<FlightEvent, { type: T }>[];

test('it flies where you look, picks up speed, and slows down by itself', () => {
  run(2, { moveZ: 1, yaw: Math.PI }); const v = Math.hypot(f.heli.vel.x, f.heli.vel.z); expect(f.heli.pos.z).toBeGreaterThan(20); expect(v).toBeGreaterThan(20);
  run(3, { yaw: Math.PI }); expect(Math.hypot(f.heli.vel.x, f.heli.vel.z)).toBeLessThan(2);
});
test('it hangs in the air with hands off, climbs and sinks on demand', () => {
  run(3); expect(f.heli.pos.y).toBeCloseTo(30, 0); run(1.5, { lift: 1 }); const up = f.heli.pos.y; expect(up).toBeGreaterThan(38); run(2, { lift: -1 }); expect(f.heli.pos.y).toBeLessThan(up - 8);
});
test('it leans into its moves', () => {
  run(0.6, { moveX: 1 }); expect(Math.abs(f.heli.roll)).toBeGreaterThan(0.12); run(0.6, { moveX: -1 }); expect(Math.abs(f.heli.roll)).toBeGreaterThan(0.02); run(2); expect(Math.abs(f.heli.roll)).toBeLessThan(0.05);
});
test('buildings stop it with a scrape, not with death', () => {
  const ev = run(4, { moveZ: 1 }); expect(f.heli.pos.z).toBeGreaterThan(-50); expect(of(ev, 'scrape').length).toBeGreaterThan(0); expect(f.heli.hp).toBeLessThan(100); expect(f.heli.hp).toBeGreaterThan(50); expect(f.phase).not.toBe('dead');
});
test('a bridge can be flown under, over, and shot under', () => {
  f.boxes = [{ x: 0, z: -60, w: 80, d: 8, h: 0, low: -2 }]; f.heli.pos.y = -12; const ev = run(4, { moveZ: 1 }); expect(f.heli.pos.z).toBeLessThan(-70); expect(of(ev, 'scrape')).toHaveLength(0);
  f.heli = { ...f.heli, pos: { x: 0, y: -4, z: -40 }, vel: { x: 0, y: 0, z: 0 } }; run(3, { moveZ: 1 }); expect(f.heli.pos.y < -4.4 || f.heli.pos.z > -53.1).toBe(true);
  f.heli = { ...f.heli, pos: { x: 0, y: -14, z: 0 }, vel: { x: 0, y: 0, z: 0 } }; const c = add('carrier', 0, -14, -110); run(0.3, { guns: true }); expect(c.hp).toBeLessThan(FOES.carrier.hp);
});
test('it can fly over a building, and never leaves the city or goes under the street', () => {
  f.heli.pos.y = 60; run(3, { moveZ: 1 }); expect(f.heli.pos.z).toBeLessThan(-60);
  run(20, { moveZ: 1, lift: 1 }); expect(Math.hypot(f.heli.pos.x, f.heli.pos.z)).toBeLessThanOrEqual(261); expect(f.heli.pos.y).toBeLessThanOrEqual(131); run(14, { lift: -1 }); expect(f.heli.pos.y).toBeGreaterThanOrEqual(-25);
});
test('the guns hit what is in the sights, but not through a building', () => {
  f.heli.pos.y = 70; const c = add('carrier', 0, 70, -40); const ev = run(0.5, { guns: true }); expect(of(ev, 'shot').length).toBeGreaterThan(5); expect(c.hp).toBeLessThan(FOES.carrier.hp);
  f.heli.pos.y = 30; f.foes = []; const hidden = add('carrier', 0, 30, -100); run(0.5, { guns: true }); expect(hidden.hp).toBe(FOES.carrier.hp);
});
test('six rockets leave together, find different targets, and wait before the next salvo', () => {
  f.heli.pos.y = 80; for (let i = 0; i < 6; i++) add('darter', (i - 2.5) * 9, 80, -70); const ev = run(0.3, { rockets: true }); expect(of(ev, 'salvo')).toHaveLength(1); expect(f.rockets).toHaveLength(6);
  const later = run(3); expect(of(later, 'down').length).toBeGreaterThanOrEqual(5); run(1.2); expect(f.rockets).toHaveLength(0);
});
test('darters come in, fire bolts that can be dodged, and break away', () => {
  f.heli.pos.y = 90; const d = add('darter', 0, 90, -90); d.fireIn = 0; const ev = run(3); expect(of(ev, 'foeFired').length).toBeGreaterThan(0); expect(Math.hypot(d.pos.x - f.heli.pos.x, d.pos.y - f.heli.pos.y, d.pos.z - f.heli.pos.z)).toBeGreaterThan(3);
  f.foes = []; f.bolts = [{ id: 77, pos: { x: 0, y: 90, z: -20 }, vel: { x: 0, y: 0, z: 40 }, age: 0 }]; run(1); expect(f.heli.hp).toBeLessThan(100);
  f.heli.hp = 100; f.bolts = [{ id: 78, pos: { x: 14, y: 90, z: f.heli.pos.z - 20 }, vel: { x: 0, y: 0, z: 40 }, age: 0 }]; run(1); expect(f.heli.hp).toBe(100);
});
test('a carrier lets out darters, and falls burning into the streets', () => {
  f.heli.pos.y = 90; const c = add('carrier', 60, 80, -120); c.spawnIn = 0.1; run(0.5); expect(f.foes.filter(x => x.kind === 'darter').length).toBeGreaterThan(0);
  c.hp = 1; f.foes = [c]; f.heli.pos = { x: 60, y: 80, z: -60 }; const ev = run(0.3, { guns: true }); expect(of(ev, 'down')[0].kind).toBe('carrier'); expect(f.foes).not.toContain(c);
});
test('a carrier fires whole volleys at whoever comes near', () => {
  f.heli.pos.y = 90; const c = add('carrier', 0, 95, -110); c.fireIn = 0.1; expect(of(run(1), 'foeFired').length).toBeGreaterThanOrEqual(5); c.fireIn = 0.1; c.pos = { x: 0, y: 95, z: -400 }; c.vel = { x: 0, y: 0, z: 0 }; expect(of(run(1), 'foeFired')).toHaveLength(0);
});
test('health comes back after quiet seconds; at zero the flight ends and can start again', () => {
  f.heli.hp = 50; f.heli.sinceHit = 0; run(8); expect(f.heli.hp).toBeGreaterThan(60);
  f.heli.hp = 3; f.bolts = [{ id: 5, pos: { x: f.heli.pos.x, y: f.heli.pos.y, z: f.heli.pos.z - 4 }, vel: { x: 0, y: 0, z: 40 }, age: 0 }]; const ev = run(0.5); expect(of(ev, 'crashed')).toHaveLength(1); expect(f.phase).toBe('dead');
  f.wave = 1; restartFlight(f, rng); expect(f.phase).toBe('flying'); expect(f.wave).toBe(1); expect(f.heli.hp).toBe(100); expect(f.bolts).toHaveLength(0);
});
test('a crash ends the flight, even in the very step a wave would begin or the last foe falls', () => {
  const bolt = () => ({ id: 5, pos: { x: 0, y: f.heli.pos.y, z: f.heli.pos.z - 1 }, vel: { x: 0, y: 0, z: 40 }, age: 0 });
  f.phaseLeft = 0; f.heli.hp = 3; f.bolts = [bolt()]; run(1 / 60); expect(f.phase).toBe('dead'); expect(f.wave).toBe(0);
  restartFlight(f, rng); f.queue = []; f.heli.hp = 3; f.bolts = [bolt()]; run(1 / 60); expect(f.phase).toBe('dead');
});
test('waves follow each other, and the last one wins', () => {
  f = createFlight([tower], { x: 0, y: 80, z: 0 }); let won = 0; const seen = new Set<number>();
  for (let i = 0; i < 60 * 400 && !won; i++) { seen.add(f.wave); f.heli.hp = 100; for (const c of f.foes) if (c.kind === 'carrier' ? i % 300 === 0 : i % 40 === 0) c.hp = 0; won += of(stepFlight(f, still, 1 / 60, rng), 'won').length; }
  expect(won).toBe(1); expect([...seen]).toEqual(AIR_WAVES.map((_, i) => i));
});
test('after the last ship falls it keeps flying, and nothing can hurt it any more', () => {
  f.phase = 'won'; f.heli.vel = { x: 0, y: 0, z: 20 }; const z = f.heli.pos.z, ev = run(0.5, { yaw: Math.PI, moveZ: 1, guns: true }); expect(f.heli.pos.z).toBeGreaterThan(z + 5); expect(of(ev, 'shot')).toHaveLength(0); expect(f.phase).toBe('won'); expect(f.heli.hp).toBe(100);
});
