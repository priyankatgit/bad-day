import * as THREE from 'three';
import type { Post } from '../render/post';
import { createWarmer } from '../render/warm';
import { createAuto, type Seen } from './auto';
import { ahead, toward } from './fly';
import { createLaunch, type Launch } from './launch';
import { distanceText, kmTo, lightTime, PLACE, REGIONS, speedText, STEPS, timeText, type PlaceId, type RegionId, type Spot, type V3 } from './map';
import { createVisit, type Hands, type Heard, type Kit, type Visit } from './visit';
import { createVoid, type Mark, type Void } from './void';
import { createHole, createPillars, createWorm, type Wonder } from './wonders';
import { WORLDS, type WorldId } from './worlds';

export type Stage = 'pad' | 'launch' | 'space' | 'dive' | 'visit' | 'leap' | 'worm' | 'pillars' | 'hole';
export interface Press extends Hands { faster?: boolean; slower?: boolean; /** Held: time runs faster on the way down. */ hurry?: boolean; skip?: boolean }
/** What the eyes and ears need to know. */
export interface Show {
  stage: Stage; /** What E does now. Empty: nothing. */ act: string; line: string; speed: string; step: number; stepName: string; note: string; goal: string; way: string; dials: [string, string][]; marks: Mark[]; auto: boolean; care: number; count: string; seat: boolean; phase: string;
  heard: Heard; /** 0 to 1: how fast, for the music. */ rush: number; place: PlaceId | null; region: RegionId; leap: number; boom: number;
}
const S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, still = (): Heard => ({ engine: 0, heat: 0, air: 0, wind: 0, rough: 0, inside: 0, step: 0, stepHard: 0, jet: 0, bolt: 0, door: 0, press: 0 });
const signed = (n: number) => (n < 0 ? `-${Math.abs(n)}` : String(n)), degrees = (c: number) => `${signed(Math.round(c))} °C`, metres = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${m < 10000 ? (m / 1000).toFixed(1) : Math.round(m / 1000)} km`), bars = (b: number) => (b <= 0 ? 'None' : b < 0.0005 ? 'Almost none' : b < 0.1 ? `${(b * 100).toFixed(b < 0.01 ? 2 : 1)}% of home` : b < 1.6 ? `${Math.round(b * 100)}% of home` : `${b < 10 ? b.toFixed(1) : Math.round(b)} times home`), weight = (g: number) => (g < 0.005 ? 'Nothing' : g < 0.95 ? `${Math.round(g * 100)}%` : g < 1.05 ? 'Normal' : `${g.toFixed(1)} times`);

/** Takes you from one place to the next, and never shows an empty screen in between. */
export function createJourney(r: THREE.WebGLRenderer, post: Post, kit: Kit, on: { title(big: string, small: string): void; /** The map should open: which door was reached. */ map(tab: 'galaxies' | 'solar'): void; arrived?(id: PlaceId): void }) {
  const auto = createAuto(), warm = createWarmer(r, () => gone), day = new Date(); let gone = false, stage: Stage = 'pad', launch: Launch | null = createLaunch(r, post, kit), space: Void = createVoid(r, post, kit, 'home', day, 'earth', 1), visit: Visit | null = null, made: WorldId | null = null, warmed = false, old: { dispose(): void }[] = [], wonder: Wonder | null = null;
  let t = 0, asked: PlaceId | null = null, leaning = false, target: { region: RegionId; place: PlaceId } | null = null, half = false, dived = 0, beside = 0, boom = 0, visited = 0, held = 0; const seenWorlds = new Set<string>(); launch.land.scene.add(kit.ship.root);
  const go = (s: Stage) => { stage = s; t = 0; }, melt = () => { post.keep(); post.melt = 1; };
  const show: Show = { stage, act: '', line: '', speed: '', step: 0, stepName: '', note: '', goal: '', way: '', dials: [], marks: [], auto: false, care: 1, count: '', seat: false, phase: '', heard: still(), rush: 0, place: null, region: 'home', leap: 0, boom: 0 };
  /** Makes the ground of a world while you still look at it from the window. */
  const prepare = (id: WorldId) => { if (made === id && visit) return; if (visit) { old.push(visit); visit = null; } made = id; warmed = false; const v = createVisit(r, post, kit, WORLDS[id]); visit = v; void (async () => { await v.land.ground?.ready; while (!v.ready && !gone && visit === v) await new Promise(q => setTimeout(q, 60)); if (visit !== v || gone) return; v.from(0); v.land.cam.aspect = space.cam.aspect; await warm.glance(v.land.scene, v.land.cam, () => { v.board(); return () => { v.unboard(); if (stage !== 'visit') space.scene.add(kit.ship.root); }; }); if (visit === v) warmed = true; })(); };
  const world = (id: PlaceId | null | undefined): WorldId | null => (id && PLACE[id].world) || null;
  const swap = (region: RegionId, start: PlaceId, stay: number) => { old.push(space); space = createVoid(r, post, kit, region, day, start, stay); };
  const titleOf = (x: RegionId) => on.title(REGIONS[x].title, REGIONS[x].sub);
  /** Sets off for a place, by whatever road leads there. */
  const travel = (id: PlaceId) => {
    if (stage === 'pad' || stage === 'launch') return; const to = PLACE[id]; if (stage === 'visit') { asked = id; if (visit && visit.phase === 'walk') visited = 1; else if (visit?.phase === 'gone' || !visit) set(id); return; } asked = null; set(id); void to;
  };
  const set = (id: PlaceId) => {
    const to = PLACE[id].region, from: RegionId = stage === 'pillars' || stage === 'hole' ? stage : space.region; if (to === from && stage === 'space') { if (id !== 'pillars' && id !== 'hole') space.flight.goTo(id); return; }
    target = { region: to, place: id }; half = false; const door = REGIONS[to].worm || REGIONS[from].worm;
    // From home the way to other galaxies leads through the wormhole. Everywhere else it opens in front of the ship.
    if (stage === 'space' && from === 'home' && door) { space.flight.goTo('wormhole'); return; } if (stage === 'space') { go('leap'); return; } if (door) { throughWorm(); return; } arrive();
  };
  const throughWorm = () => { melt(); old.push(...(wonder ? [wonder] : [])); wonder = createWorm(post, kit); wonder.cam.aspect = space.cam.aspect; wonder.board(); go('worm'); };
  /** Puts the ship at the edge of the new place. */
  const arrive = () => { const g = target; if (!g) return; if (g.region === 'pillars' || g.region === 'hole') { melt(); if (wonder) old.push(wonder); wonder = g.region === 'pillars' ? createPillars(r, post, kit) : createHole(r, post, kit); wonder.cam.aspect = space.cam.aspect; wonder.board(); go(g.region); target = null; titleOf(g.region); return; }
    melt(); if (wonder) { old.push(wonder); wonder = null; } if (space.region !== g.region) swap(g.region, g.place, REGIONS[g.region].worm ? 26 : 16); else space.board(); space.cam.aspect = aspect; go('leap'); half = true; titleOf(g.region); };
  let aspect = 1.78, down: { to: Spot; u: V3; d: number } | null = null;
  /** Lets the ship sink towards a place. door: it is the wormhole. */
  const fall = (to: Spot, door: number) => { const p = space.flight.s.p, o: V3 = [p[0] - to.at[0], p[1] - to.at[1], p[2] - to.at[2]], d = Math.hypot(...o) || 1; down = { to, d, u: [o[0] / d, o[1] / d, o[2] / d] }; dived = door; go('dive'); };
  const act = () => {
    if (stage === 'visit') return; if (stage === 'space') { const n = space.read.near; if (space.diving >= 0 || !n) return; if (n.kind === 'star') { space.plunge(); on.title(n.name, 'Through the outer fire, a million degrees hot'); } else if (n.id === 'wormhole') { if (target && REGIONS[target.region].worm) fall(n, 1); else on.map('galaxies'); } else if (world(n.id)) { prepare(world(n.id)!); fall(n, 0); } }
  };
  const seen: Seen = { stage: 'other', place: null, phase: null, t: 0, arrived: false, busy: false }; let lastSeen = '', flown = '';
  const api = {
    show, get stage() { return stage; }, get space() { return space; }, get visit() { return visit; }, get launch() { return launch; }, get wonder() { return wonder; }, travel, prepare,
    get scene() { return stage === 'pad' || stage === 'launch' ? launch!.land.scene : stage === 'visit' ? visit!.land.scene : wonder && (stage === 'worm' || stage === 'pillars' || stage === 'hole') ? wonder.scene : space.scene; }, get cam() { return stage === 'pad' || stage === 'launch' ? launch!.cam : stage === 'visit' ? visit!.land.cam : wonder && (stage === 'worm' || stage === 'pillars' || stage === 'hole') ? wonder.cam : space.cam; },
    get ready() { return !!launch?.ready; }, get busy() { return kit.bodies.busy; },
    /** All shaders are made ready while the rocket waits on the pad. */
    async warm() { await warm.glance(space.scene, space.cam, () => { space.board(); return () => launch?.land.scene.add(kit.ship.root); }); },
    start(from: 'pad' | 'space') { if (stage !== 'pad') return; if (from === 'pad') go('launch'); else { melt(); toSpace(); } },
    auto(v: boolean) { leaning = v; if (v) { const p = stage === 'visit' ? made : space.flight.goal?.id ?? null; if (p && auto.next !== p && stage === 'visit') auto.skip(p); } }, get leaning() { return leaning; },
    /** The next frame of wherever we are. Afterwards scene and cam are ready to be drawn. */
    frame(dt: number, hands: Press, height: number, wide: number) {
      aspect = wide; t += dt; boom = Math.max(0, boom - dt); while (old.length) old.shift()!.dispose(); let k: Press = hands;
      // Real hands take over at once.
      if (leaning && (Math.hypot(hands.x, hands.y) > 0.35 || hands.go || hands.jump || hands.faster || hands.slower)) { if (stage !== 'launch' && stage !== 'worm' && stage !== 'leap' && stage !== 'dive') { leaning = false; if (stage === 'space') space.flight.hands(); } }
      if (leaning) { seen.stage = stage === 'space' ? 'space' : stage === 'visit' ? 'visit' : stage === 'pillars' || stage === 'hole' ? stage : 'other'; seen.phase = stage === 'visit' ? visit!.phase : null; seen.arrived = space.flight.arrived; seen.place = stage === 'space' ? space.read.near?.id ?? null : stage === 'visit' ? made : null; seen.busy = space.diving >= 0; const mark = `${seen.stage}${seen.phase}${seen.arrived}${seen.busy}${seen.stage === 'space' ? '' : seen.place}`; if (mark !== lastSeen) { lastSeen = mark; held = 0; } held += dt; seen.t = held; const w = auto.step(dt, seen); k = { ...hands, x: w.hands.x ?? 0, y: w.hands.y ?? 0, lookX: hands.lookX + (w.hands.lookX ?? 0) * dt * 60, lookY: hands.lookY + (w.hands.lookY ?? 0) * dt * 60, jump: !!w.hands.jump, run: false, go: w.go, view: hands.view || w.view }; if (w.travel) travel(w.travel); if (w.over) leaning = false; }
      Object.assign(show, { stage, act: '', line: '', goal: '', way: '', dials: [], care: 1, count: '', phase: '', seat: false, leap: 0, auto: leaning, boom, region: stage === 'pillars' || stage === 'hole' ? stage : space.region, place: null }); show.marks = [];
      if (stage === 'pad' || stage === 'launch') {
        const l = launch!; l.cam.aspect = wide; if (stage === 'launch' && k.skip) l.skip(); l.frame(dt, k, height, stage === 'pad'); Object.assign(show, { line: stage === 'pad' ? '' : l.read.line, speed: speedText(l.read.speed), stepName: 'Going up', note: '', count: l.read.count, heard: l.heard, rush: l.s / l.read.end }); if (stage === 'launch') show.dials = [['Height', metres(l.read.alt)], ['Your weight', weight(l.read.press)]]; if (l.done) { melt(); toSpace(); return; } return;
      }
      if (stage === 'visit') {
        const v = visit!; if (visited && v.phase === 'walk') { k = { ...k, go: true }; visited = 0; } v.land.cam.aspect = wide; const was = v.phase; v.frame(dt, k, height, k.hurry ? 2.6 : 1); const w = v.world, q = v.read, phase: string = v.phase; if (was !== 'walk' && phase === 'walk' && !seenWorlds.has(w.id)) { seenWorlds.add(w.id); on.title(w.name, w.imagined ?? w.hello); }
        const fact = v.facts, talk = phase === 'walk' && fact >= 0 && v.t < 1e9 && factFresh(v) ? w.facts[fact] : ''; Object.assign(show, { phase, line: q.line || talk, seat: v.seat, heard: v.heard, rush: phase === 'fall' ? 0.35 + 0.4 * v.heard.heat : phase === 'lift' ? 0.55 : 0.12, place: w.id, care: q.care, speed: phase === 'walk' || phase === 'out' ? '' : speedText(q.speed), stepName: phase === 'fall' ? (q.auto ? 'The autopilot has it' : 'You have it') : phase === 'lift' ? 'Going up' : w.name, note: '', act: phase === 'walk' ? 'Take off' : '' });
        show.dials = phase === 'walk' || phase === 'out' ? [['Your weight', weight(w.g / 9.81)], ['Air', bars(w.bar)], ['Temperature', w.temp[0] === w.temp[1] ? degrees(w.temp[0]) : `${signed(w.temp[0])} to ${signed(w.temp[1])} °C`]] : [['Height', metres(q.alt)], ['Your weight', weight(q.press)], ['Outside', degrees(q.temp)], ['Air', bars(q.bar)]];
        if (v.phase === 'gone') { melt(); space.board(); old.push(v); visit = null; made = null; go('space'); space.flight.hands(); if (asked) { const a = asked; asked = null; set(a); } } return;
      }
      if (wonder && (stage === 'worm' || stage === 'pillars' || stage === 'hole')) {
        wonder.cam.aspect = wide; wonder.frame(dt, k, height); const w = wonder.read; const h = still(); h.engine = stage === 'worm' ? 0.5 : 0.2 + 0.5 * w.fall; h.rough = w.fall * 0.8; h.inside = 1; Object.assign(show, { line: w.line, heard: h, seat: wonder.seat, rush: stage === 'worm' ? 0.9 : 0.4 + 0.6 * w.fall, stepName: stage === 'worm' ? 'In the wormhole' : REGIONS[stage as RegionId].title, speed: '', note: '', act: stage === 'hole' && w.fall === 0 && t > 6 ? 'Fall in' : '', leap: stage === 'worm' ? 0.6 : 0, place: stage === 'worm' ? null : stage });
        if (w.done) { if (stage === 'hole') { target = { region: 'home', place: 'earth' }; post.fx.fade = 0; throughWorm(); post.melt = 0; on.title('Inside', 'Nobody knows. From here on, we imagined it'); } else if (stage === 'worm') arrive(); } return;
      }
      // Space.
      let leap = 0; const f = space.flight; space.cam.aspect = wide; if (stage === 'leap') { leap = half ? S(2.8, 0, t) : S(0, 3.4, t); if (half && kit.bodies.busy && t > 0.4) { t = 0.4; leap = 1; } if (!half) { f.hands(); k = { ...k, faster: false, slower: false }; if (t > 3.5) { if (target && (REGIONS[target.region].worm || REGIONS[space.region].worm)) throughWorm(); else arrive(); return; } } else if (t >= 2.8) { const g = target; target = null; go('space'); if (g) f.goTo(g.place); } }
      if (stage === 'dive' && down) { // Straight down to it, slower and slower, for as long as its ground needs to be ready.
        const n = down.to, least = n.r * 1.3, far = least + (down.d - least) * Math.exp(-Math.max(0, t - 0.4) * 0.75), [yaw, pitch] = toward(f.s.p, n.at), dy = Math.atan2(Math.sin(yaw - f.s.yaw), Math.cos(yaw - f.s.yaw)), e = Math.min(1, dt * 2.2); f.hands(); f.s.yaw += dy * e; f.s.pitch += (pitch - f.s.pitch) * e; f.s.v = Math.min(9, (far - least) * 0.75); f.s.step = 1; f.s.p = [n.at[0] + down.u[0] * far, n.at[1] + down.u[1] * far, n.at[2] + down.u[2] * far]; k = { ...k, x: dy * 0.6, y: 0, faster: false, slower: false, go: false };
        if (dived ? t > 2.7 : t > 2.4 && warmed && !!visit) { if (dived) { throughWorm(); return; } melt(); const v = visit!; space.scene.remove(kit.ship.root); v.board(); v.from(0); go('visit'); visited = 0; on.title(v.world.name, v.world.where); return; } }
      else if (k.go && stage === 'space') act();
      space.frame(dt, k, height, leap); const q = space.read, near = q.near; if (near && near.id === 'wormhole' && target && REGIONS[target.region].worm && stage === 'space' && f.arrived) fall(near, 1);
      beside = near && world(near.id) && stage === 'space' ? beside + dt : 0; if (beside > 0.9 && f.s.v < 6) prepare(world(near!.id)!); if (f.arrived && f.goal && flown !== f.goal.id) { flown = f.goal.id; on.arrived?.(f.goal.id); } if (!f.arrived) flown = '';
      const h = still(), v = f.s.v; h.engine = Math.min(1, 0.12 + 0.88 * S(0, 30, v)) * (f.s.step === 0 && v < 0.3 && stage === 'space' ? 0.05 : 1); h.inside = 1; h.heat = q.heat * 0.8; h.rough = q.heat * 0.5 + leap * 0.4; h.air = q.heat * 0.6; const place = stage === 'dive' && down ? down.to : q.goal ?? near;
      Object.assign(show, { heard: h, seat: space.seat, rush: Math.max(S(0, 45, v), leap, q.heat * 0.7), leap, step: stage === 'leap' && leap > 0.3 ? STEPS.length - 1 : q.step, stepName: leap > 0.4 && stage === 'leap' ? 'Far beyond light' : q.dive >= 0 ? 'Closest visit any machine has made' : q.name, note: leap > 0.4 && stage === 'leap' ? 'Imagined, all of it' : q.dive >= 0 ? 'Parker Solar Probe, 700,000 km/h' : q.note, speed: stage === 'leap' && leap > 0.4 ? '' : speedText(q.kmh), marks: stage === 'space' && q.dive < 0 ? space.marks : [], place: (stage === 'dive' && down ? down.to.id : near?.id) ?? null, line: q.dive > 0.12 && q.dive < 0.42 ? 'The air of the Sun is 300 times hotter than its ground. Nobody is sure why.' : stage === 'dive' && !dived && t > 5 ? 'Looking for a good place to land.' : q.dive > 0.5 && q.dive < 0.8 ? 'Each arch is hot gas, held up by magnetism. The Earth would fit under it.' : '' });
      if (place && stage === 'space' && q.dive < 0) { show.goal = place.name; show.way = `${distanceText(q.km)}${q.km > 3e5 && place.region === 'home' ? `, light needs ${timeText(lightTime(q.km))}` : ''}`; } if (stage === 'space' && q.dive < 0 && near) show.act = near.kind === 'star' ? 'Fly through its fire' : near.id === 'wormhole' ? 'Go in' : near.world ? `Land on ${near.name.replace(/^The /, 'the ')}` : '';
    },
    pick(id: PlaceId) { if (stage === 'space' && space.region === PLACE[id].region) { const p = space.all.find(a => a.id === id); return p ? kmTo(space.flight.s.p, p, space.all) : 0; } return 0; }, get steps() { return STEPS.length; }, ahead, dispose() { gone = true; launch?.dispose(); space.dispose(); visit?.dispose(); wonder?.dispose(); },
  };
  let factWas = -1, factFor: Visit | null = null, factT = 0; const factFresh = (v: Visit) => { if (factFor !== v || factWas !== v.facts) { factFor = v; factWas = v.facts; factT = v.t; } return v.t - factT < 9; };
  const toSpace = () => { if (launch) { old.push(launch); launch = null; } space.board(); space.cam.aspect = aspect; go('space'); space.flight.s.step = 1; on.title('Space', '28,000 km an hour, and it feels like standing still'); };
  return api;
}
export type Journey = ReturnType<typeof createJourney>;
