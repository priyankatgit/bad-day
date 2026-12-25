import * as THREE from 'three';
import { CREATURES, type CreatureKind } from '../data/creatures';
import type { Creature, Game, GameEvent } from '../sim/game';
import type { Settings } from '../ui/settings';
import { NOISE } from './glsl';
import { blob, cone, limb, sinew, merge, paint } from './geo';

const MAX_WOUNDS = 6;
interface Skin { mat: THREE.MeshStandardMaterial; hit: { value: number }; wounds: { value: THREE.Vector4[] }; scream: { value: number }; next: number }

/** Dark skin with glowing cracks, rim light, and wounds that open where the shot landed and run downwards. */
function makeSkin(glow: THREE.Color, crack: number, roughness: number): Skin {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0.15 });
  const hit = { value: 0 }, scream = { value: 0 }, wounds = { value: Array.from({ length: MAX_WOUNDS }, () => new THREE.Vector4(0, 0, 0, 0)) };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uHit: hit, uWounds: wounds, uScream: scream, uGlow: { value: glow }, uCrack: { value: crack } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vO; uniform float uHit, uCrack, uScream; uniform vec3 uGlow; uniform vec4 uWounds[${MAX_WOUNDS}]; float gBlood;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float bone = step(.5, vColor.g); float skin = fbm(vO * 9.); gBlood = 0.;
        for (int i = 0; i < ${MAX_WOUNDS}; i++) { vec4 w = uWounds[i]; if (w.w <= 0.) continue; vec3 d = vO - w.xyz; d.xz *= 1. + .5 * step(d.y, 0.); d.y *= d.y < 0. ? .3 : 1.1; gBlood = max(gBlood, 1. - smoothstep(w.w * .55, w.w, length(d) + (vnoise(vec3(vO.x * 26., vO.y * 4., vO.z * 26.)) - .5) * w.w * .9)); }
        diffuseColor.rgb *= .7 + 1.3 * skin; float hole = smoothstep(.72, 1., gBlood); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.34,.003,.007), vec3(.05,.0,.001), hole), gBlood);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .12, gBlood);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float cr = smoothstep(.034, 0., abs(fbm(vO * 4.2 + 11.) - .46)) * (1. - bone) * (1. - gBlood);
        float rim = pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 3.);
        totalEmissiveRadiance += uGlow * cr * cr * uCrack * .62 * (1. + uScream * 2.) + rim * (uGlow * .22 + vec3(.1,.07,.22)) + vec3(.1,.0,.002) * gBlood * (1.2 - gBlood) + vec3(.3,.06,.045) * uHit;`);
  };
  mat.customProgramCacheKey = () => 'creature-skin';
  return { mat, hit, wounds, scream, next: 0 };
}

interface Rig {
  root: THREE.Group; body: THREE.Object3D; skins: Skin[]; glow: THREE.MeshBasicMaterial; base: THREE.Color; time: number; phase: number;
  animate(c: Creature, speed: number, dt: number, time: number): void; flinch: number; last: THREE.Vector3; speed: number;
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const splitterHalf = (side: number): THREE.BufferGeometry => {
  const flesh = 0x3a2430, bone = 0xfff0d8;
  const half = blob(v => {
    const n = 1 + 0.1 * Math.sin(v.y * 9 + v.x * 4) + 0.07 * Math.sin(v.z * 13);
    v.multiplyScalar(n); v.x = side * Math.max(0.03, v.x * side); v.y *= v.y > 0 ? 1.05 : 0.8; v.z *= v.z < 0 ? 1 : 1.15;
    v.multiplyScalar(0.58);
  }, 30, 22);
  const parts = [paint(half, flesh)];
  for (let i = 0; i < 8; i++) { const a = -1.05 + i * 0.3; const at = V(side * 0.05, Math.sin(a) * 0.52, -Math.cos(a) * 0.55); parts.push(paint(cone(at, V(-side * 1, 0, -0.75), 0.045, 0.2 + 0.09 * Math.sin(i * 2.1)), bone)); }
  for (let i = 0; i < 5; i++) { const a = 0.35 + i * 0.5; parts.push(paint(cone(V(side * 0.22, Math.sin(a) * 0.52, 0.12 + Math.cos(a) * 0.4), V(side * 0.5, 0.9, 0.7), 0.06, 0.3), 0x221018)); }
  return merge(parts);
};

function splitterRig(): Rig {
  const base = new THREE.Color(5.2, 1.1, 0.2), skin = makeSkin(new THREE.Color(2.6, 0.5, 0.08), 1, 0.42), glow = new THREE.MeshBasicMaterial({ color: base.clone() });
  const root = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.95; root.add(body);
  const halves = [-1, 1].map(s => { const m = new THREE.Mesh(shared(`half${s}`, () => splitterHalf(s)), skin.mat); body.add(m); return m; });
  body.add(new THREE.Mesh(shared('core', () => merge([paint(new THREE.SphereGeometry(0.4, 12, 10), 0xffffff), paint(new THREE.SphereGeometry(0.17, 12, 10).translate(0, 0.27, -0.49), 0xffffff)])), glow));
  const legs = [[-1, -0.32], [1, -0.32], [-1, 0.34], [1, 0.34]].map(([s, z]) => {
    const m = new THREE.Mesh(shared(`leg${s}`, () => paint(limb([[0, 0, 0], [s * 0.42, 0.3, 0], [s * 0.6, -0.32, 0], [s * 0.66, -0.86, -0.06]], 0.12, 0.025), 0x2c1a24)), skin.mat);
    m.position.set(s * 0.32, -0.08, z); m.rotation.y = -s * z * 1.2; body.add(m); return m;
  });
  return rig(root, body, [skin], glow, base, (c, speed, dt, t) => {
    const r = legs.length, run = Math.min(1, speed / 4);
    legs.forEach((l, i) => { const p = t * 1.35 + (i === 0 || i === 3 ? 0 : Math.PI); l.rotation.x = Math.sin(p) * 0.6 * run; l.rotation.z = Math.max(0, Math.cos(p)) * 0.45 * run * (i % 2 ? 1 : -1); });
    void r; void dt;
    const open = 0.12 + 0.08 * Math.sin(t * 0.8) + (c.attackIn > 0.55 ? 0.55 : 0);
    halves[0].rotation.y = -open; halves[1].rotation.y = open; halves[0].position.x = -open * 0.12; halves[1].position.x = open * 0.12;
    body.position.y = 0.95 + Math.abs(Math.sin(t * 1.35)) * 0.13 * run; body.rotation.z = Math.sin(t * 1.35) * 0.07 * run; body.rotation.x = -0.12 * run;
  });
}

function screamerRig(): Rig {
  const base = new THREE.Color(0.5, 4.6, 3.4), skin = makeSkin(new THREE.Color(0.15, 1.9, 1.4), 0.8, 0.5), glow = new THREE.MeshBasicMaterial({ color: base.clone() });
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  body.add(new THREE.Mesh(shared('scr', () => {
    const p = [paint(limb([[0, 0.55, 0.1], [0, 1.1, 0.16], [0, 1.5, 0.05], [0, 1.9, -0.05]], 0.24, 0.13, 10), 0x1d3038)];
    p.push(paint(blob(v => { v.set(v.x * 0.34, v.y * 0.42, v.z * 0.36); if (v.z < -0.1) { v.x *= 1.35; v.y *= 1.25; v.z = Math.max(v.z, -0.24); } }).translate(0, 1.95, -0.1), 0x1d3038));
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; p.push(paint(cone(V(Math.cos(a) * 0.36, 1.95 + Math.sin(a) * 0.42, -0.3), V(Math.cos(a) * -0.35, Math.sin(a) * -0.35, -0.8), 0.03, 0.19), 0xfff0d8)); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI + 0; p.push(paint(limb([[0, 2.1, 0.1], [Math.cos(a) * 0.45, 2.35 + Math.sin(a) * 0.3, 0.3], [Math.cos(a) * 0.75, 2.3 + Math.sin(a) * 0.65, 0.65]], 0.05, 0.01, 5), 0x122228)); }
    return merge(p);
  }), skin.mat));
  body.add(new THREE.Mesh(shared('scrg', () => paint(blob(v => v.set(v.x * 0.35, v.y * 0.42, v.z * 0.07), 16, 12).translate(0, 1.95, -0.32), 0xffffff)), glow));
  const tails = [0, 1, 2, 3, 4].map(i => { const a = i / 5 * Math.PI * 2; const m = new THREE.Mesh(shared('tail', () => paint(limb([[0, 0, 0], [0.12, -0.3, 0], [0.05, -0.62, 0.05], [0.2, -0.85, 0]], 0.09, 0.012, 5), 0x16262c)), skin.mat); m.position.set(Math.cos(a) * 0.12, 0.75, Math.sin(a) * 0.12); m.rotation.y = -a; body.add(m); return m; });
  return rig(root, body, [skin], glow, base, (c, _s, _d, t) => {
    const yell = Math.max(0, (c.screamIn - 3) * 1); skin.scream.value = yell;
    body.position.y = 0.28 + Math.sin(t * 0.32) * 0.13; body.rotation.x = -yell * 0.25 + Math.sin(t * 0.2) * 0.04; body.scale.setScalar(1 + yell * 0.12 * (1 + 0.4 * Math.sin(t * 9)));
    tails.forEach((m, i) => { m.rotation.z = 0.25 + Math.sin(t * 0.45 + i * 1.3) * 0.3; });
  });
}

function stalkerRig(): Rig {
  const base = new THREE.Color(4.6, 0.25, 0.35), skin = makeSkin(new THREE.Color(0.9, 0.06, 0.1), 0.25, 0.32), glow = new THREE.MeshBasicMaterial({ color: base.clone() });
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); const pale = 0xa9a7a0;
  body.add(new THREE.Mesh(shared('stk', () => {
    // Starved: hips, a hollow belly, a cage of ribs, a ridge of spine, and shoulders pulled up to the ears.
    const p = [paint(sinew([[0, 0.98, 0.02], [0, 1.12, 0.05], [0, 1.27, 0.07], [0, 1.46, 0.04], [0, 1.64, 0.0], [0, 1.76, -0.02], [0, 1.92, -0.07]], [0.115, 0.1, 0.07, 0.135, 0.13, 0.062, 0.05], 14), pale)];
    p.push(paint(blob(v => v.set(v.x * 0.2, v.y * 0.25, v.z * 0.12)).translate(0, 1.5, 0.01), pale), paint(blob(v => v.set(v.x * 0.15, v.y * 0.1, v.z * 0.1), 16, 10).translate(0, 1.02, 0.02), pale));
    for (const s of [-1, 1]) {
      p.push(paint(sinew([[0, 1.72, 0.03], [s * 0.13, 1.72, 0.03], [s * 0.245, 1.67, 0]], [0.06, 0.058, 0.062], 10), pale), paint(sinew([[s * 0.02, 1.66, -0.1], [s * 0.12, 1.69, -0.1], [s * 0.22, 1.69, -0.03]], [0.014, 0.019, 0.014], 6), pale), paint(sinew([[s * 0.05, 1.74, -0.01], [s * 0.045, 1.84, -0.05], [s * 0.05, 1.93, -0.05]], [0.022, 0.017, 0.02], 6), pale));
      for (let i = 0; i < 6; i++) { const y = 1.29 + i * 0.064, w = 0.19 - Math.abs(i - 3) * 0.012; p.push(paint(sinew([[s * 0.01, y + 0.05, 0.13], [s * w * 0.9, y + 0.035, 0.075], [s * w, y, -0.03], [s * 0.045, y - 0.03, -0.128]], [0.011, 0.017, 0.016, 0.009], 6), pale)); }
    }
    for (let i = 0; i < 11; i++) p.push(paint(cone(V(0, 1.1 + i * 0.066, 0.12 + 0.03 * Math.sin(i * 0.5)), V(0, 0.35, 1), 0.02, 0.06 + 0.02 * (i % 2)), 0x6f6a66));
    return merge(p);
  }), skin.mat));
  const head = new THREE.Group(); head.position.set(0, 1.9, -0.06); body.add(head);
  head.add(new THREE.Mesh(shared('stkh', () => paint(blob(v => { const y = v.y; v.set(v.x * 0.15, v.y * 0.33, v.z * 0.19); if (y < 0) v.x *= 1 + y * 0.55; v.z += Math.max(0, y) ** 2 * 0.1; const dent = Math.exp(-((v.x * v.x) / 0.0016)) * Math.max(0, -v.z) * 4; v.z += dent * 0.035; if (y > -0.75 && y < -0.35 && v.z < 0) v.z -= 0.02; }, 26, 24).translate(0, 0.14, 0), pale)), skin.mat));
  head.add(new THREE.Mesh(shared('stkg', () => paint(blob(v => v.set(v.x * 0.013, v.y * 0.24, v.z * 0.035), 8, 12).translate(0, 0.15, -0.15), 0xffffff)), glow));
  const arm = (s: number) => { const m = new THREE.Mesh(shared(`arm${s}`, () => {
    const p = [paint(sinew([[0, 0.01, 0], [s * 0.05, -0.2, 0.05], [s * 0.1, -0.5, 0.09], [s * 0.09, -0.68, 0.02], [s * 0.06, -1.02, -0.12]], [0.062, 0.05, 0.036, 0.042, 0.021], 10), pale), paint(blob(v => v.set(v.x * 0.045, v.y * 0.06, v.z * 0.03), 10, 8).translate(s * 0.06, -1.08, -0.15), pale)];
    for (let i = 0; i < 4; i++) { const x = s * 0.06 + (i - 1.5) * 0.026, out = (i - 1.5) * 0.05; p.push(paint(sinew([[x, -1.1, -0.16], [x + out * 0.6, -1.22, -0.21], [x + out, -1.33, -0.19]], [0.015, 0.014, 0.009], 6, true, 3), pale), paint(cone(V(x + out, -1.32, -0.19), V(out * 0.8, -1, 0.25), 0.011, 0.19), 0x1b1518)); }
    p.push(paint(sinew([[s * 0.02, -1.06, -0.14], [-s * 0.02, -1.14, -0.2], [-s * 0.025, -1.24, -0.22]], [0.015, 0.014, 0.004], 6, true, 3), pale)); return merge(p);
  }), skin.mat); m.position.set(s * 0.25, 1.67, 0); body.add(m); return m; };
  const leg = (s: number) => { const m = new THREE.Mesh(shared('stleg', () => {
    const p = [paint(sinew([[0, 0.03, 0], [0, -0.2, -0.09], [0, -0.48, -0.16], [0, -0.62, -0.05], [0, -0.84, 0.12], [0, -0.99, -0.02]], [0.09, 0.075, 0.046, 0.05, 0.027, 0.024], 10), pale)];
    for (let i = 0; i < 3; i++) p.push(paint(sinew([[0, -0.97, 0], [(i - 1) * 0.04, -1.0, -0.09], [(i - 1) * 0.075, -1.03, -0.2]], [0.026, 0.02, 0.006], 6, false, 3), pale)); return merge(p);
  }), skin.mat); m.position.set(s * 0.1, 1.04, 0); body.add(m); return m; };
  const arms = [arm(-1), arm(1)], legs = [leg(-1), leg(1)]; let twitch = 0;
  return rig(root, body, [skin], glow, base, (c, speed, dt, t) => {
    twitch -= dt; if (twitch < 0) { twitch = 0.3 + Math.random() * 1.6; head.rotation.z = (Math.random() - 0.5) * 0.9; head.rotation.y = (Math.random() - 0.5) * 0.4; }
    if (c.frozen) return;
    const run = Math.min(1, speed / 5);
    legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 0.75 + i * Math.PI) * 1.05 * run; });
    arms.forEach((l, i) => { l.rotation.x = 1.15 * run + Math.sin(t * 0.75 + i * Math.PI + 1) * 0.55; l.rotation.z = (i ? 1 : -1) * 0.18; });
    body.rotation.x = -0.32 * run;
  });
}

const cache = new Map<string, THREE.BufferGeometry>();
const shared = (key: string, make: () => THREE.BufferGeometry) => { let g = cache.get(key); if (!g) cache.set(key, g = make()); return g; };
function rig(root: THREE.Group, body: THREE.Object3D, skins: Skin[], glow: THREE.MeshBasicMaterial, base: THREE.Color, animate: Rig['animate']): Rig {
  return { root, body, skins, glow, base, animate, time: 0, phase: Math.random() * 9, flinch: 0, last: new THREE.Vector3(), speed: 0 };
}
const MAKE: Record<CreatureKind, () => Rig> = {
  splitter: splitterRig, screamer: screamerRig, stalker: stalkerRig,
  splitterling: () => { const r = splitterRig(); r.body.parent!.scale.setScalar(0.46); return r; },
};

export interface Actor { root: THREE.Group; act(dt: number, o?: { speed?: number; yell?: number; eye?: number }): void }
/** A creature outside the game rules, for the film. */
export function createActor(kind: CreatureKind): Actor {
  const r = MAKE[kind](), c: Creature = { id: 0, kind, pos: { x: 0, y: 0, z: 0 }, facing: 0, push: { x: 0, y: 0, z: 0 }, velY: 0, hp: 1, attackIn: 0, falling: false, frozen: false, holdZ: 0, screamIn: 0 };
  return { root: r.root, act(dt, o = {}) { const speed = o.speed ?? 0; r.time += dt * (3 + speed * 0.9); c.screamIn = 3 + (o.yell ?? 0); r.animate(c, speed, dt, r.time + r.phase); r.glow.color.copy(r.base).multiplyScalar(o.eye ?? 1); } };
}

/** Parts that fly off when a creature is torn apart. */
export const partGeometry = {
  halfLeft: () => shared('half-1', () => splitterHalf(-1)), halfRight: () => shared('half1', () => splitterHalf(1)),
  leg: () => shared('gibleg', () => paint(limb([[0, 0.35, 0], [0.1, 0, 0], [0.04, -0.5, 0]], 0.1, 0.025), 0x2c1a24)),
  screamerHead: () => shared('gibscr', () => { const p = [paint(blob(v => { v.set(v.x * 0.4, v.y * 0.46, v.z * 0.36); v.z = Math.max(v.z, -0.24); }), 0x1d3038)]; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; p.push(paint(cone(V(Math.cos(a) * 0.36, Math.sin(a) * 0.42, -0.2), V(Math.cos(a) * -0.35, Math.sin(a) * -0.35, -0.8), 0.03, 0.19), 0xfff0d8)); } return merge(p); }),
  stalkerHead: () => { if (!cache.has('stkh')) stalkerRig(); return cache.get('stkh')!; },
};

export function createCreatureView(scene: THREE.Scene) {
  const live = new Map<number, Rig>(), spare: Record<CreatureKind, Rig[]> = { splitter: [], splitterling: [], screamer: [], stalker: [] }, kinds = new Map<number, CreatureKind>();
  const free = (id: number) => { const r = live.get(id); if (!r) return; r.root.visible = false; spare[kinds.get(id)!].push(r); live.delete(id); kinds.delete(id); };
  const take = (c: Creature): Rig => {
    const r = spare[c.kind].pop() ?? MAKE[c.kind]();
    if (!r.root.parent) scene.add(r.root);
    r.root.visible = true; r.flinch = 0; r.speed = 0; r.last.set(c.pos.x, c.pos.y, c.pos.z); r.body.rotation.set(0, 0, 0);
    for (const s of r.skins) { s.hit.value = 0; s.next = 0; s.wounds.value.forEach(w => w.set(0, 0, 0, 0)); }
    live.set(c.id, r); kinds.set(c.id, c.kind); return r;
  };
  // Build a few in advance, so the first of each kind does not cause a stutter.
  for (const [kind, n] of [['splitter', 14], ['splitterling', 14], ['screamer', 2], ['stalker', 3]] as const) for (let i = 0; i < n; i++) { const r = MAKE[kind](); r.root.position.set(0, -200, 0); scene.add(r.root); spare[kind].push(r); }
  const tmp = new THREE.Vector3();
  return {
    /** Position of the body, for drips. */
    each(fn: (pos: THREE.Vector3, wounds: number) => void) { for (const r of live.values()) if (r.skins[0].next) fn(r.root.position, r.skins[0].next); },
    /** held: creatures already dead in the rules, but kept on screen until the bullet arrives. */
    update(game: Game, events: GameEvent[], dt: number, set: Settings, held?: Set<number>) {
      const alive = new Set<number>();
      for (const c of game.creatures) {
        alive.add(c.id);
        let r = live.get(c.id);
        if (!r) { if (held?.size) continue; r = take(c); }
        r.root.position.set(c.pos.x, c.pos.y, c.pos.z);
        const moved = tmp.copy(r.root.position).sub(r.last).setY(0).length(); r.last.copy(r.root.position);
        if (dt > 1e-5) r.speed += (Math.min(16, moved / dt) - r.speed) * Math.min(1, dt * 10);
        r.time += dt * (6 + r.speed * (c.kind === 'splitterling' ? 1.5 : 0.9));
        let turn = c.facing - r.root.rotation.y; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); r.root.rotation.y += turn * Math.min(1, dt * 12);
        const pull = c.pull ?? 0, base = (r.root.userData.size ??= r.root.scale.x) as number, thin = pull > 0.7 ? Math.min(1, (pull - 0.7) / 0.28) : 0;
        r.root.scale.set(base * (1 - thin * 0.7), base * (1 + thin * 0.5 - thin * thin * 0.8), base * (1 - thin * 0.7)); r.root.rotation.z = pull ? r.root.rotation.z + dt * pull * 7 : 0;
        if (c.stun) { r.root.position.x += (Math.random() - 0.5) * 0.09; r.root.position.z += (Math.random() - 0.5) * 0.09; r.flinch = Math.max(r.flinch, 0.4); }
        r.root.rotation.x = c.falling || pull || c.pos.y > 0.05 ? r.root.rotation.x + dt * 5 : c.pos.y < 0 ? 0.9 : 0;
        r.animate(c, r.speed, dt, r.time + r.phase);
        r.flinch *= Math.exp(-dt * 9); r.body.rotation.x += r.flinch * 0.5;
        for (const s of r.skins) s.hit.value *= Math.exp(-dt * 16);
        r.glow.color.copy(r.base).multiplyScalar(0.85 + 0.15 * Math.sin(r.time) + r.flinch);
      }
      for (const e of events) {
        if (e.type === 'hit') {
          const r = live.get(e.id); if (!r) continue;
          r.flinch = Math.min(1.2, r.flinch + 0.35);
          for (const s of r.skins) {
            s.hit.value = Math.min(1, s.hit.value + 0.35);
            if (set.blood !== 'full') continue;
            r.root.updateMatrixWorld(); tmp.set(e.pos.x, e.pos.y, e.pos.z); r.body.worldToLocal(tmp);
            const w = s.wounds.value[s.next++ % MAX_WOUNDS]; w.set(tmp.x, tmp.y, tmp.z, Math.min(0.42, CREATURES[e.kind].radius * (e.weak ? 0.75 : 0.5) / r.root.scale.x));
          }
        } else if (e.type === 'killed') free(e.id);
      }
      for (const id of [...live.keys()]) if (!alive.has(id) && !held?.has(id)) free(id);
    },
  };
}
