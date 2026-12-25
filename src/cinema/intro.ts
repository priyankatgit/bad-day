import * as THREE from 'three';
import type { Post } from '../render/post';
import type { World } from '../render/scene';
import { createFleet, createInterior } from './aliens';
import { createAttack } from './attack';
import { createDeepSpace, createSolar, createWormhole, SUN } from './space';
import { CUES, LABELS, shotAt, startOf, TOTAL, type Cue } from './timeline';

const clamp = (x: number) => Math.max(0, Math.min(1, x)), ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Smooth value through [time, value] keys: straight lines, averaged over a moment so nothing jerks. */
const track = (keys: [number, number][], soft = 0.5) => { const at = (t: number) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) return mix(keys[i - 1][1], keys[i][1], (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])); return keys[keys.length - 1][1]; }; return (t: number) => { let s = 0, w = 0; for (let i = -6; i <= 6; i++) { const g = Math.exp(-i * i / 10); s += at(t + i / 6 * soft) * g; w += g; } return s / w; }; };

const OUT = track([[0, Math.log(1.72)], [1.4, Math.log(6.4)], [4.4, Math.log(23)], [6.4, Math.log(62)], [8, Math.log(130)], [9.1, Math.log(205)], [11, Math.log(640)]], 0.55);
const FAR = track([[0, 27], [2.9, 57], [6, 96], [9, 136], [13, 193]], 0.9), SIDE = track([[0, 0], [2, 2.2], [4.6, -2.4], [7.6, 1.8], [11, 0.4], [13, 0]], 0.8);

