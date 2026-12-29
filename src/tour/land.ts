import * as THREE from 'three';
import { airUniforms, bright, direction, skyColor, sunColor, sunThrough } from './air';
import type { Bodies } from './bodies';
import { createClouds } from './clouds';
import { createGloom } from './gloom';
import { createGround } from './ground';
import { SplitLens } from './lens';
import { createRocks } from './rocks';
import { cast, createShade, throwing } from './shade';
import { createSky } from './sky';
import { DEEP } from './deep';
import { createWeather } from './weather';
import type { World } from './worlds';

export interface Eye { x: number; y: number; z: number }
/** One world, ready to be flown into and walked on. The eye is always in the middle: everything else is moved round it, so numbers stay small and nothing trembles. */
export function createLand(r: THREE.WebGLRenderer, w: World, bodies: Bodies, small: boolean, start?: { x: number; z: number }) {
  const scene = new THREE.Scene(), cam = new SplitLens(60, 1.78, 0.1, 1600), air = airUniforms(w), sky = createSky(r, w, air, bodies, small), ground = w.ground ? createGround(w, air, small, start) : null, clouds = w.cloud ? createClouds(w, air, small) : null, shade = createShade(small ? 1024 : 2048), at = (x: number, z: number) => ground?.at(x, z) ?? -1e6, rocks = w.ground ? createRocks(w, air, at, small, ground!) : null, weather = createWeather(w, small), gloom = DEEP[w.id] && clouds ? createGloom(w, clouds.u.uPuff, clouds.u.uTurn, clouds.u.uTan, clouds.u.uShift, clouds.u.uFrame, air.uExpo, small) : null, /** Hangs beside the ship. It is there from the start, or switching it on would stop the picture. */ lamp = gloom ? new THREE.PointLight(0xffd9a8, 0, 60, 1.6) : null; if (lamp) scene.add(lamp, gloom!.early);
  scene.add(sky.group, weather.group); if (ground) scene.add(ground.group); if (clouds) scene.add(clouds.show); if (rocks) scene.add(rocks.group);
  const sun = throwing(new THREE.DirectionalLight(0xffffff, 1), small), fill = new THREE.HemisphereLight(0xffffff, 0x888888, 1), bounce = new THREE.Color(...w.skin.a), light = new THREE.Color(); scene.add(sun, sun.target, fill); sun.position.copy(air.uSun.value).multiplyScalar(100);
  const ahead = new THREE.Vector3(); let used = 1;
  const middle = new THREE.Vector3(), things: { o: THREE.Object3D; at: Eye }[] = []; let mirror: THREE.WebGLRenderTarget | null = null; const back = new SplitLens(), sea = w.skin.sea;
  if (sea?.kind === 'mirror') mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  return {
    /** How much of the daylight comes to where you are, straight and from all sides. */ dim: { sun: 1, fill: 1 }, world: w, scene, cam, air, sky, ground, clouds, rocks, weather, sun, fill, at, light, /** Where the lens is, in metres. */ seen: { x: 0, y: 0, z: 0 },
    /** Puts something in the world at a place of its own. */
    put(o: THREE.Object3D, p: Eye) { things.push({ o, at: p }); scene.add(o); return p; }, drop(o: THREE.Object3D) { const i = things.findIndex(t => t.o === o); if (i >= 0) things.splice(i, 1); o.removeFromParent(); },
    /** The Sun climbs. lift: how much of the long shadows is gone, 0 to 1. Only for a world of your own copy. */
    turnSun(up: number, lift: number) { w.light.up = up; air.uSun.value.copy(direction(up, w.light.round)); sun.position.copy(air.uSun.value).multiplyScalar(100); if (ground) ground.u.uLift.value = lift; },
    /** Moves everything round the eye and draws what the picture needs beforehand. */
    update(eye: Eye, time: number, dt: number, height: number, opt: { focus?: { x: number; z: number; still?: boolean }; shade?: Eye; half?: number; flashes?: boolean; weather?: number; now?: boolean; /** The middle of what throws shadows on itself, and how far to each side. */ cast?: { at: Eye; half: number }; /** Under the clouds of a giant. down: how far the eye is below them, as the picture has it. k: how much is only haze. day: how much daylight is left. */ deep?: { down: number; k: number; day: number; lamp: Eye } } = {}) {
      Object.assign(this.seen, { x: eye.x, y: eye.y, z: eye.z }); const D = opt.deep, under = D ? 1 - D.k * (1 - D.day * 0.55) : 1; if (D) eye = { x: eye.x, y: eye.y - D.down, z: eye.z };
      cam.position.set(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); for (const t of things) t.o.position.set(t.at.x - eye.x, t.at.y - eye.y - (D?.down ?? 0), t.at.z - eye.z);
      { const c = opt.cast; middle.set(0, 0, 0); if (c) middle.set(c.at.x - eye.x, c.at.y - eye.y - (D?.down ?? 0), c.at.z - eye.z); cast(r, sun, air.uSun.value, middle, c?.half ?? 9.5); } air.uAlt.value = Math.max(eye.y, w.ground ? 0.2 : -1e5); if (w.air && w.ground) { /* From above, the light that wanders about inside the air no longer wraps the eye: the world below gets its deep colours back. */ const t = Math.min(1, Math.max(0, (eye.y / w.air.h - 3) / 11)), k = 1 - 0.62 * t * t * (3 - 2 * t); air.uSoft.value.set(w.air.soft[0] * k, w.air.soft[1] * k, w.air.soft[2] * k); if (w.air.clear) { const c = 1 - w.air.clear * t * t * (3 - 2 * t); air.uMie.value.set(w.air.mie[0] * c, w.air.mie[1] * c, w.air.mie[2] * c); air.uEat.value.set(w.air.eat[0] * c, w.air.eat[1] * c, w.air.eat[2] * c); } }
      air.uSunCol.value.set(...sunColor(w, air.uAlt.value)).multiplyScalar(3.4);
      // The eye gets used to the light: looking into a bright sky makes everything else darker.
      ahead.set(0, 0, -1).applyQuaternion(cam.quaternion); { const b = w.air ? bright(skyColor(w, air.uAlt.value, { x: ahead.x, y: air.uAlt.value > w.air.h * 3 ? Math.min(ahead.y, -Math.acos(1 / (1 + air.uAlt.value / (w.radius * 1000))) - 0.04) : Math.max(ahead.y, 0.02), z: ahead.z }, 6)) : 0, off = ahead.angleTo(air.uSun.value), glare = w.light.size ? bright(sunThrough(w, air.uAlt.value, air.uSun.value.y)) * Math.exp(-off * 2.6) * (w.air ? 0.8 : 0.25) : 0, want = 1 / (1 + 1.1 * Math.max(0, b * w.light.expo - 0.42) + glare); used += (want - used) * (opt.now ? 1 : 1 - Math.exp(-dt * 2.2)); air.uExpo.value = w.light.expo * used; } ground?.update(eye, time, opt.focus); rocks?.update(eye); sky.update(cam, air.uAlt.value, time, eye.x, eye.z);
      const l = sky.lamps(air.uAlt.value); { /* White paint in a very bright place would only be a white hole: the eye holds it back. */ const b = Math.max(l.sun.r, l.sun.g, l.sun.b) * 0.8 + Math.max(l.fill.r, l.fill.g, l.fill.b), k = b > 1.2 ? (1.2 + (b - 1.2) * 0.15) / b : 1; l.sun.multiplyScalar(k); l.fill.multiplyScalar(k); } const low = eye.y - at(eye.x, eye.z), lit1 = ground && low < 400 ? ground.sunny(opt.shade?.x ?? eye.x, opt.shade?.z ?? eye.z) : 1; this.dim.sun = D ? (1 - D.k) * under : 1; this.dim.fill = D ? under * (1 + 0.5 * D.k) : 1; if (D) { l.sun.multiplyScalar(this.dim.sun); l.fill.multiplyScalar(this.dim.fill); lamp!.position.set(D.lamp.x - eye.x, D.lamp.y - eye.y - D.down, D.lamp.z - eye.z); } if (lamp) lamp.intensity = D ? 60 * D.k * (1 - D.day) : 0; sun.color.copy(l.sun); sun.intensity = Math.PI * lit1; fill.color.copy(l.fill); fill.groundColor.copy(l.sun).multiply(bounce).multiplyScalar(0.12 * Math.max(0, air.uSun.value.y) * 3 + 0.02).add(l.fill.clone().multiplyScalar(0.5)); fill.intensity = Math.PI; if (clouds) fill.intensity *= 1 + clouds.flash * 3;
      light.copy(l.sun).multiplyScalar(0.16 * lit1).add(l.fill); weather.update(eye, time, dt, height, light, opt.weather ?? 1);
      if (ground) { const s = opt.shade; ground.u.uShadeOn.value = s && low < 260 ? 1 : 0; if (s && low < 260) { middle.set(s.x - eye.x, s.y - eye.y, s.z - eye.z); shade.draw(r, scene, air.uSun.value, middle, opt.half ?? 26); ground.u.uShade.value = shade.texture; ground.u.uShadeAt.value.copy(shade.at); } }
      if (clouds) { if (gloom) gloom.set(D?.k ?? 0, D?.day ?? 1, eye, air.uSun.value, clouds.flash, opt.flashes ?? true); clouds.draw(r, cam, height, eye, time, dt, opt.flashes ?? true, gloom && D ? gloom.draw : undefined, !!D && !!gloom?.whole); }
      if (mirror && ground && sea) { const u = ground.u, W = Math.round(height * cam.aspect), over = eye.y - sea.level; u.uScreen.value.set(W, height); if (over < 4000) { mirror.setSize(W >> 1, Math.round(height) >> 1); const e = new THREE.Euler().setFromQuaternion(cam.quaternion, 'YXZ'); back.position.set(0, -2 * over, 0); back.fov = cam.fov; back.aspect = cam.aspect; back.near = cam.near; back.far = cam.far; back.rotation.set(-e.x, e.y, -e.z, 'YXZ'); back.updateProjectionMatrix(); back.updateMatrixWorld(); ground.group.visible = false; const old = r.getRenderTarget(), wv = weather.group.visible; weather.group.visible = false; sky.update(back, air.uAlt.value, time); r.setRenderTarget(mirror); r.clear(); r.render(scene, back); r.setRenderTarget(old); ground.group.visible = true; weather.group.visible = wv; sky.update(cam, air.uAlt.value, time); u.uMirror.value = mirror.texture; } }
    },
    dispose() { sky.dispose(); ground?.dispose(); clouds?.dispose(); gloom?.dispose(); rocks?.dispose(); weather.dispose(); shade.dispose(); mirror?.dispose(); },
  };
}
export type Land = ReturnType<typeof createLand>;
