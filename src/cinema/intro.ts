import * as THREE from 'three';
import type { Post } from '../render/post';
import type { World } from '../render/scene';
import { createFleet, createInterior } from './aliens';
import { createAttack } from './attack';
import { createDeepSpace, createSolar, createWormhole, SUN } from './space';
import type { Skin } from './sculpt';
import { CUES, LABELS, shotAt, startOf, TOTAL, type Cue, type ShotId } from './timeline';

const clamp = (x: number) => Math.max(0, Math.min(1, x)), ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Smooth value through [time, value] keys: straight lines, averaged over a moment so nothing jerks. */
const track = (keys: [number, number][], soft = 0.5) => { const at = (t: number) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) return mix(keys[i - 1][1], keys[i][1], (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])); return keys[keys.length - 1][1]; }; return (t: number) => { let s = 0, w = 0; for (let i = -6; i <= 6; i++) { const g = Math.exp(-i * i / 10); s += at(t + i / 6 * soft) * g; w += g; } return s / w; }; };

const OUT = track([[0, Math.log(1.72)], [1.4, Math.log(6.4)], [4.4, Math.log(23)], [6.4, Math.log(62)], [8, Math.log(130)], [9.1, Math.log(205)], [11, Math.log(640)]], 0.55);
const FAR = track([[0, 27], [2.9, 57], [6, 96], [9, 136], [13, 193]], 0.9), SIDE = track([[0, 0], [2, 2.2], [4.6, -2.4], [7.6, 1.8], [11, 0.4], [13, 0]], 0.8);

// The ship's own space: beneath it, out past the wing, and into the lit hull.
const FX = track([[0, 2.6], [4.4, 3], [6.4, 20], [8.4, 29], [11, 13.4]], 1), FY = track([[0, -7.2], [4.6, -7], [6.6, -5], [8.4, 6], [11, 0.6]], 1), FZ = track([[0, -44], [4.6, -20], [6.6, -6], [8.6, -9], [11, -12.4]], 1);
// One walk through the bridge: between the ranks, around the hologram, up to the commander's face.
const CX = track([[0, 0], [4.6, 0.1], [7, 2.5], [9.2, 1.1], [12.5, 0.35]], 0.9), CY = track([[0, 1.45], [4.6, 1.6], [7, 2.2], [9.2, 3.2], [12.5, 3.72]], 0.9), CZ = track([[0, 4.5], [4.8, -13], [7.1, -23.6], [9.2, -27.2], [12.5, -28.9]], 0.9);
// One flight over the burning city: up from the roof, between the towers, round, and back down behind the hero.
const AX = track([[0, -5.6], [2.6, -5], [4.3, 0], [6.3, 7], [8.4, 14], [10.6, 8], [13.5, 2.6]], 1), AY = track([[0, 2.5], [2.6, 3.4], [4.3, 21], [6.3, 34], [8.4, 48], [10.6, 27], [13.5, 0.45]], 1), AZ = track([[0, 14.5], [2.6, 12], [4.3, -22], [6.3, -64], [8.4, -26], [10.6, 16], [13.5, 6.2]], 1);
const LX = track([[0, 2], [2.6, 3], [4.3, -34], [6.3, 40], [8.4, 4], [13.5, -0.2]], 1), LY = track([[0, 13], [1.2, 38], [2.8, 30], [4.3, 16], [6.3, 30], [8.4, 6], [11, 14], [13.5, 2.2]], 1), LZ = track([[0, -40], [1.5, -70], [4.3, -84], [6.3, -130], [8.4, -120], [11, -110], [13.5, -6]], 1), BANK = track([[0, 0], [3, 0.04], [4.8, -0.3], [6.4, 0.28], [8.4, 0.08], [11, 0], [13.5, 0]], 1);
// One circle around the hero, ending inside their head.
const ROUND = track([[0, 0.4], [1.4, -0.1], [4.4, -2.45], [6.8, -5.7], [8.4, -Math.PI * 2], [10, -Math.PI * 2]], 0.9), AWAY = track([[0, 6.75], [1.6, 4.4], [3.9, 1.5], [5.4, 1.5], [6.9, 2.7], [9.4, 0], [10, 0]], 0.6), HIGH = track([[0, 0.45], [2, 0.8], [4.2, 1.32], [6.8, 1.95], [9, 1.7], [10, 1.7]], 0.7);