export interface Intro { readonly time: number; ready: Promise<void>; update(dt: number, flashes: boolean, cue: (c: Cue) => void): boolean; seek(t: number): void; finish(): void }
/** The director: decides, for any second of the film, which world is on screen and where the camera is. */
export function createIntro(renderer: THREE.WebGLRenderer, world: World, env: THREE.Texture, post: Post, eye: THREE.Vector3): Intro {
  const cam = new THREE.PerspectiveCamera(50, 1, 0.01, 1200), look = new THREE.Vector3(), w = new THREE.Vector3();
  const parts: { solar?: ReturnType<typeof createSolar>; deep?: ReturnType<typeof createDeepSpace>; fleet?: ReturnType<typeof createFleet>; inside?: ReturnType<typeof createInterior>; hole?: ReturnType<typeof createWormhole>; attack?: ReturnType<typeof createAttack> } = {};
  // One heavy piece per turn, so the menu keeps moving while the film loads.
  const steps = [() => { parts.solar = createSolar(renderer); renderer.compile(parts.solar.scene, cam); }, () => { parts.deep = createDeepSpace(renderer); renderer.compile(parts.deep.scene, cam); }, () => { parts.hole = createWormhole(); renderer.compile(parts.hole.scene, cam); }, () => { parts.fleet = createFleet(env); renderer.compile(parts.fleet.scene, cam); },
    () => { const mask = ((parts.solar!.earth.userData.ball as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uMask.value as THREE.Texture; parts.inside = createInterior(env, mask); renderer.compile(parts.inside.scene, cam); }, () => { parts.attack = createAttack(world, env); parts.attack.root.visible = true; renderer.compile(world.scene, world.camera); parts.attack.root.visible = false; }];
  const next = () => { steps.shift()?.(); };
  const ready = (async () => { while (steps.length) { await new Promise(r => setTimeout(r, 60)); next(); } })();
  let time = 0, cueAt = 0, labelled = '', over = false;
  const el = document.getElementById('film')!, title = el.querySelector('h2')!, sub = el.querySelector('p')!;
  const aim = (x: number, y: number, z: number, fov: number, roll = 0) => { cam.lookAt(look.set(x, y, z)); cam.rotateZ(roll); cam.fov = fov; };
  const city = world.camera, cityAim = (x: number, y: number, z: number, fov: number, roll = 0) => { city.up.set(0, 1, 0); city.lookAt(look.set(x, y, z)); city.rotateZ(roll); if (city.fov !== fov) { city.fov = fov; city.updateProjectionMatrix(); } };
  const jolt = (c: THREE.Camera, k: number) => { if (k < 0.001) return; c.position.x += Math.sin(time * 71) * k; c.position.y += Math.sin(time * 83 + 2) * k; c.rotateZ(Math.sin(time * 59 + 4) * k * 0.12); };

  function draw(dt: number, flashes: boolean): void {
    const s = shotAt(time)!, { id, p, t } = s, fx = { shift: 0.12, blur: 0, hurt: 0, bars: 1, flash: 0, drain: 0, fade: 0 };
    const cutIn = (d: number) => { fx.fade = Math.max(fx.fade, 1 - ease(t / d)); }, cutOut = (d: number) => { fx.fade = Math.max(fx.fade, ease(1 - (s.seconds - t) / d)); };
    const show = (scene: THREE.Scene) => { cam.updateProjectionMatrix(); cam.updateMatrixWorld(); post.view(scene, cam); };
    if (id === 'earth' || id === 'planets' || id === 'arrival') {
      const o = parts.solar!; o.update(time);
      if (id === 'earth') {
        const phi = mix(0.5, 0.86, ease(p)), a = Math.atan2(-SUN.z, -SUN.x) + phi, r = mix(1.42, 1.72, ease(p)); cam.position.set(Math.cos(a) * r, 0.3 + 0.1 * p, Math.sin(a) * r); aim(-0.55 + 0.35 * p, 0.42 - 0.3 * p, -0.2, 52, 0.22 * (1 - p)); cutIn(2.6);
      } else if (id === 'planets') {
        const z = Math.exp(OUT(t)), k = ease(t / 2), a = Math.atan2(-SUN.z, -SUN.x) + 0.86; cam.position.set(mix(Math.cos(a) * 1.72, 0.1, k), mix(0.4, 0.35, k) + z * 0.004, k < 1 ? mix(Math.sin(a) * z, z, k) : z); aim(mix(-0.2, 0, k), mix(0.12, 0, k), mix(-0.2, 0, k), mix(52, 62, ease(p)), Math.sin(p * 5) * 0.12); fx.blur = 0.25 + 0.45 * ease(t / 5); fx.shift = 0.3; cutOut(0.7);
      } else {
        const fly = clamp(t / 4.5), z = Math.exp(mix(Math.log(215), Math.log(1.5), 1 - (1 - fly) ** 1.35)); cam.position.set(0.18 * Math.min(1, z), 0.2 + z * 0.004, t < 4.5 ? z : mix(1.5, 1.012, ease((t - 4.5) / 3))); const b = clamp((t - 4.5) / 3);
        aim(mix(0, 0.45, ease(b)), mix(0, 0.52, ease(b)), 0, 64 + b * 22, Math.sin(t * 1.4) * 0.18); fx.blur = 0.75 - b * 0.2; fx.shift = 0.5; jolt(cam, b * b * 0.007); fx.flash = b ** 2 * (flashes ? 0.3 : 0.12) * (0.85 + 0.15 * Math.sin(time * 47)); fx.hurt = b; cutIn(0.25); if (b > 0.94) fx.fade = (b - 0.94) / 0.06;
      }
      show(o.scene);
    } else if (id === 'milkyway' || id === 'galaxies') {
      const o = parts.deep!; o.update(dt);
      if (id === 'milkyway') { const k = ease(t / 5.5), d = mix(1.5, 27, k); cam.position.set(mix(4.6, 0, k), mix(0.25, 3.4, k), mix(2.4, 27, k)); aim(0, mix(-0.3, 0, k), 0, mix(70, 50, k), 0.25 * (1 - k) + p * 0.05); fx.blur = 0.5 * (1 - k) * clamp(d / 6); cutIn(0.9); cutOut(0.5); }
      else {
        const z = FAR(t), stops: [THREE.Object3D, number][] = [[o.andromeda, 0], [o.whirlpool, 3], [o.sombrero, 6.1], [o.cartwheel, 9]]; look.set(0, 0, 0); w.set(0, 0, 0); let sum = 0;
        stops.forEach(([g, at], i) => { const end = i < 3 ? stops[i + 1][1] : 99, k = clamp((t - at + 0.5) / 0.9) * clamp((end - t + 0.4) / 0.9); w.addScaledVector(g.position, k); sum += k; }); w.divideScalar(sum || 1);
        cam.position.set(SIDE(t), 0.6 + Math.sin(t * 0.5) * 0.6, z); if (w.z < z + 6) w.z = z + 6; aim(w.x, w.y, w.z, mix(46, 62, ease((t - 9.6) / 3)), Math.sin(t * 0.55) * 0.2); fx.blur = 0.22 + 0.7 * ease((t - 11.3) / 1.7); fx.shift = 0.25; cutIn(0.5); cutOut(0.35);
      }
      show(o.scene);
    } else if (id === 'fleet') {
      const o = parts.fleet!, jump = clamp((t - 9.6) / 1.35); o.update(t, jump);
      if (t < 6.6) { cam.position.set(2.6, -7.2 + t * 0.18, -44); aim(0, -1, mix(-14, -34, ease(t / 6.6)), 66, 0.1 - t * 0.02); jolt(cam, 0.02); } else { const q = t - 6.6; cam.position.set(mix(-31, -26, q / 4.4), 13, mix(6, 1, q / 4.4)); aim(6, -2, -44, 58, -0.08); fx.blur = jump * 0.6; if (jump > 0.9 && flashes) fx.flash = (jump - 0.9) * 6; }
      cutIn(1.1); cutOut(0.15); show(o.scene);
    } else if (id === 'crew') {
      const o = parts.inside!; o.update(t + 3, dt, ease((t - 2.6) / 4), ease((t - 9.05) / 0.35));
      if (t < 5.6) { const k = t / 5.6; cam.position.set(Math.sin(t * 0.5) * 0.5, 1.55, mix(4.5, -13.5, ease(k * 0.5 + k * k * 0.5))); aim(Math.sin(t * 0.4) * 1.2, 2.3, cam.position.z - 14, 62); }
      else if (t < 9.05) { const k = (t - 5.6) / 3.45; cam.position.set(mix(2.4, 1.1, k), mix(1.3, 2.3, k), mix(-17.5, -21.2, ease(k))); aim(-0.1, 2.9, -28, 52, 0.05); }
      else { const k = clamp((t - 9.05) / 3.4); cam.position.set(mix(0.75, 0.3, ease(k)), mix(3.15, 3.7, ease(k)), mix(-27.7, -28.8, ease(k))); aim(o.eye.x, o.eye.y - 0.12, o.eye.z, 40, 0.06); jolt(cam, 0.02 * Math.exp(-(t - 9.05) * 3)); }
      cutIn(0.5); cutOut(0.3); show(o.scene);
    } else if (id === 'wormhole') {
      const o = parts.hole!, k = clamp(t / 4.4), n = clamp((t - 4.4) / 6.1); o.u.uTime.value = t; o.u.uNear.value = k ** 1.7; o.u.uIn.value = n > 0 ? Math.max(0.002, n) : 0; o.u.uAspect.value = cam.aspect; fx.shift = 0.25 + n * 0.5; fx.blur = n > 0 ? 0.35 + n * 0.3 : k ** 5 * 0.7; if (flashes) { fx.flash = n > 0 ? 0.6 * Math.exp(-n * 16) + ease((n - 0.93) / 0.07) * 1.3 : 0; } else fx.fade = ease((n - 0.93) / 0.07); cutIn(0.6); show(o.scene);
    } else {
      const o = parts.attack!, white = id === 'white', hero = id === 'hero', at = time - startOf('attack'); post.view(world.scene, city); fx.shift = 0.03; o.fireHeight(renderer.domElement.height, city.fov);
      const peak = flashes ? 1.15 : 0.3; world.film.white = white ? ease((t - 1.5) / 2) ** 2 * peak : id === 'attack' ? peak * Math.exp(-t * 1.5) : 0; world.film.arrive = white ? 0 : hero ? 1 : ease((t - 8.6) / 4.6); fx.flash = white && flashes ? ease((t - 3.4) / 0.6) * 0.8 : id === 'attack' && flashes ? 0.8 * Math.exp(-t * 4) : 0;
      o.update(at, dt, hero ? t : -1); const sh = o.shake * 0.22;
      if (white) { city.position.set(mix(-7, -5.6, p), 2.5, mix(17, 14.5, p)); cityAim(2, mix(6, 13, ease(p)), -40, 62); cutIn(0.8); }
      else if (id === 'attack') {
        if (t < 3.4) { city.position.set(-5.6, 2.5, 14.5 - t * 0.5); cityAim(3, mix(38, 26, ease(t / 3.4)), -70, 74, 0.04); jolt(city, sh + 0.03 * Math.exp(-t)); }
        else if (t < 7) { const k = (t - 3.4) / 3.6; city.position.set(Math.sin(k * 5) * 9, mix(17, 33, ease(k)), mix(-24, -92, k)); cityAim(mix(-46, 60, ease(k)), mix(14, 34, k), city.position.z - 62, 78, Math.cos(k * 5) * -0.3); fx.blur = 0.22; jolt(city, sh); }
        else if (t < 9.8) { const k = (t - 7) / 2.8; city.position.set(mix(32, 12, k), mix(52, 44, k), 38); cityAim(-4, 8, -120, 58, 0.06); jolt(city, sh * 1.6); }
        else { const k = (t - 9.8) / 3.7; city.position.set(mix(2.4, 0.6, k), mix(1.1, 1.9, k), mix(15, 9.5, ease(k))); cityAim(0, mix(7, 16, ease(k)), -130, mix(66, 54, ease(k))); jolt(city, sh); }
      } else {
        o.hero.root.position.set(eye.x, 0, eye.z + 0.02); o.hero.update(time, (t - 4.4) / 0.36, t < 3 ? 0.2 * (1 - ease((t - 1.4) / 1.4)) : 0);
        if (t < 3) { const k = ease(t / 3); city.position.set(eye.x + mix(2.6, 1.3, k), mix(0.45, 0.8, k), eye.z + mix(6.2, 4, k)); cityAim(eye.x - 0.2, mix(2.2, 1.9, k), eye.z - 6, 52); }
        else if (t < 5.3) { const k = (t - 3) / 2.3; city.position.set(eye.x + mix(-1.5, -1.05, ease(k)), mix(0.98, 1.3, ease(k)), eye.z - mix(1.35, 1.0, ease(k))); cityAim(eye.x, mix(1.3, 1.5, ease(k)), eye.z - 0.12, 40, 0.05); }
        else { const k = ease((t - 5.3) / 4.5); city.position.set(eye.x + mix(0.95, 0, Math.min(1, k * 1.15)), mix(1.95, eye.y, k), eye.z + mix(3.6, 0, k)); look.set(mix(eye.x - 0.4, eye.x, k), mix(1.75, eye.y, k), eye.z - 30); cityAim(look.x, look.y, look.z, mix(48, 80, k ** 2)); o.hero.root.visible = city.position.z - eye.z > 0.42; }
        jolt(city, sh * 0.3); fx.bars = 1 - ease((t - 8.4) / 1.5); if (t > 9.4) fx.flash = flashes ? 0.9 * Math.exp(-(t - 9.4) * 5) : 0;
      }
    }
    Object.assign(post.fx, fx);
  }
  return {
    ready, get time() { return time; },
    seek(t) { time = t; cueAt = CUES.findIndex(c => c.at >= t); if (cueAt < 0) cueAt = CUES.length; },
    update(dt, flashes, cue) {
      while (steps.length) next();
      el.hidden = false; const size = renderer.domElement; cam.aspect = size.width / size.height; time += dt; if (time >= TOTAL) return true;
      while (cueAt < CUES.length && CUES[cueAt].at <= time) { if (time - CUES[cueAt].at < 0.5) cue(CUES[cueAt].cue); cueAt++; }
      const l = LABELS.find(o => time >= o.at && time < o.at + o.seconds), key = l ? l.title : ''; if (key !== labelled) { labelled = key; if (l) { title.textContent = l.title; sub.textContent = l.sub; } }
      const a = l ? Math.min(1, (time - l.at) * 1.4, (l.at + l.seconds - time) * 2) : 0; title.style.opacity = sub.style.opacity = String(a); if (l) title.style.letterSpacing = `${0.32 + (time - l.at) * 0.025}em`;
      draw(dt, flashes); return false;
    },
    finish() {
      if (over) return; over = true; while (steps.length) next(); el.hidden = true; world.film.white = 0; world.film.arrive = 1; world.camera.up.set(0, 1, 0); parts.attack!.finish(); post.view(world.scene, world.camera); Object.assign(post.fx, { bars: 0, fade: 0, blur: 0, hurt: 0 });
      for (const s of [parts.solar!.scene, parts.deep!.scene, parts.fleet!.scene, parts.inside!.scene, parts.hole!.scene]) s.traverse(o => { const m = o as THREE.Mesh; if (!m.geometry) return; m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) { const u = (q as THREE.ShaderMaterial).uniforms; if (u) for (const x of Object.values(u)) if ((x.value as THREE.Texture)?.isTexture) (x.value as THREE.Texture).dispose(); if (q !== undefined) q.dispose(); } });
    },
  };
}
