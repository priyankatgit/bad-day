import * as THREE from 'three';
import type { Post } from '../render/post';
import type { World } from '../render/scene';
import { createWarmer } from '../render/warm';
import { createFleet, createInterior } from './aliens';
import { createAttack } from './attack';
import { forget, paintNext, waiting } from './bake';
import { createBlackHole } from './blackhole';
import { createEntry } from './entry';
import { createNebula } from './nebula';
import { BODIES, solarPose, STOPS } from './route';
import { createDeepSpace, createSolar, createWormhole } from './space';
import type { Clay } from './sculpt.worker';
import { BOLTS, CUES, LABELS, LAND, MOUTH, PUMP, shotAt, slowed, startOf, TOTAL, WAKE, type Cue, type ShotId } from './timeline';

/** Sounds are handed over this early, so each one starts on its exact moment and not on the next picture. */
const AHEAD = 0.3;

const clamp = (x: number) => Math.max(0, Math.min(1, x)), ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Smooth value through [time, value] keys: straight lines, averaged over a moment so nothing jerks. */
const track = (keys: [number, number][], soft = 0.5) => { const at = (t: number) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) return mix(keys[i - 1][1], keys[i][1], (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])); return keys[keys.length - 1][1]; }; return (t: number) => { let s = 0, w = 0; for (let i = -6; i <= 6; i++) { const g = Math.exp(-i * i / 10); s += at(t + i / 6 * soft) * g; w += g; } return s / w; }; };

// Drift past each galaxy, then a quick rush through the dark to the next.
const FAR = track([[0, 27], [1.2, 39], [3.7, 49], [4.7, 79], [7.7, 90], [8.7, 121], [11.7, 131], [12.7, 169], [15.4, 183], [17, 198.6]], 0.6), SIDE = track([[0, 0], [2.4, 2.2], [5.8, -2.4], [9.8, 1.8], [13.6, 0.9], [15.4, 2.2], [17, 3.1]], 1);
const NEAR_HOLE = track([[0, 46], [2.6, 21], [4, 15], [8.6, 10.6], [10.5, 4.6]], 1);

// The ship's own space: beneath it, out past the wing, and into the lit hull.
const FX = track([[0, 2.6], [4.4, 3], [6.4, 20], [8.4, 29], [11, 13.4]], 1), FY = track([[0, -7.2], [4.6, -7], [6.6, -5], [8.4, 6], [11, 0.6]], 1), FZ = track([[0, -44], [4.6, -20], [6.6, -6], [8.6, -9], [11, -12.4]], 1);
// One walk through the bridge: between the ranks, around the hologram, up to the commander's face.
const CX = track([[0, 0], [4.6, 0.1], [7, 2.5], [9.2, 1.1], [12.5, 0.35]], 0.9), CY = track([[0, 1.45], [4.6, 1.6], [7, 2.2], [9.2, 3.2], [12.5, 3.72]], 0.9), CZ = track([[0, 4.5], [4.8, -13], [7.1, -23.6], [9.2, -27.2], [12.5, -28.9]], 0.9);
// One flight over the burning city: up from the roof, between the towers, round, and back down behind the hero.
const AX = track([[0, -5.6], [2.6, -5], [4.3, 0], [6.3, 7], [8.4, 14], [10.6, 8], [13.5, 2.6]], 1), AY = track([[0, 2.5], [2.6, 3.4], [4.3, 21], [6.3, 34], [8.4, 48], [10.6, 27], [13.5, 0.45]], 1), AZ = track([[0, 14.5], [2.6, 12], [4.3, -22], [6.3, -64], [8.4, -26], [10.6, 16], [13.5, 6.2]], 1);
const LX = track([[0, 2], [2.6, 3], [4.3, -34], [6.3, 40], [8.4, 4], [13.5, -0.2]], 1), LY = track([[0, 13], [1.2, 38], [2.8, 30], [4.3, 16], [6.3, 30], [8.4, 6], [11, 14], [13.5, 2.2]], 1), LZ = track([[0, -40], [1.5, -70], [4.3, -84], [6.3, -130], [8.4, -120], [11, -110], [13.5, -6]], 1), BANK = track([[0, 0], [3, 0.04], [4.8, -0.3], [6.4, 0.28], [8.4, 0.08], [11, 0], [13.5, 0]], 1);
// One circle around the hero, ending inside their head.
const ROUND = track([[0, 0.4], [1.4, -0.1], [4.4, -2.45], [6.8, -5.7], [8.4, -Math.PI * 2], [10, -Math.PI * 2]], 0.9), AWAY = track([[0, 6.75], [1.6, 4.4], [3.9, 1.5], [5.4, 1.5], [6.9, 2.7], [9.4, 0], [10, 0]], 0.6), HIGH = track([[0, 0.45], [2, 0.8], [4.2, 1.32], [6.8, 1.95], [9, 1.7], [10, 1.7]], 0.7);

