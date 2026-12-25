import type { Vec3 } from './types';

/** The helicopter over the city. Metres and seconds, y up, y 0 is the hero's roof. */
export interface Box { x: number; z: number; w: number; d: number; /** Height of the top. */ h: number; /** Height of the underside, for bridges. Without it, it stands on the ground. */ low?: number }
export type FoeKind = 'darter' | 'carrier';
export const FOES: Record<FoeKind, { hp: number; radius: number; speed: number }> = { darter: { hp: 60, radius: 2.2, speed: 29 }, carrier: { hp: 1900, radius: 9, speed: 5 } };
export const AIR_WAVES: { darters: number; carriers: number; interval: number }[] = [{ darters: 26, carriers: 0, interval: 0.9 }, { darters: 28, carriers: 2, interval: 0.9 }, { darters: 44, carriers: 3, interval: 0.7 }];
export const HELI = { speed: 34, back: 18, slide: 22, lift: 14, grip: 2.2, radius: 3, hp: 100, far: 260, low: -25, high: 130 };
export const AIR_GUN = { every: 0.06, damage: 14, range: 230, girth: 1 }, SALVO = { count: 6, every: 3, speed: 78, damage: 130, blast: 6.5, seconds: 4 }, BOLT = { speed: 58, damage: 5, reach: 2.6, seconds: 5 };
const MAX_DARTERS = 18, BREAK = 4;

export interface FlightInput { moveX: number; moveZ: number; lift: number; yaw: number; pitch: number; guns: boolean; rockets: boolean }
export interface Foe { id: number; kind: FoeKind; pos: Vec3; vel: Vec3; hp: number; fireIn: number; spawnIn: number; turn: number; /** Seconds left of breaking away. */ away: number; /** Shots left in a carrier's volley. */ volley?: number }
export interface Flying { id: number; pos: Vec3; vel: Vec3; age: number }
export interface HomingRocket extends Flying { target: number }
export type FlightEvent =
  | { type: 'shot'; side: 1 | -1; from: Vec3; to: Vec3; hit: 'foe' | 'wall' | null } | { type: 'salvo' } | { type: 'boom'; pos: Vec3 }
  | { type: 'foeHit'; id: number; pos: Vec3 } | { type: 'foeFired'; pos: Vec3 } | { type: 'down'; id: number; kind: FoeKind; pos: Vec3; vel: Vec3 }
  | { type: 'heliHit'; from: Vec3; amount: number } | { type: 'scrape'; pos: Vec3; hard: number } | { type: 'crashed' } | { type: 'airWave'; wave: number } | { type: 'airClear' } | { type: 'won' };
export interface Flight {
  heli: { pos: Vec3; vel: Vec3; yaw: number; pitch: number; roll: number; nose: number; hp: number; sinceHit: number; gunIn: number; salvoIn: number; side: 1 | -1; scrapeIn: number };
  boxes: Box[]; start: Vec3; foes: Foe[]; rockets: HomingRocket[]; bolts: Flying[]; wave: number; queue: FoeKind[]; spawnIn: number; nextId: number; phase: 'flying' | 'break' | 'dead' | 'won'; phaseLeft: number; stats: { downed: number; time: number };
}
type Rng = () => number;

const add = (a: Vec3, b: Vec3, k: number): Vec3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k }), sub = (a: Vec3, b: Vec3): Vec3 => add(a, b, -1), len = (a: Vec3) => Math.hypot(a.x, a.y, a.z), unit = (a: Vec3): Vec3 => { const d = len(a) || 1; return { x: a.x / d, y: a.y / d, z: a.z / d }; }, dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const toward = (v: Vec3, want: Vec3, k: number) => { v.x += (want.x - v.x) * k; v.y += (want.y - v.y) * k; v.z += (want.z - v.z) * k; };
export const flightAim = (yaw: number, pitch: number): Vec3 => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });

