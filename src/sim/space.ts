import { flightAim, type FlightInput, type Flying, type HomingRocket } from './flight';
import type { Vec3 } from './types';
import { add, dot, hitSphere, len, sub, toward, unit } from './vec';

/** The last flight. Metres and seconds. The battle starts at 0,0,0 with the door straight ahead. */
export type SpaceFoeKind = 'darter' | 'anchor' | 'heart';
export const SPACE_FOES: Record<SpaceFoeKind, { hp: number; radius: number; speed: number }> = { darter: { hp: 66, radius: 2.8, speed: 74 }, anchor: { hp: 5400, radius: 17, speed: 0 }, heart: { hp: 5200, radius: 11, speed: 0 } };
export const DOOR: Vec3 = { x: 0, y: 0, z: -1100 }, DOOR_R = 170;
/** Three anchors hold the rim of the door open. */
export const ANCHORS: Vec3[] = [90, 210, 330].map(a => ({ x: Math.cos(a * Math.PI / 180) * 235, y: Math.sin(a * Math.PI / 180) * 235, z: DOOR.z + 25 }));
/** The four hearts of the great ship, in its own space: it looks toward -z. */
export const HEARTS: Vec3[] = [{ x: 0, y: 19, z: -88 }, { x: 0, y: -19, z: -34 }, { x: 0, y: 21, z: 22 }, { x: 0, y: -16, z: 66 }];
export const HULL = { front: -140, back: 88, radius: 19, /** Half its width: it is flat, like a ray. */ wide: 36 };
export const PARTS: { darters: number; every: number; most: number }[] = [{ darters: 46, every: 0.7, most: 15 }, { darters: Infinity, every: 1.8, most: 9 }, { darters: Infinity, every: 2.2, most: 7 }];
export const CRAFT = { drift: 26, thrust: 135, brake: 5, slide: 52, lift: 44, grip: 1.9, radius: 2.4, hp: 100, far: 1500 };
export const LANCE = { every: 0.07, damage: 20, range: 640, girth: 1.8 }, SEEKERS = { count: 12, every: 3.4, speed: 230, damage: 150, blast: 12, seconds: 5 }, ORB = { speed: 210, damage: 4, reach: 3.6, seconds: 4 };
const BREAK = 5, HOME: Vec3 = { x: 0, y: 0, z: DOOR.z / 2 }, POST: Vec3 = { x: 0, y: -10, z: -820 };

export interface SpaceFoe { id: number; kind: SpaceFoeKind; pos: Vec3; vel: Vec3; hp: number; fireIn: number; turn: number; away: number; /** Which anchor or heart. */ spot: number; volley?: number }
export interface Flagship { pos: Vec3; vel: Vec3; yaw: number }
export type SpaceEvent =
  | { type: 'shot'; side: 1 | -1; from: Vec3; to: Vec3; hit: boolean } | { type: 'salvo' } | { type: 'boom'; pos: Vec3 } | { type: 'foeHit'; id: number; pos: Vec3 } | { type: 'foeFired'; pos: Vec3 }
  | { type: 'down'; id: number; kind: SpaceFoeKind; spot: number; pos: Vec3; vel: Vec3 } | { type: 'craftHit'; from: Vec3; amount: number } | { type: 'bump'; pos: Vec3; hard: number } | { type: 'lost' } | { type: 'part'; part: number } | { type: 'clear' } | { type: 'won' };
export interface Space {
  craft: { pos: Vec3; vel: Vec3; yaw: number; pitch: number; roll: number; nose: number; hp: number; sinceHit: number; gunIn: number; salvoIn: number; side: 1 | -1; bumpIn: number };
  foes: SpaceFoe[]; rockets: HomingRocket[]; bolts: Flying[]; flagship: Flagship | null; part: number; queue: number; spawnIn: number; nextId: number; phase: 'flying' | 'break' | 'dead' | 'won'; phaseLeft: number; stats: { downed: number; time: number }; /** How much of every hit counts: 0 is god mode. */ hurts: number;
}
type Rng = () => number;