export interface Intro { readonly time: number; ready: Promise<void>; crewed: Promise<unknown>; update(dt: number, flashes: boolean, cue: (c: Cue) => void): boolean; seek(t: number): void; finish(): void }
/** The director: decides, for any second of the film, which world is on screen and where the camera is. */
export function createIntro(renderer: THREE.WebGLRenderer, world: World, env: THREE.Texture, post: Post, eye: THREE.Vector3): Intro {
  const cam = new THREE.PerspectiveCamera(50, 1, 0.01, 1200), look = new THREE.Vector3(), w = new THREE.Vector3();
  const parts: { solar?: ReturnType<typeof createSolar>; deep?: ReturnType<typeof createDeepSpace>; fleet?: ReturnType<typeof createFleet>; inside?: ReturnType<typeof createInterior>; hole?: ReturnType<typeof createWormhole>; attack?: ReturnType<typeof createAttack> } = {};
  const clay = new Promise<{ body: Skin; head: Skin; chief: Skin }>((ok, bad) => { const k = new Worker(new URL('./sculpt.worker.ts', import.meta.url), { type: 'module' }); k.onmessage = e => { ok(e.data); k.terminate(); }; k.onerror = e => { console.warn('The crew could not be sculpted', e.message); bad(new Error(e.message)); }; }); clay.catch(() => undefined);
  // One heavy piece per turn, so the menu keeps moving while the film loads.
  let over = false;
  const steps = [() => { parts.solar = createSolar(renderer); renderer.compile(parts.solar.scene, cam); }, () => { parts.deep = createDeepSpace(renderer); renderer.compile(parts.deep.scene, cam); }, () => { parts.hole = createWormhole(); renderer.compile(parts.hole.scene, cam); }, () => { parts.fleet = createFleet(env); renderer.compile(parts.fleet.scene, cam); },
    () => { const mask = ((parts.solar!.earth.userData.ball as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uMask.value as THREE.Texture; parts.inside = createInterior(env, mask, clay); void parts.inside.manned.then(() => { if (!over) renderer.compile(parts.inside!.scene, cam); }); renderer.compile(parts.inside.scene, cam); }, () => { parts.attack = createAttack(world, env); parts.attack.root.visible = true; renderer.compile(world.scene, world.camera); parts.attack.root.visible = false; }];
  const next = () => { steps.shift()?.(); };
  const ready = (async () => { while (steps.length) { await new Promise(r => setTimeout(r, 60)); next(); } })();
  let time = 0, cueAt = 0, labelled = '';
  const el = document.getElementById('film')!, title = el.querySelector('h2')!, sub = el.querySelector('p')!;
  const aim = (x: number, y: number, z: number, fov: number, roll = 0) => { cam.lookAt(look.set(x, y, z)); cam.rotateZ(roll); cam.fov = fov; };
  const city = world.camera, cityAim = (x: number, y: number, z: number, fov: number, roll = 0) => { city.up.set(0, 1, 0); city.lookAt(look.set(x, y, z)); city.rotateZ(roll); if (city.fov !== fov) { city.fov = fov; city.updateProjectionMatrix(); } };
  const jolt = (c: THREE.Camera, k: number) => { if (k < 0.001) return; c.position.x += Math.sin(time * 71) * k; c.position.y += Math.sin(time * 83 + 2) * k; c.rotateZ(Math.sin(time * 59 + 4) * k * 0.12); };

  /** One flight from Earth to the hero's eyes. No fades: each place begins inside the picture the last one ended on. */
  function draw(dt: number, flashes: boolean): void {
    const { id, p, t } = shotAt(time)!, fx = { shift: 0.12, blur: 0, hurt: 0, bars: 1, flash: 0, drain: 0, fade: 0 };
    const show = (scene: THREE.Scene) => { cam.updateProjectionMatrix(); cam.updateMatrixWorld(); post.view(scene, cam); };
    if (id === 'earth' || id === 'planets' || id === 'arrival') {
      const o = parts.solar!; o.update(time); const turn = Math.atan2(-SUN.z, -SUN.x);
      if (id === 'earth') {
        const a = turn + mix(0.5, 0.86, p * p * (2 - p)), r = mix(1.42, 1.72, p * p); cam.position.set(Math.cos(a) * r, 0.3 + 0.1 * p, Math.sin(a) * r); aim(-0.55 + 0.35 * p, 0.42 - 0.3 * p, -0.2, 52, 0.22 * (1 - p)); fx.fade = 1 - ease(t / 2.6);
      } else if (id === 'planets') {
        const z = Math.exp(OUT(t)), k = ease(t / 2.4), a = turn + 0.86; cam.position.set(mix(Math.cos(a) * 1.72, 0.1, k), mix(0.4, 0.35, k) + z * 0.004, k < 1 ? mix(Math.sin(a) * z, z, k) : z); aim(mix(-0.2, 0, k), mix(0.12, 0, k), mix(-0.2, 0, k), mix(52, 62, ease(p)), Math.sin(p * Math.PI) * 0.12); fx.blur = 0.55 * ease(t / 3); fx.shift = 0.12 + 0.18 * ease(t / 3);
      } else {
        const fly = clamp(t / 4.6), z = Math.exp(mix(Math.log(230), Math.log(1.5), 1 - (1 - fly) ** 1.35)), b = clamp((t - 4.3) / 3.2); cam.position.set(0.18 * Math.min(1, z), 0.2 + z * 0.004, mix(z, 1.012, ease(b)));
        aim(mix(0, 0.45, ease(b)), mix(0, 0.52, ease(b)), 0, 64 + b * 22, Math.sin(t * 1.4) * 0.18); fx.blur = 0.75 - b * 0.2; fx.shift = 0.4; jolt(cam, b * b * 0.007); fx.flash = Math.max(b ** 3 * (flashes ? 0.7 : 0.2), flashes ? 1.3 * Math.exp(-t * 3.2) : 0); fx.hurt = b;
      }
      show(o.scene);
    } else if (id === 'milkyway' || id === 'galaxies') {
      const o = parts.deep!; o.update(dt); const g = time - startOf('milkyway'), len = 8.5;
      if (g < len) { const k = ease(g / 6.2), d = mix(1.5, 27, k) + Math.max(0, g - 5) * 0.12; cam.position.set(mix(4.6, 0, k), mix(0.25, 3.4, k), mix(2.4, 27, k) + (d - mix(1.5, 27, k))); aim(0, mix(-0.3, 0, k), 0, mix(70, 50, k), 0.25 * (1 - k)); fx.blur = 0.5 * (1 - k); }
      else {
        const z = FAR(t), stops: [THREE.Object3D, number][] = [[o.andromeda, 0], [o.whirlpool, 3], [o.sombrero, 6.1], [o.cartwheel, 9]]; w.set(0, 0, 0); let sum = 0;
        stops.forEach(([q, at], i) => { const end = i < 3 ? stops[i + 1][1] : 99, k = clamp((t - at + 0.6) / 1.2) * clamp((end - t + 0.6) / 1.2); w.addScaledVector(q.position, k); sum += k; }); w.divideScalar(sum || 1);
        const settle = ease(t / 2.2); cam.position.set(SIDE(t), mix(3.4, 0.6 + Math.sin(t * 0.5) * 0.6, settle), z); if (w.z < z + 6) w.z = z + 6;
        // Turning away from home: one smooth swing from looking back to looking ahead.
        const swing = ease(t / 1.7), yaw = Math.atan2(w.x - cam.position.x, w.z - z), tilt = Math.atan2(w.y - cam.position.y, Math.hypot(w.x - cam.position.x, w.z - z)), a = mix(Math.PI, yaw, swing), e = mix(-0.125, tilt, swing); aim(cam.position.x + Math.sin(a) * Math.cos(e) * 10, cam.position.y + Math.sin(e) * 10, z + Math.cos(a) * Math.cos(e) * 10, mix(50, 64, ease((t - 9.6) / 3)), Math.sin(t * 0.55) * 0.2);
        fx.blur = 0.2 * settle + 0.75 * ease((t - 11) / 2); fx.shift = 0.12 + 0.12 * settle; if (flashes) fx.flash = 1.1 * ease((t - 12.2) / 0.8) ** 2;
      }
      show(o.scene);
    } else if (id === 'fleet') {
      const o = parts.fleet!, sz = -5.2 * t; o.update(t, 0); cam.position.set(FX(t), FY(t), sz + FZ(t)); const k = ease((t - 4.6) / 2.6), n = ease((t - 8.4) / 2.2); aim(mix(mix(0, 1, k), 6, n), mix(mix(-1, 0, k), 0.2, n), sz + mix(mix(0, -7, k), -12.5, n), mix(66, 50, k), 0.1 - k * 0.16); jolt(cam, 0.02 * (1 - k)); fx.blur = 0.55 * ease((t - 9.6) / 1.4); if (flashes) fx.flash = 1.1 * Math.exp(-t * 2.6); show(o.scene);
    } else if (id === 'crew') {
      const o = parts.inside!, wake = ease((t - 9.05) / 0.4); o.update(t + 3, dt, ease((t - 2.6) / 4), wake); const n = clamp((t - 11.1) / 1.4) ** 2.2;
      cam.position.set(mix(CX(t), o.eye.x, n), mix(CY(t), o.eye.y, n), mix(CZ(t), o.eye.z + 0.075, n)); const k = ease((t - 4.4) / 2), q = ease((t - 7) / 1.9); aim(mix(mix(Math.sin(t * 0.4) * 0.8, 0, k), o.eye.x, q), mix(mix(1.9, 2.6, k), mix(o.eye.y - 0.14, o.eye.y, n), q), mix(mix(CZ(t) - 14, -25.4, k), o.eye.z - 0.2, q), mix(62, 40, q), 0.04 * k); if (t > 9.05) jolt(cam, 0.02 * Math.exp(-(t - 9.05) * 3)); fx.blur = n * 0.3; show(o.scene);
    } else if (id === 'wormhole') {
      const o = parts.hole!, k = clamp(t / 4.4), n = clamp((t - 4.4) / 6.1); o.u.uTime.value = t; o.u.uNear.value = k ** 1.7; o.u.uIn.value = n > 0 ? Math.max(0.002, n) : 0; o.u.uAspect.value = cam.aspect; fx.shift = 0.25 + n * 0.4; fx.blur = n > 0 ? 0.35 + n * 0.3 : k ** 5 * 0.7; if (flashes) fx.flash = n > 0 ? 0.6 * Math.exp(-n * 16) + ease((n - 0.9) / 0.1) * 1.3 : 0; show(o.scene);
    } else {
      const o = parts.attack!, white = id === 'white', hero = id === 'hero', at = time - startOf('attack'); post.view(world.scene, city); o.fireHeight(renderer.domElement.height, city.fov); fx.shift = 0.03;
      const peak = flashes ? 1.15 : 0.3; world.film.white = white ? ease((t - 1.9) / 1.7) ** 2 * peak : id === 'attack' ? peak * Math.exp(-t * 1.5) : 0; world.film.arrive = white ? 0 : hero ? 1 : ease((t - 8.6) / 4.6); fx.flash = white && flashes ? ease((t - 3.4) / 0.6) * 0.8 : id === 'attack' && flashes ? 0.8 * Math.exp(-t * 4) : 0;
      o.hero.root.position.set(eye.x, 0, eye.z + 0.02); o.update(at, dt, hero ? t : -1); o.hero.root.visible = hero || at > 9.4; o.hero.update(time, hero ? (t - 4.4) / 0.36 : 0, 0.2 * (1 - ease((at - 14.5) / 1.6)));
      if (white) { const k = ease(t / 2.3); city.position.set(-5.6 + (1 - k) * 4, mix(150, 2.5, k), 14.5 + (1 - k) * 60); cityAim(mix(-2, 2, k), mix(-30, mix(6, 13, ease((t - 2) / 2)), k), mix(-10, -40, k), 62, (1 - k) * 0.3); fx.blur = 0.5 * (1 - k); }
      else if (!hero) { city.position.set(AX(t), AY(t), AZ(t)); cityAim(LX(t), LY(t), LZ(t), mix(mix(62, 74, ease(t / 1.6)), 54, ease((t - 10.4) / 3)), BANK(t)); fx.blur = 0.16 * ease((t - 3) / 1) * ease((10 - t) / 1.5); jolt(city, o.shake * 0.2 + 0.03 * Math.exp(-t)); }
      else {
        const a = ROUND(t), r = AWAY(t), k = ease((t - 6.4) / 3.2); city.position.set(eye.x + Math.sin(a) * r, HIGH(t), eye.z + Math.cos(a) * r); const near = ease(t / 2.4) * (1 - k);
        cityAim(mix(mix(eye.x - 0.2, eye.x, near), eye.x, k), mix(mix(2.2, 1.46, near), eye.y, k), mix(mix(eye.z - 6, eye.z - 0.05, near), eye.z - 30, k), mix(mix(54, 44, near), 80, k ** 2)); o.hero.root.visible = r > 0.42;
        jolt(city, o.shake * 0.06); fx.bars = 1 - ease((t - 8.4) / 1.5); if (t > 9.4) fx.flash = flashes ? 0.9 * Math.exp(-(t - 9.4) * 5) : 0;
      }
    }
    Object.assign(post.fx, fx);
  }
  /** Where the place changes, how long the old picture keeps melting into the new one. */
  const MELT: Partial<Record<ShotId, number>> = { milkyway: 1.5, fleet: 1.1, crew: 1.2, wormhole: 1, arrival: 0.7, white: 1.3 }; let lastShot: ShotId | null = null;
  const join = (id: ShotId, dt: number, flashes: boolean) => { if (lastShot && lastShot !== id && MELT[id]) { const now = time; time = startOf(id) - 0.0005; draw(0, flashes); post.melt = 0; post.keep(); time = now; } lastShot = id; draw(dt, flashes); const m = MELT[id], t = time - startOf(id); post.melt = m && t < m && t >= 0 ? 1 - t / m : 0; };
  return {
    ready, crewed: clay, get time() { return time; },
    seek(t) { time = t; lastShot = null; post.melt = 0; cueAt = CUES.findIndex(c => c.at >= t); if (cueAt < 0) cueAt = CUES.length; },
    update(dt, flashes, cue) {
      while (steps.length) next();
      el.hidden = false; const size = renderer.domElement; cam.aspect = size.width / size.height; time += dt; if (time >= TOTAL) return true;
      while (cueAt < CUES.length && CUES[cueAt].at <= time) { if (time - CUES[cueAt].at < 0.5) cue(CUES[cueAt].cue); cueAt++; }
      const l = LABELS.find(o => time >= o.at && time < o.at + o.seconds), key = l ? l.title : ''; if (key !== labelled) { labelled = key; if (l) { title.textContent = l.title; sub.textContent = l.sub; } }
      const a = l ? Math.min(1, (time - l.at) * 1.4, (l.at + l.seconds - time) * 2) : 0; title.style.opacity = sub.style.opacity = String(a); if (l) title.style.letterSpacing = `${0.32 + (time - l.at) * 0.025}em`;
      join(shotAt(time)!.id, dt, flashes); return false;
    },
    finish() {
      if (over) return; over = true; while (steps.length) next(); el.hidden = true; world.film.white = 0; world.film.arrive = 1; world.camera.up.set(0, 1, 0); parts.attack!.finish(); post.view(world.scene, world.camera); post.melt = 0; Object.assign(post.fx, { bars: 0, fade: 0, blur: 0, hurt: 0 });
      for (const s of [parts.solar!.scene, parts.deep!.scene, parts.fleet!.scene, parts.inside!.scene, parts.hole!.scene]) s.traverse(o => { const m = o as THREE.Mesh; if (!m.geometry) return; m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) { const u = (q as THREE.ShaderMaterial).uniforms; if (u) for (const x of Object.values(u)) if ((x.value as THREE.Texture)?.isTexture) (x.value as THREE.Texture).dispose(); if (q !== undefined) q.dispose(); } });
    },
  };
}