const fresh = (start: Vec3): Flight['heli'] => ({ pos: { ...start }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, roll: 0, nose: 0, hp: HELI.hp, sinceHit: 9, gunIn: 0, salvoIn: 0, side: 1, scrapeIn: 0 });
/** Carriers are spread through the wave, not all at once. */
function queueFor(wave: number): FoeKind[] { const w = AIR_WAVES[wave], q: FoeKind[] = Array(w.darters).fill('darter'); for (let i = 0; i < w.carriers; i++) q.splice(Math.floor(i * q.length / w.carriers), 0, 'carrier'); return q; }
export const createFlight = (boxes: Box[], start: Vec3): Flight => ({ heli: fresh(start), boxes, start: { ...start }, foes: [], rockets: [], bolts: [], wave: 0, queue: queueFor(0), spawnIn: 1, nextId: 1, phase: 'flying', phaseLeft: 0, stats: { downed: 0, time: 0 } });
export function restartFlight(f: Flight, _rng: Rng = Math.random): void { f.heli = fresh(f.start); f.foes = []; f.rockets = []; f.bolts = []; f.queue = queueFor(f.wave); f.spawnIn = 1; f.phase = 'flying'; }

/** Distance along a ray to the first building, or Infinity. */
export function hitBoxes(boxes: Box[], o: Vec3, d: Vec3): number {
  let best = Infinity;
  for (const b of boxes) {
    let near = 0, far = best; const side = (p: number, v: number, lo: number, hi: number) => { if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) far = -1; return; } const a = (lo - p) / v, c = (hi - p) / v; near = Math.max(near, Math.min(a, c)); far = Math.min(far, Math.max(a, c)); };
    side(o.x, d.x, b.x - b.w / 2, b.x + b.w / 2); side(o.z, d.z, b.z - b.d / 2, b.z + b.d / 2); side(o.y, d.y, b.low ?? -400, b.h); if (near <= far && near < best) best = near;
  }
  return best;
}
const inside = (boxes: Box[], p: Vec3, r = 0) => boxes.find(b => p.y < b.h + r && p.y > (b.low ?? -400) - r && Math.abs(p.x - b.x) < b.w / 2 + r && Math.abs(p.z - b.z) < b.d / 2 + r);
function hitSphere(o: Vec3, d: Vec3, c: Vec3, r: number): number { const m = sub(o, c), b = dot(m, d), k = dot(m, m) - r * r, disc = b * b - k; if (disc < 0 || (k > 0 && b > 0)) return Infinity; return Math.max(0, -b - Math.sqrt(disc)); }

function hurtHeli(f: Flight, amount: number, events: FlightEvent[]): void {
  if (f.phase === 'dead' || f.phase === 'won') return; f.heli.hp = Math.max(0, f.heli.hp - amount); f.heli.sinceHit = 0; if (f.heli.hp <= 0) { f.phase = 'dead'; events.push({ type: 'crashed' }); }
}
function fly(f: Flight, i: FlightInput, dt: number, events: FlightEvent[]): void {
  const h = f.heli, ahead = flightAim(i.yaw, i.pitch), s = Math.sin(i.yaw), c = Math.cos(i.yaw), go = i.moveZ > 0 ? HELI.speed * i.moveZ : HELI.back * i.moveZ, turn = Math.atan2(Math.sin(i.yaw - h.yaw), Math.cos(i.yaw - h.yaw)) / Math.max(dt, 1e-3);
  toward(h.vel, { x: ahead.x * go + c * i.moveX * HELI.slide, y: ahead.y * go * 0.8 + i.lift * HELI.lift, z: ahead.z * go - s * i.moveX * HELI.slide }, 1 - Math.exp(-dt * HELI.grip));
  h.yaw = i.yaw; h.pitch = i.pitch; const lean = 1 - Math.exp(-dt * 4); h.roll += (-i.moveX * 0.34 + Math.max(-0.3, Math.min(0.3, turn * 0.12)) - h.roll) * lean; h.nose += (-i.moveZ * 0.2 - h.nose) * lean;
  h.pos = add(h.pos, h.vel, dt); h.scrapeIn = Math.max(0, h.scrapeIn - dt);
  for (const b of f.boxes) {
    const r = HELI.radius, dx = h.pos.x - b.x, dz = h.pos.z - b.z, px = b.w / 2 + r - Math.abs(dx), pz = b.d / 2 + r - Math.abs(dz), top = b.h + 2 - h.pos.y, under = h.pos.y + r - (b.low ?? -400), py = Math.min(top, under); if (px <= 0 || pz <= 0 || py <= 0) continue;
    const axis = py <= px && py <= pz ? 'y' : px < pz ? 'x' : 'z', way = axis === 'y' ? (top < under ? 1 : -1) : axis === 'x' ? Math.sign(dx) || 1 : Math.sign(dz) || 1, hard = -h.vel[axis] * way; h.pos[axis] += way * (axis === 'y' ? py : axis === 'x' ? px : pz); if (hard > 0) h.vel[axis] *= -0.35;
    if (hard > 5 && h.scrapeIn <= 0) { h.scrapeIn = 0.5; events.push({ type: 'scrape', pos: { ...h.pos }, hard }); hurtHeli(f, Math.min(12, hard * 0.3), events); }
  }
  const flat = Math.hypot(h.pos.x, h.pos.z); if (flat > HELI.far) { const k = HELI.far / flat; h.pos.x *= k; h.pos.z *= k; const out = (h.vel.x * h.pos.x + h.vel.z * h.pos.z) / HELI.far ** 2; if (out > 0) { h.vel.x -= h.pos.x * out; h.vel.z -= h.pos.z * out; } }
  if (h.pos.y > HELI.high) { h.pos.y = HELI.high; h.vel.y = Math.min(0, h.vel.y); } if (h.pos.y < HELI.low) { h.pos.y = HELI.low; h.vel.y = Math.max(0, h.vel.y); }
  h.sinceHit += dt; if (h.sinceHit > 4) h.hp = Math.min(HELI.hp, h.hp + 14 * dt);
}
/** Where the barrels and rocket pods sit, to the left and right below the nose. */
const mount = (f: Flight, side: number, out = 1.3): Vec3 => { const h = f.heli; return { x: h.pos.x + Math.cos(h.yaw) * side * out, y: h.pos.y - 0.9, z: h.pos.z - Math.sin(h.yaw) * side * out }; };