const fresh = (): Space['craft'] => ({ pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: -CRAFT.drift }, yaw: 0, pitch: 0, roll: 0, nose: 0, hp: CRAFT.hp, sinceHit: 9, gunIn: 0, salvoIn: 0, side: 1, bumpIn: 0 });
const foe = (s: Space, kind: SpaceFoeKind, pos: Vec3, rng: Rng, spot = 0): SpaceFoe => ({ id: s.nextId++, kind, pos: { ...pos }, vel: { x: 0, y: 0, z: 0 }, hp: SPACE_FOES[kind].hp, fireIn: 1 + rng() * 2, turn: rng() * 6, away: 0, spot });
/** From the great ship's own space to the world. */
export const heartAt = (f: Flagship, spot: number): Vec3 => { const h = HEARTS[spot], c = Math.cos(f.yaw), n = Math.sin(f.yaw); return { x: f.pos.x + h.x * c + h.z * n, y: f.pos.y + h.y, z: f.pos.z - h.x * n + h.z * c }; };
function setPart(s: Space, rng: Rng): void {
  s.queue = PARTS[s.part].darters; s.spawnIn = 0.5; s.flagship = null; s.foes = s.foes.filter(c => c.kind === 'darter');
  if (s.part === 1) ANCHORS.forEach((a, i) => s.foes.push(foe(s, 'anchor', a, rng, i)));
  if (s.part === 2) { s.flagship = { pos: { x: 620, y: 210, z: -1240 }, vel: { x: 0, y: 0, z: 0 }, yaw: Math.PI / 2 }; HEARTS.forEach((_, i) => s.foes.push(foe(s, 'heart', heartAt(s.flagship!, i), rng, i))); }
}
/** How the story ends, in seconds after the last heart goes out: the great ship is gone, the door is shut, the Sun starts to climb, the last words, full light, the end. */
export const ENDING = { pulled: 6, shut: 7.4, dawn: 9.8, word: 12.4, risen: 21, over: 26.5 };
export function createSpace(): Space { const s: Space = { craft: fresh(), foes: [], rockets: [], bolts: [], flagship: null, part: 0, queue: 0, spawnIn: 1, nextId: 1, phase: 'flying', phaseLeft: 0, stats: { downed: 0, time: 0 }, hurts: 1 }; setPart(s, Math.random); return s; }
/** The same part once more. After a death, whatever was already broken stays broken: losing should not cost you what you did. */
export function restartSpace(s: Space, rng: Rng = Math.random): void {
  const kept = s.phase === 'dead' ? s.foes : null, left = s.queue + s.foes.length;
  s.craft = fresh(); if (s.part) s.craft.pos.z = -240; s.foes = []; s.rockets = []; s.bolts = []; s.phase = 'flying'; setPart(s, rng);
  if (!kept) return; if (s.part === 0) s.queue = left;
  s.foes = s.foes.filter(c => { const was = kept.find(k => k.kind === c.kind && k.spot === c.spot); if (was) c.hp = Math.max(1, was.hp); return !!was; });
}