export interface Intro { readonly time: number; ready: Promise<void>; crewed: Promise<unknown>; warmed: Promise<unknown>; /** Our planet, once it is painted. */ earth(): THREE.Group | null; update(dt: number, flashes: boolean, cue: (c: Cue, at: number) => void): boolean; seek(t: number): void; finish(): void }
/** The director: decides, for any second of the film, which world is on screen and where the camera is. */
export function createIntro(renderer: THREE.WebGLRenderer, world: World, env: THREE.Texture, post: Post, eye: THREE.Vector3): Intro {
  const cam = new THREE.PerspectiveCamera(50, 1, 0.01, 1200), look = new THREE.Vector3(), w = new THREE.Vector3();
  const parts: { solar?: ReturnType<typeof createSolar>; deep?: ReturnType<typeof createDeepSpace>; fleet?: ReturnType<typeof createFleet>; inside?: ReturnType<typeof createInterior>; hole?: ReturnType<typeof createWormhole>; abyss?: ReturnType<typeof createBlackHole>; cloud?: ReturnType<typeof createNebula>; attack?: ReturnType<typeof createAttack> } = {};
  const clay = new Promise<Clay>((ok, bad) => { const k = new Worker(new URL('./sculpt.worker.ts', import.meta.url), { type: 'module' }); k.onmessage = e => { ok(e.data); k.terminate(); }; k.onerror = e => { console.warn('The crew could not be sculpted', e.message); bad(new Error(e.message)); }; }); clay.catch(() => undefined);
  const entry = createEntry();
  // One heavy piece per turn, so the menu keeps moving while the film loads.
  let over = false;
  const warm = createWarmer(renderer, () => over), warms: (() => Promise<unknown>)[] = [];
  const add = <T extends { scene: THREE.Scene }>(p: T): T => { warms.push(() => warm(p.scene, cam)); return p; };
  /** The city as it is during the attack: every ship, fire and light in place. */
  const war = () => { const a = parts.attack!, was = [a.root.visible, a.hero.root.visible, entry.city.visible]; a.root.visible = a.hero.root.visible = entry.city.visible = true; return () => { [a.root.visible, a.hero.root.visible, entry.city.visible] = was; }; };
  // The solar system and the attack are also needed when the film is skipped: they come first and last.
  const steps = [() => { parts.solar = add(createSolar(renderer, env)); parts.solar.scene.add(entry.sky); }, () => { parts.deep = add(createDeepSpace(renderer)); }, () => { parts.hole = add(createWormhole()); }, () => { parts.cloud = add(createNebula(renderer)); }, () => { parts.abyss = add(createBlackHole(renderer, env)); }, () => { parts.fleet = add(createFleet(env)); },
    () => { const mask = ((parts.solar!.earth.userData.ball as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uMask.value as THREE.Texture; parts.inside = createInterior(env, mask, clay); }, () => { parts.attack = createAttack(world, env, clay, renderer); parts.attack.root.visible = false; world.scene.add(entry.city); warms.push(() => warm(world.scene, world.camera, war)); }];
  const next = () => { steps.shift()?.(); };
  const pause = () => new Promise(r => setTimeout(r, 30));
  const ready = (async () => { while (steps.length || waiting()) { await pause(); if (waiting()) paintNext(); else next(); if (!waiting()) while (warms.length) await warms.shift()!(); } })();
  /** Everything is in the graphics chip's hands, the sculpted crew too. */
  const warmed = ready.then(async () => { post.keep(); await parts.inside?.manned; if (!over) await warm(parts.inside!.scene, cam); await parts.attack!.hero.dressed; if (!over) await warm(world.scene, world.camera, war); for (const p of world.poses) if (!over) await warm.glance(world.scene, world.camera, p); }).catch(() => undefined);
  let time = 0, cueAt = 0, labelled = '';
  const el = document.getElementById('film')!, title = el.querySelector('h2')!, sub = el.querySelector('p')!, fact = el.querySelector('em')!; const last = new THREE.Vector3(), speed = new THREE.Vector3(); let lastT = -1, seenFlashes = true;
  /** Which way and how fast the camera flies, for the star streaks and motion blur. */
  const pace = () => { const d = time - lastT; if (d > 0.0005 && d < 0.2) speed.lerp(w.copy(cam.position).sub(last).divideScalar(d), 0.5); else if (d) speed.set(0, 0, 0); last.copy(cam.position); lastT = time; return speed; };
  const aim = (x: number, y: number, z: number, fov: number, roll = 0) => { cam.lookAt(look.set(x, y, z)); cam.rotateZ(roll); cam.fov = fov; };
  const city = world.camera, cityAim = (x: number, y: number, z: number, fov: number, roll = 0) => { city.up.set(0, 1, 0); city.lookAt(look.set(x, y, z)); city.rotateZ(roll); if (city.fov !== fov) { city.fov = fov; city.updateProjectionMatrix(); } };
  const jolt = (c: THREE.Camera, k: number) => { if (k < 0.001) return; c.position.x += Math.sin(time * 71) * k; c.position.y += Math.sin(time * 83 + 2) * k; c.rotateZ(Math.sin(time * 59 + 4) * k * 0.12); };

  /** Lightning inside the cloud, three strokes as we fall through. */
  const bolt = (t: number) => [BOLTS[0], BOLTS[0] + 0.12, BOLTS[1]].reduce((s, at) => s + (t > at ? Math.exp(-(t - at) * 9) : 0), 0) * (seenFlashes ? 3.4 : 0.8);
  /** One flight from Earth to the hero's eyes. No fades: each place begins inside the picture the last one ended on. */
  function draw(dt: number, flashes: boolean): void {
    seenFlashes = flashes; const { id, p, t } = shotAt(time)!, fx = { shift: 0.05, blur: 0, hurt: 0, bars: 1, flash: 0, drain: 0, fade: 0 };
    const show = (scene: THREE.Scene) => { cam.updateProjectionMatrix(); cam.updateMatrixWorld(); post.view(scene, cam); };
    if (id in STOPS || id === 'arrival') {
      const o = parts.solar!;
      if (id !== 'arrival') {
        const pose = solarPose(time); cam.position.copy(pose.pos); cam.quaternion.copy(pose.turn); cam.fov = pose.fov; if (id === 'earth') fx.fade = 1 - ease(t / 2.6);
        if (id === 'voyager') { o.voyager.lookAt(w.copy(BODIES.voyager.at).multiplyScalar(2).sub(BODIES.sun.at)); o.voyager.rotateY(0.16); o.voyager.rotateZ(0.5 + slowed(time) * 0.03); const q = ease((t - 7.1) / 1.4); cam.position.addScaledVector(w.set(0.2, 0.15, 1), 60 * q ** 3); cam.fov += q * 16; fx.blur = q * 0.5; }
        const v = pace().length(); fx.blur = Math.max(fx.blur, clamp((v - 14) / 90) * 0.6); fx.shift += clamp(v / 120) * 0.1;
      } else {
        const fly = clamp(t / 4.6), z = Math.exp(mix(Math.log(200), Math.log(1.5), 1 - (1 - fly) ** 1.35)), b = clamp((t - 4.3) / 3.2); cam.position.set(0.18 * Math.min(1, z), 0.2 + z * 0.004, mix(z, 1.012, ease(b)));
        aim(mix(0, 0.45, ease(b)), mix(0, 0.52, ease(b)), 0, 64 + b * 22, Math.sin(t * 1.4) * 0.18); fx.blur = 0.75 - b * 0.45; fx.shift = 0.2 - b * 0.12; const burn = ease((t - 3.9) / 1.3) * (1 - ease((t - 6.1) / 0.9)); jolt(cam, burn * 0.006); entry.u.uHeat.value = burn * (flashes ? 0.9 + 0.1 * Math.sin(t * 47) : 0.8); entry.u.uCloud.value = ease((t - 5.4) / 1.3); entry.u.uOpen.value = 0; entry.u.uTime.value = t; entry.u.uBolt.value = bolt(t); pace();
      }
      entry.u.uAspect.value = cam.aspect; entry.sky.visible = id === 'arrival' && t > 3.8; o.voyager.visible = id === 'voyager' || id === 'neptune'; o.dust.fly(cam.position, speed); o.update(time, cam.position, id === 'arrival');
      show(o.scene);
    } else if (id === 'nebula') {
      // Gliding up between the towers.
      const o = parts.cloud!, k = ease(p * 0.92 + 0.04); cam.position.set(mix(3.4, -2.6, k), mix(-3.4, 2.4, k), mix(24, 9.5, 1 - (1 - p) ** 1.7)); aim(mix(1.5, -1.4, k), mix(1, 3.6, k), -14, mix(48, 54, p), mix(0.1, -0.06, k)); fx.blur = 0.4 * Math.exp(-t * 2); o.update(t); show(o.scene);
    } else if (id === 'milkyway' || id === 'galaxies') {
      const o = parts.deep!; const g = time - startOf('milkyway'), len = 8.5;
      if (g < len) { const k = ease(g / 6.2), d = mix(1.5, 27, k) + Math.max(0, g - 5) * 0.12; cam.position.set(mix(4.6, 0, k), mix(0.25, 3.4, k), mix(2.4, 27, k) + (d - mix(1.5, 27, k))); aim(0, mix(-0.3, 0, k), 0, mix(mix(70, 35, k), 50, ease((g - 7) / 1.5)), 0.25 * (1 - k)); fx.blur = 0.5 * (1 - k); }
      else {
        const z = FAR(t), stops: [THREE.Object3D, number][] = [[o.andromeda, 0], [o.whirlpool, 4.1], [o.sombrero, 8.1], [o.cartwheel, 12.1]]; w.set(0, 0, 0); let sum = 0;
        stops.forEach(([q, at], i) => { const end = i < 3 ? stops[i + 1][1] : 99, k = clamp((t - at + 0.6) / 1.2) * clamp((end - t + 0.6) / 1.2); w.addScaledVector(q.position, k); sum += k; }); w.divideScalar(sum || 1);
        const settle = ease(t / 2.2); cam.position.set(SIDE(t), mix(3.4, 0.6 + Math.sin(t * 0.5) * 0.6, settle), z); if (w.z < z + 6) w.z = z + 6; { const off = ease((t - 14.2) / 1.6); w.x = mix(w.x, cam.position.x + 0.6, off); w.y = mix(w.y, cam.position.y, off); }
        // Turning away from home: one smooth swing from looking back to looking ahead.
        const swing = ease(t / 1.7), yaw = Math.atan2(w.x - cam.position.x, w.z - z), tilt = Math.atan2(w.y - cam.position.y, Math.hypot(w.x - cam.position.x, w.z - z)), a = mix(Math.PI, yaw, swing), e = mix(-0.125, tilt, swing); aim(cam.position.x + Math.sin(a) * Math.cos(e) * 10, cam.position.y + Math.sin(e) * 10, z + Math.cos(a) * Math.cos(e) * 10, mix(50, 60, ease((t - 13) / 3)), Math.sin(t * 0.4) * 0.16);
        fx.blur = clamp((speed.length() - 9) / 32) * 0.6 + 0.6 * ease((t - 15.4) / 1.6);
      }
      o.update(dt, cam.position); o.dust.fly(cam.position, pace());
      show(o.scene);
    } else if (id === 'blackhole') {
      // Skimming low over the burning disc while time itself slows, then falling towards the edge.
      const o = parts.abyss!, r = NEAR_HOLE(t), a = -0.5 + t * 0.07, e = mix(0.19, 0.075, ease(t / 7)), q = ease((t - 8.8) / 1.7); cam.position.set(Math.sin(a) * r, Math.sin(e) * r, Math.cos(a) * r); aim(mix(0, 1.6, ease((t - 3) / 5)) * (1 - q), mix(0.2, 0.5, ease((t - 3) / 5)) * (1 - q), 0, mix(44, 56, ease(t / 9)) + q * 20, mix(-0.24, 0.04, ease(t / 9))); fx.blur = 0.5 * Math.exp(-t * 1.5) + q * 0.4; o.update(cam, slowed(time) - slowed(startOf('blackhole')), 0); show(o.scene);
    } else if (id === 'fleet') {
      const o = parts.fleet!, sz = -5.2 * t; o.update(t, 0); cam.position.set(FX(t), FY(t), sz + FZ(t)); const k = ease((t - 4.6) / 2.6), n = ease((t - 8.4) / 2.2); aim(mix(mix(0, 1, k), 6, n), mix(mix(-1, 0, k), 0.2, n), sz + mix(mix(0, -7, k), -12.5, n), mix(66, 50, k), 0.1 - k * 0.16); jolt(cam, 0.02 * (1 - k)); fx.blur = 0.55 * ease((t - 9.6) / 1.4); show(o.scene);
    } else if (id === 'crew') {
      const o = parts.inside!, wake = ease((t - WAKE) / 0.4); o.update(t + 3, ease((t - 2.6) / 4), wake); const n = clamp((t - 11.1) / 1.4) ** 2.2;
      cam.position.set(mix(CX(t), o.eye.x, n), mix(CY(t), o.eye.y, n), mix(CZ(t), o.eye.z + 0.045, n)); const k = ease((t - 4.4) / 2), q = ease((t - 7) / 1.9); aim(mix(mix(Math.sin(t * 0.4) * 0.8, 0, k), o.eye.x, q), mix(mix(1.9, 2.6, k), mix(o.eye.y - 0.14, o.eye.y, n), q), mix(mix(CZ(t) - 14, -25.4, k), o.eye.z - 0.2, q), mix(62, 31, q), 0.04 * k); if (t > WAKE) jolt(cam, 0.02 * Math.exp(-(t - WAKE) * 3)); fx.blur = n * 0.3; show(o.scene);
    } else if (id === 'wormhole') {
      const o = parts.hole!, k = clamp(t / MOUTH), n = clamp((t - MOUTH) / (10.5 - MOUTH)); o.u.uTime.value = t; o.u.uNear.value = k ** 1.7; o.u.uIn.value = n > 0 ? Math.max(0.002, n) : 0; o.u.uAspect.value = cam.aspect; fx.shift = 0.06 + n * 0.08; fx.blur = n > 0 ? 0.1 * (1 - ease((n - 0.75) / 0.25)) : k ** 5 * 0.4; show(o.scene);
    } else {
      const o = parts.attack!, white = id === 'white', hero = id === 'hero', at = time - startOf('attack'); post.view(world.scene, city); o.fireHeight(post.height, city.fov); fx.shift = 0.03;
      const peak = flashes ? 0.2 : 0.14; entry.city.visible = white && t < 2; if (white) { entry.u.uAspect.value = city.aspect; entry.u.uHeat.value = 0; entry.u.uTime.value = 7.5 + t; entry.u.uBolt.value = bolt(7.5 + t); entry.u.uOpen.value = ease((t + 0.75) / 1.5); entry.u.uCloud.value = 1 - 0.6 * ease((t - 0.3) / 1.3); } world.film.white = white ? ease((t - 1.9) / 1.7) ** 2 * peak : id === 'attack' ? peak * Math.exp(-t * 1.9) : 0; world.film.arrive = white ? 0 : hero ? 1 : ease((t - 8.6) / 4.6); fx.flash = white && flashes ? ease((t - 3.7) / 0.3) * 0.3 : id === 'attack' && flashes ? 0.3 * Math.exp(-t * 5) : 0;
      o.hero.root.position.set(eye.x, 0, eye.z + 0.02); o.update(at, dt, hero ? t : -1); o.hero.root.visible = hero || at > 9.4; o.hero.update(slowed(time), hero ? (t - PUMP) / 0.36 : 0, 0.2 * (1 - ease((at - 14.5) / 1.6)));
      if (white) { const k = ease(t / 2.3); city.position.set(-5.6 + (1 - k) * 4, mix(150, 2.5, k), 14.5 + (1 - k) * 60); cityAim(mix(-2, 2, k), mix(-30, mix(6, 13, ease((t - 2) / 2)), k), mix(-10, -40, k), 62, (1 - k) * 0.3); fx.blur = 0.5 * (1 - k); }
      else if (!hero) { city.position.set(AX(t), AY(t), AZ(t)); cityAim(LX(t), LY(t), LZ(t), mix(mix(62, 74, ease(t / 1.6)), 54, ease((t - 10.4) / 3)), BANK(t)); fx.blur = 0.16 * ease((t - 3) / 1) * ease((10 - t) / 1.5); jolt(city, o.shake * 0.2 + 0.03 * Math.exp(-t)); }
      else {
        const a = ROUND(t), r = AWAY(t), k = ease((t - 6.4) / 3.2); city.position.set(eye.x + Math.sin(a) * r, HIGH(t), eye.z + Math.cos(a) * r); const near = ease(t / 2.4) * (1 - k);
        cityAim(mix(mix(eye.x - 0.2, eye.x, near), eye.x, k), mix(mix(2.2, 1.46, near), eye.y, k), mix(mix(eye.z - 6, eye.z - 0.05, near), eye.z - 30, k), mix(mix(54, 44, near), 80, k ** 2)); o.hero.root.visible = r > 0.42;
        jolt(city, o.shake * 0.06); fx.bars = 1 - ease((t - 8.4) / 1.5); if (t > LAND) fx.flash = flashes ? 0.9 * Math.exp(-(t - LAND) * 5) : 0;
      }
    }
    Object.assign(post.fx, fx);
  }
  /** Where the place changes, how long the old picture keeps melting into the new one. */
  const MELT: Partial<Record<ShotId, number>> = { nebula: 1.5, blackhole: 1.5, milkyway: 1.7, fleet: 0.8, crew: 1.2, wormhole: 1, arrival: 1.1, white: 0.3 }; let lastShot: ShotId | null = null;
  const join = (id: ShotId, dt: number, flashes: boolean) => { if (lastShot && lastShot !== id && MELT[id]) { const now = time; time = startOf(id) - 0.0005; draw(0, flashes); post.melt = 0; post.keep(); time = now; } lastShot = id; draw(dt, flashes); const m = MELT[id], t = time - startOf(id); post.melt = m && t < m && t >= 0 ? 1 - t / m : 0; };
  return {
    ready, crewed: clay, warmed, earth: () => parts.solar?.earth ?? null, get time() { return time; },
    seek(t) { time = t; lastShot = null; post.melt = 0; cueAt = CUES.findIndex(c => c.at >= t); if (cueAt < 0) cueAt = CUES.length; },
    update(dt, flashes, cue) {
      while (steps.length) next(); while (waiting()) paintNext();
      el.hidden = false; const size = renderer.domElement; cam.aspect = size.width / size.height; time += dt; if (time >= TOTAL) return true;
      while (cueAt < CUES.length && CUES[cueAt].at <= time + AHEAD) { if (time - CUES[cueAt].at < 0.5) cue(CUES[cueAt].cue, CUES[cueAt].at); cueAt++; }
      const l = LABELS.find(o => time >= o.at && time < o.at + o.seconds), key = l ? l.title : ''; if (key !== labelled) { labelled = key; if (l) { title.textContent = l.title; sub.textContent = l.sub; fact.textContent = l.fact ?? ''; } }
      const a = l ? Math.min(1, (time - l.at) * 1.4, (l.at + l.seconds - time) * 2) : 0; title.style.opacity = sub.style.opacity = String(a); fact.style.opacity = l ? String(Math.max(0, Math.min(1, (time - l.at - 0.7) * 1.6, a))) : '0'; if (l) title.style.letterSpacing = `${0.32 + (time - l.at) * 0.025}em`;
      join(shotAt(time)!.id, dt, flashes); return false;
    },
    finish() {
      if (over) return; over = true; if (!parts.solar) next(); steps.splice(0, steps.length - 1); while (steps.length) next(); el.hidden = true; world.film.white = 0; world.film.arrive = 1; world.scene.remove(entry.city); world.camera.up.set(0, 1, 0); parts.attack!.finish(); post.view(world.scene, world.camera); post.melt = 0; Object.assign(post.fx, { bars: 0, fade: 0, blur: 0, hurt: 0 });
      const gone = new Set<THREE.Texture>(); for (const p of [parts.solar, parts.deep, parts.fleet, parts.inside, parts.hole, parts.abyss, parts.cloud]) p?.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.geometry) return; m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) { const u = (q as THREE.ShaderMaterial).uniforms; if (u) for (const x of Object.values(u)) { const t = x.value as THREE.Texture | null; if (t?.isTexture && !t.userData.stays) { gone.add(t); t.dispose(); } } if (q !== undefined) q.dispose(); } });
      forget(t => gone.has(t));
    },
  };
}