function guns(f: Flight, i: FlightInput, dt: number, events: FlightEvent[], rng: Rng): void {
  const h = f.heli, aim = flightAim(i.yaw, i.pitch); h.gunIn -= dt; h.salvoIn = Math.max(0, h.salvoIn - dt);
  if (!i.guns) h.gunIn = Math.max(h.gunIn, 0);
  while (i.guns && h.gunIn <= 0) {
    h.gunIn += AIR_GUN.every; h.side = h.side > 0 ? -1 : 1; const d = unit({ x: aim.x + (rng() - 0.5) * 0.014, y: aim.y + (rng() - 0.5) * 0.014, z: aim.z + (rng() - 0.5) * 0.014 }), wall = hitBoxes(f.boxes, h.pos, d); let best = Math.min(AIR_GUN.range, wall), foe: Foe | null = null;
    for (const c of f.foes) { const k = hitSphere(h.pos, d, c.pos, FOES[c.kind].radius + AIR_GUN.girth); if (k < best) { best = k; foe = c; } }
    const to = add(h.pos, d, best); events.push({ type: 'shot', side: h.side, from: mount(f, h.side), to, hit: foe ? 'foe' : wall <= best ? 'wall' : null }); if (foe) { foe.hp -= AIR_GUN.damage; events.push({ type: 'foeHit', id: foe.id, pos: to }); }
  }
  if (!i.rockets || h.salvoIn > 0) return; h.salvoIn = SALVO.every; events.push({ type: 'salvo' });
  const seen = f.foes.map(c => { const to = sub(c.pos, h.pos); return { c, d: len(to), cos: dot(unit(to), aim) }; }).filter(x => x.cos > 0.6 && x.d < 220).sort((a, b) => b.cos - a.cos);
  for (let n = 0; n < SALVO.count; n++) { const side = n % 2 ? 1 : -1, fan = side * (0.16 + Math.floor(n / 2) * 0.12), c = Math.cos(i.yaw), s = Math.sin(i.yaw), d = unit({ x: aim.x + c * fan, y: aim.y + 0.1 + (n % 3) * 0.07, z: aim.z - s * fan }); f.rockets.push({ id: f.nextId++, pos: mount(f, side, 1.8), vel: add({ x: 0, y: 0, z: 0 }, d, SALVO.speed * 0.6), age: 0, target: seen.length ? seen[n % seen.length].c.id : 0 }); }
}
function stepRockets(f: Flight, dt: number, events: FlightEvent[]): void {
  for (const r of [...f.rockets]) {
    r.age += dt; let c = f.foes.find(x => x.id === r.target); if (!c && f.foes.length) { let near = 90; for (const x of f.foes) { const d = len(sub(x.pos, r.pos)); if (d < near && dot(unit(sub(x.pos, r.pos)), unit(r.vel)) > 0.2) { near = d; c = x; } } r.target = c?.id ?? 0; }
    const v = Math.min(SALVO.speed, len(r.vel) + 90 * dt); let d = unit(r.vel); if (c) { const lead = add(c.pos, c.vel, len(sub(c.pos, r.pos)) / v), want = unit(sub(lead, r.pos)); toward(d, want, 1 - Math.exp(-dt * Math.min(14, r.age * 22))); d = unit(d); }
    r.vel = { x: d.x * v, y: d.y * v, z: d.z * v }; const step = v * dt, hit = (c && hitSphere(r.pos, d, c.pos, FOES[c.kind].radius + 0.8) <= step) || hitBoxes(f.boxes, r.pos, d) <= step; r.pos = add(r.pos, r.vel, dt);
    if (!hit && r.age < SALVO.seconds) continue; f.rockets.splice(f.rockets.indexOf(r), 1); events.push({ type: 'boom', pos: { ...r.pos } });
    for (const x of f.foes) { const k = len(sub(x.pos, r.pos)) - FOES[x.kind].radius; if (k < SALVO.blast) x.hp -= SALVO.damage * (1 - 0.6 * Math.max(0, k) / SALVO.blast); }
  }
}
/** A bolt toward where the helicopter will be. spread: how far off it may go, in parts of the distance. */
function shootAt(f: Flight, from: Vec3, spread: number, events: FlightEvent[], rng: Rng): void {
  const d = len(sub(f.heli.pos, from)), to = add(f.heli.pos, f.heli.vel, d / BOLT.speed * 0.95), off = () => (rng() - 0.5) * d * spread; f.bolts.push({ id: f.nextId++, pos: { ...from }, vel: add({ x: 0, y: 0, z: 0 }, unit({ x: to.x - from.x + off(), y: to.y - from.y + off(), z: to.z - from.z + off() }), BOLT.speed), age: 0 }); events.push({ type: 'foeFired', pos: { ...from } });
}
function stepFoes(f: Flight, dt: number, events: FlightEvent[], rng: Rng): void {
  const h = f.heli, room = f.foes.filter(c => c.kind === 'darter').length;
  for (const c of [...f.foes]) {
    const s = FOES[c.kind], to = sub(h.pos, c.pos), d = len(to) || 1, dir = unit(to); c.turn += dt * (c.id % 2 ? 1 : -1);
    if (c.kind === 'carrier') {
      // Circles at a distance, always a little above.
      const out = d > 120 ? 1 : d < 75 ? -1 : 0; toward(c.vel, { x: (dir.x * out - dir.z * 0.7) * s.speed, y: Math.max(-2, Math.min(2, Math.max(62, h.pos.y + 8) - c.pos.y)), z: (dir.z * out + dir.x * 0.7) * s.speed }, 1 - Math.exp(-dt * 0.6));
      c.fireIn -= dt; if (c.fireIn <= 0 && d < 190 && f.phase !== 'dead') { const left = c.volley = (c.volley ?? 5) - 1; c.fireIn = left > 0 ? 0.13 : 3.4 + rng() * 1.5; if (left <= 0) c.volley = 5; shootAt(f, { x: c.pos.x + (rng() - 0.5) * 12, y: c.pos.y - 3, z: c.pos.z + (rng() - 0.5) * 12 }, 0.09, events, rng); }
      c.spawnIn -= dt; if (c.spawnIn <= 0) { c.spawnIn = 6.5; for (let i = 0; i < 2 && room + i < MAX_DARTERS; i++) f.foes.push(foe(f, 'darter', { x: c.pos.x + (i ? 6 : -6), y: c.pos.y - 5, z: c.pos.z }, rng)); }
    } else {
      c.away = Math.max(0, c.away - dt); if (d < 17 && !c.away) c.away = 1.8 + rng(); const weave = Math.sin(c.turn * 1.7 + c.id) * 0.55, up = Math.cos(c.turn * 1.3 + c.id * 2) * 0.3, run = c.away ? -1 : 1;
      const want = unit({ x: dir.x * run * (c.away ? 0.6 : 1) - dir.z * (weave + (c.away ? (c.id % 2 ? 1 : -1) : 0)), y: dir.y * run + up + (c.away ? 0.5 : 0), z: dir.z * run * (c.away ? 0.6 : 1) + dir.x * (weave + (c.away ? (c.id % 2 ? 1 : -1) : 0)) }); if (inside(f.boxes, add(c.pos, unit(c.vel), 12), 3)) want.y = 1.6;
      toward(c.vel, { x: want.x * s.speed, y: want.y * s.speed, z: want.z * s.speed }, 1 - Math.exp(-dt * 2.4));
      c.fireIn -= dt; if (c.fireIn <= 0 && !c.away && d < 150 && f.phase !== 'dead' && hitBoxes(f.boxes, c.pos, dir) > d) { c.fireIn = 1 + rng() * 1.2; shootAt(f, c.pos, 0.05, events, rng); }
    }
    c.pos = add(c.pos, c.vel, dt); const b = inside(f.boxes, c.pos, s.radius * 0.5); if (b) { c.pos.y += 24 * dt; c.vel.y = Math.max(c.vel.y, 8); }
  }
  // Flocks keep a little distance.
  for (let i = 0; i < f.foes.length; i++) for (let j = i + 1; j < f.foes.length; j++) { const a = f.foes[i], b = f.foes[j], gap = sub(a.pos, b.pos), d = len(gap) || 1e-3, min = FOES[a.kind].radius + FOES[b.kind].radius + 1.5; if (d < min) { const k = (min - d) / d * 0.5 * Math.min(1, dt * 5); a.pos = add(a.pos, gap, k); b.pos = add(b.pos, gap, -k); } }
}
const foe = (f: Flight, kind: FoeKind, pos: Vec3, rng: Rng): Foe => ({ id: f.nextId++, kind, pos, vel: { x: 0, y: 0, z: 0 }, hp: FOES[kind].hp, fireIn: 1 + rng() * 2, spawnIn: 3, turn: rng() * 6, away: 0 });