function hurt(s: Space, amount: number, events: SpaceEvent[]): void { if (s.phase === 'dead' || s.phase === 'won') return; const h = s.craft; h.hp = Math.max(0, h.hp - amount * s.hurts); h.sinceHit = 0; if (h.hp <= 0) { s.phase = 'dead'; events.push({ type: 'lost' }); } }
function fly(s: Space, i: FlightInput, dt: number, events: SpaceEvent[]): void {
  const h = s.craft, ahead = flightAim(i.yaw, i.pitch), n = Math.sin(i.yaw), c = Math.cos(i.yaw), go = i.moveZ >= 0 ? CRAFT.drift + (CRAFT.thrust - CRAFT.drift) * i.moveZ : CRAFT.drift + (CRAFT.drift - CRAFT.brake) * i.moveZ, turn = Math.atan2(Math.sin(i.yaw - h.yaw), Math.cos(i.yaw - h.yaw)) / Math.max(dt, 1e-3);
  toward(h.vel, { x: ahead.x * go + c * i.moveX * CRAFT.slide, y: ahead.y * go + i.lift * CRAFT.lift, z: ahead.z * go - n * i.moveX * CRAFT.slide }, 1 - Math.exp(-dt * CRAFT.grip));
  h.yaw = i.yaw; h.pitch = i.pitch; const lean = 1 - Math.exp(-dt * 4); h.roll += (-i.moveX * 0.5 + Math.max(-0.55, Math.min(0.55, turn * 0.2)) - h.roll) * lean; h.nose += (-i.moveZ * 0.06 - h.nose) * lean; h.bumpIn = Math.max(0, h.bumpIn - dt);
  // Too far out, something always leads back to the battle.
  const out = sub(h.pos, HOME), d = len(out), edge = CRAFT.far * 0.72; if (d > edge) { const k = Math.min(1, (d - edge) / (CRAFT.far * 0.2)), way = unit(out), speed = dot(h.vel, way); if (speed > 0) h.vel = add(h.vel, way, -speed * k); h.vel = add(h.vel, way, -60 * k * dt); }
  h.pos = add(h.pos, h.vel, dt);
  const push = (from: Vec3, r: number, scratch: boolean, side?: Vec3) => {
    const k = side ? HULL.radius / HULL.wide : 1, gap = sub(h.pos, from), out = side ? dot(gap, side) : 0, flat = side ? add(gap, side, out * (k - 1)) : gap, l = len(flat); if (l >= r) return; const near = l > 1e-3, way = unit(near ? (side ? add(flat, side, out * k * (k - 1)) : flat) : { x: 0, y: 1, z: 0 }), hard = -dot(h.vel, way); h.pos = near ? add(from, gap, r / l) : add(from, way, r);
    if (hard > 0) h.vel = add(h.vel, way, hard * 1.5); if (scratch && hard > 8 && h.bumpIn <= 0) { h.bumpIn = 0.6; events.push({ type: 'bump', pos: { ...h.pos }, hard }); hurt(s, Math.min(14, hard * 0.18), events); } };
  push(DOOR, DOOR_R * 0.8, false); for (const x of s.foes) if (x.kind === 'anchor') push(x.pos, SPACE_FOES.anchor.radius + CRAFT.radius, true);
  const f = s.flagship; if (f) { const axis = { x: Math.sin(f.yaw), y: 0, z: Math.cos(f.yaw) }, along = Math.max(HULL.front, Math.min(HULL.back, dot(sub(h.pos, f.pos), axis))); push(add(f.pos, axis, along), HULL.radius + CRAFT.radius, true, { x: axis.z, y: 0, z: -axis.x }); }
  h.sinceHit += dt; if (h.sinceHit > 4) h.hp = Math.min(CRAFT.hp, h.hp + 14 * dt);
}
const mount = (s: Space, side: number, out = 1.5): Vec3 => { const h = s.craft; return { x: h.pos.x + Math.cos(h.yaw) * side * out, y: h.pos.y - 0.7, z: h.pos.z - Math.sin(h.yaw) * side * out }; };
function guns(s: Space, i: FlightInput, dt: number, events: SpaceEvent[], rng: Rng): void {
  const h = s.craft, aim = flightAim(i.yaw, i.pitch); h.gunIn -= dt; h.salvoIn = Math.max(0, h.salvoIn - dt); if (!i.guns) h.gunIn = Math.max(h.gunIn, 0);
  while (i.guns && h.gunIn <= 0) {
    h.gunIn += LANCE.every; h.side = h.side > 0 ? -1 : 1; const d = unit({ x: aim.x + (rng() - 0.5) * 0.008, y: aim.y + (rng() - 0.5) * 0.008, z: aim.z + (rng() - 0.5) * 0.008 }); let best = LANCE.range, hit: SpaceFoe | null = null;
    // A little help with far, quick ships: the lance is as thick as the distance needs.
    for (const c of s.foes) { const k = hitSphere(h.pos, d, c.pos, SPACE_FOES[c.kind].radius + (c.kind === 'darter' ? LANCE.girth + len(sub(c.pos, h.pos)) * 0.008 : 0)); if (k < best) { best = k; hit = c; } }
    const to = add(h.pos, d, best); events.push({ type: 'shot', side: h.side, from: mount(s, h.side), to, hit: !!hit }); if (hit) { hit.hp -= LANCE.damage; events.push({ type: 'foeHit', id: hit.id, pos: to }); }
  }
  if (!i.rockets || h.salvoIn > 0) return; h.salvoIn = SEEKERS.every; events.push({ type: 'salvo' });
  const seen = s.foes.map(c => { const to = sub(c.pos, h.pos); return { c, d: len(to), cos: dot(unit(to), aim) }; }).filter(x => x.cos > 0.55 && x.d < 620).sort((a, b) => b.cos - a.cos);
  for (let n = 0; n < SEEKERS.count; n++) { const side = n % 2 ? 1 : -1, fan = side * (0.2 + Math.floor(n / 2) * 0.13), c = Math.cos(i.yaw), t = Math.sin(i.yaw), d = unit({ x: aim.x + c * fan, y: aim.y + Math.sin(n * 2.4) * 0.35, z: aim.z - t * fan }); s.rockets.push({ id: s.nextId++, pos: mount(s, side, 2), vel: add(h.vel, d, SEEKERS.speed * 0.4), age: 0, target: seen.length ? seen[n % seen.length].c.id : 0 }); }
}
function stepRockets(s: Space, dt: number, events: SpaceEvent[]): void {
  for (const r of [...s.rockets]) {
    r.age += dt; let c = s.foes.find(x => x.id === r.target); if (!c && s.foes.length) { let near = 260; for (const x of s.foes) { const d = len(sub(x.pos, r.pos)); if (d < near && dot(unit(sub(x.pos, r.pos)), unit(r.vel)) > 0) { near = d; c = x; } } r.target = c?.id ?? 0; }
    const v = Math.min(SEEKERS.speed, len(r.vel) + 220 * dt); let d = unit(r.vel); if (c) { const lead = add(c.pos, c.vel, len(sub(c.pos, r.pos)) / v), want = unit(sub(lead, r.pos)); toward(d, want, 1 - Math.exp(-dt * Math.min(16, r.age * 20))); d = unit(d); }
    r.vel = add({ x: 0, y: 0, z: 0 }, d, v); const hit = c && hitSphere(r.pos, d, c.pos, SPACE_FOES[c.kind].radius + 1.4) <= v * dt; r.pos = add(r.pos, r.vel, dt); if (!hit && r.age < SEEKERS.seconds) continue;
    s.rockets.splice(s.rockets.indexOf(r), 1); events.push({ type: 'boom', pos: { ...r.pos } }); for (const x of s.foes) { const k = len(sub(x.pos, r.pos)) - SPACE_FOES[x.kind].radius; if (k < SEEKERS.blast) x.hp -= SEEKERS.damage * (1 - 0.6 * Math.max(0, k) / SEEKERS.blast); }
  }
}
function shootAt(s: Space, from: Vec3, spread: number, events: SpaceEvent[], rng: Rng): void { const h = s.craft, d = len(sub(h.pos, from)); let to = h.pos; for (let n = 0; n < 3; n++) to = add(h.pos, h.vel, len(sub(to, from)) / ORB.speed * (0.8 + rng() * 0.3)); const off = () => (rng() - 0.5) * d * spread; s.bolts.push({ id: s.nextId++, pos: { ...from }, vel: add({ x: 0, y: 0, z: 0 }, unit({ x: to.x - from.x + off(), y: to.y - from.y + off(), z: to.z - from.z + off() }), ORB.speed), age: 0 }); events.push({ type: 'foeFired', pos: { ...from } }); }
function stepFoes(s: Space, dt: number, events: SpaceEvent[], rng: Rng): void {
  const h = s.craft, f = s.flagship;
  if (f) { const gap = sub(POST, f.pos), d = len(gap); toward(f.vel, add({ x: 0, y: 0, z: 0 }, unit(gap), Math.min(62, d * 0.3)), 1 - Math.exp(-dt * 1.4)); f.pos = add(f.pos, f.vel, dt); f.yaw += dt * 0.012; }
  for (const c of s.foes) {
    const spec = SPACE_FOES[c.kind], to = sub(h.pos, c.pos), d = len(to) || 1, dir = unit(to); c.turn += dt * (c.id % 2 ? 1 : -1); c.fireIn -= dt;
    if (c.kind !== 'darter') {
      if (c.kind === 'heart' && f) { c.pos = heartAt(f, c.spot); c.vel = { ...f.vel }; }
      if (c.fireIn <= 0 && d < 520) { const left = c.volley = (c.volley ?? 6) - 1; c.fireIn = left > 0 ? 0.13 : 2.8 + rng() * 2; if (left <= 0) c.volley = 6; shootAt(s, add(c.pos, dir, spec.radius), 0.13, events, rng); } continue;
    }
    c.away = Math.max(0, c.away - dt); if (d < 26 && !c.away) c.away = 1.6 + rng(); const bend = Math.sin(c.turn * 1.3 + c.id) * 0.6 + (c.away ? (c.id % 2 ? 1 : -1) : 0), up = Math.cos(c.turn * 1.1 + c.id * 2) * 0.5, run = c.away ? -0.6 : 1, chase = d > 320 ? 1.8 : 1;
    const want = unit({ x: dir.x * run - dir.z * bend, y: dir.y * run + up, z: dir.z * run + dir.x * bend }); toward(c.vel, add({ x: 0, y: 0, z: 0 }, want, spec.speed * chase), 1 - Math.exp(-dt * 2)); c.pos = add(c.pos, c.vel, dt);
    if (c.fireIn <= 0 && !c.away && d < 330) { const left = c.volley = (c.volley ?? 3) - 1; c.fireIn = left > 0 ? 0.14 : 1.5 + rng() * 1.5; if (left <= 0) c.volley = 3; shootAt(s, c.pos, 0.05, events, rng); }
  }
  for (let i = 0; i < s.foes.length; i++) for (let j = i + 1; j < s.foes.length; j++) { const a = s.foes[i], b = s.foes[j]; if (a.kind !== 'darter' || b.kind !== 'darter') continue; const gap = sub(a.pos, b.pos), d = len(gap) || 1e-3; if (d < 9) { const k = (9 - d) / d * 0.5 * Math.min(1, dt * 5); a.pos = add(a.pos, gap, k); b.pos = add(b.pos, gap, -k); } }
}

export function stepSpace(s: Space, input: FlightInput, dt: number, rng: Rng): SpaceEvent[] {
  const events: SpaceEvent[] = [], h = s.craft; if (s.phase === 'dead') return events; if (s.phase !== 'won') s.stats.time += dt; if (!s.hurts) h.hp = CRAFT.hp;
  fly(s, input, dt, events); guns(s, input, dt, events, rng); stepRockets(s, dt, events); stepFoes(s, dt, events, rng);
  for (const b of [...s.bolts]) { b.age += dt; b.pos = add(b.pos, b.vel, dt); const hit = len(sub(b.pos, h.pos)) < ORB.reach; if (hit) { events.push({ type: 'craftHit', from: add(b.pos, b.vel, -0.5), amount: ORB.damage }); hurt(s, ORB.damage, events); } if (hit || b.age > ORB.seconds) s.bolts.splice(s.bolts.indexOf(b), 1); }
  const fall = (c: SpaceFoe) => { s.foes.splice(s.foes.indexOf(c), 1); s.stats.downed++; events.push({ type: 'down', id: c.id, kind: c.kind, spot: c.spot, pos: { ...c.pos }, vel: { ...c.vel } }); }; for (const c of [...s.foes]) if (c.hp <= 0) fall(c);
  if (h.hp <= 0 || s.phase === 'won') return events;
  if (s.phase === 'flying') {
    const p = PARTS[s.part], room = s.foes.filter(c => c.kind === 'darter').length, big = s.foes.length - room;
    if ((s.spawnIn -= dt) <= 0 && s.queue > 0 && room < p.most) { s.spawnIn = p.every; s.queue--; const a = h.yaw + (rng() - 0.5) * 1.8, r = 330; const from = s.part === 2 && s.flagship ? add(s.flagship.pos, { x: (rng() - 0.5) * 40, y: -30, z: (rng() - 0.5) * 40 }, 1) : s.part === 1 ? { x: DOOR.x + (rng() - 0.5) * 90, y: DOOR.y + (rng() - 0.5) * 90, z: DOOR.z + 60 } : { x: h.pos.x - Math.sin(a) * r, y: h.pos.y + (rng() - 0.5) * 200, z: h.pos.z - Math.cos(a) * r }; s.foes.push(foe(s, 'darter', from, rng)); }
    if (s.part === 0 ? s.queue <= 0 && !s.foes.length : !big) {
      if (s.part === PARTS.length - 1) { s.phase = 'won'; s.bolts = []; for (const c of [...s.foes]) fall(c); events.push({ type: 'won' }); } else { s.phase = 'break'; s.phaseLeft = BREAK; events.push({ type: 'clear' }); }
    }
  } else if ((s.phaseLeft -= dt) <= 0) { s.phase = 'flying'; s.part++; setPart(s, rng); events.push({ type: 'part', part: s.part }); }
  return events;
}