export function stepFlight(f: Flight, input: FlightInput, dt: number, rng: Rng): FlightEvent[] {
  const events: FlightEvent[] = [], h = f.heli; if (f.phase === 'dead' || f.phase === 'won') return events; f.stats.time += dt;
  fly(f, input, dt, events); guns(f, input, dt, events, rng); stepRockets(f, dt, events); stepFoes(f, dt, events, rng);
  for (const b of [...f.bolts]) {
    b.age += dt; b.pos = add(b.pos, b.vel, dt); const hit = len(sub(b.pos, h.pos)) < BOLT.reach; if (hit) { events.push({ type: 'heliHit', from: add(b.pos, b.vel, -0.5), amount: BOLT.damage }); hurtHeli(f, BOLT.damage, events); }
    if (hit || b.age > BOLT.seconds || inside(f.boxes, b.pos)) f.bolts.splice(f.bolts.indexOf(b), 1);
  }
  for (const c of [...f.foes]) if (c.hp <= 0) { f.foes.splice(f.foes.indexOf(c), 1); f.stats.downed++; events.push({ type: 'down', id: c.id, kind: c.kind, pos: { ...c.pos }, vel: { ...c.vel } }); }
  if (h.hp <= 0) return events;
  if (f.phase === 'flying') {
    f.spawnIn -= dt; if (f.queue.length && f.spawnIn <= 0 && f.foes.length < MAX_DARTERS) { f.spawnIn = AIR_WAVES[f.wave].interval; const kind = f.queue.shift()!, a = h.yaw + (rng() - 0.5) * 2.6, r = kind === 'carrier' ? 190 : 150; f.foes.push(foe(f, kind, { x: h.pos.x - Math.sin(a) * r, y: (kind === 'carrier' ? 95 : 55) + rng() * 45, z: h.pos.z - Math.cos(a) * r }, rng)); }
    if (!f.queue.length && !f.foes.length) { if (f.wave === AIR_WAVES.length - 1) { f.phase = 'won'; events.push({ type: 'won' }); } else { f.phase = 'break'; f.phaseLeft = BREAK; events.push({ type: 'airClear' }); } }
  } else if ((f.phaseLeft -= dt) <= 0) { f.phase = 'flying'; f.wave++; f.queue = queueFor(f.wave); f.spawnIn = 0; events.push({ type: 'airWave', wave: f.wave }); }
  return events;
}
