import * as THREE from 'three';
import type { createSounds } from './audio/sounds';
import type { AscentFrom } from './cinema/ascent';
import { createPickup, PICKUP, type Shot } from './cinema/pickup';
import type { createInput } from './input';
import { createFlightView, solidCity } from './render/flightView';
import type { Post } from './render/post';
import type { World } from './render/scene';
import { createFlight, HELI, hitBoxes, restartFlight, stepFlight, type Flight, type FlightEvent, type FlightInput } from './sim/flight';
import type { createHud } from './ui/hud';
import { shareOf } from './sim/player';
import type { Settings } from './ui/settings';

interface Parts { renderer: THREE.WebGLRenderer; world: World; env: THREE.Texture; post: Post; sounds: ReturnType<typeof createSounds>; hud: ReturnType<typeof createHud>; input: ReturnType<typeof createInput>; settings: Settings }
export type Pilot = (f: Flight, dt: number) => FlightInput;
const REST: FlightInput = { moveX: 0, moveZ: 0, lift: 0, yaw: 0, pitch: 0, guns: false, rockets: false };

/** The helicopter chapter, from the last creature on the roof to the open sky. */
export function createFlightMode({ renderer, world, env, post, sounds, hud, input, settings }: Parts) {
  const { camera } = world, view = createFlightView(renderer, world, env, post), boxes = solidCity(world.buildings), f = createFlight(boxes, { x: 13.5, y: -4, z: -60 });
  let stage: 'off' | 'pickup' | 'flying' = 'off', t = 0, shot = createPickup({ x: 0, z: 10, yaw: 0, pitch: 0 }), time = 0, shake = 0, slow = 0, hurt = 0, flash = 0, end = 0, tilt = 0, fov = 80, lean = 0, pilot: Pilot | null = null; const v = new THREE.Vector3();
  const solid = (p: { x: number; y: number; z: number }) => boxes.some(b => p.y < b.h && p.y > (b.low ?? -400) && Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.z - b.z) < b.d / 2);
  const poseHeli = (pos: { x: number; y: number; z: number }, yaw: number, pitch: number, roll: number) => { view.heli.root.position.set(pos.x, pos.y, pos.z); view.heli.root.rotation.set(pitch, yaw, roll, 'YXZ'); };
  const jitter = (s: number, k: number) => Math.sin(time * 57 * k + k * 9) * s;
  const take = () => {
    // The player has the stick: carry on exactly as the dive left off.
    const a = shot(PICKUP.seconds - 1 / 60).heli.pos, b = shot(PICKUP.seconds); f.heli.pos = { ...b.heli.pos }; f.heli.vel = { x: (b.heli.pos.x - a.x) * 60, y: (b.heli.pos.y - a.y) * 60, z: (b.heli.pos.z - a.z) * 60 }; stage = 'flying'; input.aim(0, 0); input.clear(); input.enabled = !pilot; hud.airWave(f.wave); view.heli.outside(false); view.heli.light(0); view.heli.lit(world.neon.visible = false);
  };
  const finish = () => { t = PICKUP.seconds; view.arrive(t); world.film.arrive = 0; take(); };
  const film = (s: Shot) => {
    poseHeli(s.heli.pos, s.heli.yaw, s.heli.nose, s.heli.roll); view.heli.outside(!s.inside); view.heli.light(s.light); view.heli.glow(s.inside ? 0 : 1 - Math.max(0, Math.min(1, (t - PICKUP.leap + 0.6) / 0.6))); const c = s.cam, wash = Math.max(0, 1 - Math.hypot(c.pos.x - s.heli.pos.x, c.pos.y - s.heli.pos.y, c.pos.z - s.heli.pos.z) / 30), k = settings.shake ? 0.0016 + wash * wash * 0.006 + (t > 7 ? 0.004 : 0) : 0;
    camera.position.set(c.pos.x, c.pos.y, c.pos.z); camera.rotation.set(c.pitch + jitter(k, 1), c.yaw + jitter(k, 1.31), c.roll + jitter(k, 0.83), 'YXZ'); if (Math.abs(camera.fov - c.fov) > 0.01) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
    // The lamp follows the hero until the door is near.
    view.heli.lamp.lookAt(v.set(c.pos.x, c.pos.y, c.pos.z).sub(s.heli.pos).negate().add(s.heli.pos)); camera.updateMatrixWorld(true); flash = settings.flashes ? s.light * 0.1 * Math.exp(-(((t - 3.7) / 0.35) ** 2)) : 0; view.arrive(t);
    sounds.air.rotor(Math.min(1, t / 2.5) * (s.inside ? 0.85 : 0.35 + 0.65 * wash), t > 7 ? 0.8 : 0.2, s.inside);
  };

  return {
    get active() { return stage !== 'off'; }, get stage() { return stage; }, get flight() { return f; }, get time() { return t; }, view,
    /** From the hero's place on the roof. */
    begin(from: { x: number; z: number; yaw: number; pitch: number }) { shot = createPickup(from); stage = 'pickup'; t = 0; f.wave = 0; f.stats = { downed: 0, time: 0 }; restartFlight(f); view.reset(); view.show(true); hud.reset(); world.air = world.neon.visible = true; view.heli.lit(true); shake = slow = hurt = flash = end = tilt = lean = 0; sounds.air.start(); },
    skip() { if (stage === 'pickup') finish(); },
    /** Again from the start of this wave. */
    retry() { restartFlight(f); view.reset(); view.show(true); hud.reset(); world.air = true; world.film.arrive = 0; shake = slow = hurt = flash = end = tilt = 0; shot = createPickup({ x: 0, z: 10, yaw: 0, pitch: 0 }); sounds.air.start(); finish(); },
    leave() { stage = 'off'; view.show(false); world.air = false; world.neon.visible = true; world.film.arrive = 1; view.heli.outside(true); sounds.air.stop(); hud.marks([]); },
    /** Lets go of the machine where it is, so the next chapter can take over without a cut. */
    give(): AscentFrom { const h = f.heli, speed = Math.hypot(h.vel.x, h.vel.z); stage = 'off'; sounds.slowMotion(false); hud.marks([]); return { pos: { ...h.pos }, vel: { ...h.vel }, yaw: input.yaw, pitch: input.pitch, roll: lean, room: speed > 0.5 ? hitBoxes(boxes, h.pos, { x: h.vel.x / speed, y: 0, z: h.vel.z / speed }) : 999, over: hitBoxes(boxes, h.pos, { x: 0, y: 1, z: 0 }) < 999 }; },
    pilot(p: Pilot | null) { pilot = p; if (stage === 'flying') input.enabled = !p; },
    /** Runs one frame. Says when the flight is over. */
    frame(dt: number, height: number): 'dead' | 'won' | null {
      time += dt; let over: 'dead' | 'won' | null = null, worldDt = dt, events: FlightEvent[] = [];
      if (stage === 'pickup') {
        t += dt; world.film.arrive = Math.max(0, 1 - Math.max(0, t - 0.2) / 2.6) ** 2; if (t >= PICKUP.seconds) { film(shot(PICKUP.seconds)); take(); } else film(shot(t));
        view.update(f, dt, camera, height, solid); world.update(dt, dt, 0); if (world.lightning()) sounds.thunder(); const bars = 1 - Math.max(0, (t - 9) / 0.8); hud.air(f, events, dt, { yaw: 0, cinema: stage === 'pickup' });
        Object.assign(post.fx, { shift: 0.05, blur: t > 7.6 ? 0.25 * Math.min(1, (t - 7.6) / 0.8) : 0, bars: Math.max(0, bars), hurt: 0, flash, drain: 0 }); post.render(dt); return null;
      }
      slow = Math.max(0, slow - dt / 1.7); worldDt = dt * (1 - 0.78 * Math.min(1, slow * 2.4)); sounds.slowMotion(slow > 0.2);
      let i: FlightInput = REST; if (pilot) { i = pilot(f, dt); input.aim(i.yaw, i.pitch); } else { const r = input.read(), p = Math.max(-1.15, Math.min(1.15, input.pitch)); if (p !== input.pitch) input.aim(input.yaw, p); i = { moveX: r.moveX, moveZ: r.moveZ, lift: (r.jump ? 1 : 0) - (r.sprint ? 1 : 0), yaw: input.yaw, pitch: p, guns: r.fire, rockets: input.scope }; }
      if (end <= 0 || f.phase === 'won') { f.hurts = shareOf(settings.god); events = stepFlight(f, i, worldDt, Math.random); }
      for (const e of events) {
        if (e.type === 'shot') shake = Math.max(shake, 0.3); else if (e.type === 'salvo') shake = Math.min(1, shake + 0.45); else if (e.type === 'heliHit') { const k = settings.god ? 0.5 : 1; hurt = Math.max(hurt, k); shake = Math.min(1, shake + 0.55 * k); } else if (e.type === 'scrape') shake = 1;
        else if (e.type === 'down') { const far = v.set(e.pos.x, e.pos.y, e.pos.z).distanceTo(camera.position); shake = Math.min(1, shake + (e.kind === 'carrier' ? 1 : 0.5) / (1 + (far / 40) ** 2)); if (e.kind === 'carrier') { slow = 1; flash = settings.flashes ? 0.22 : 0; } else if (far < 26) slow = Math.max(slow, 0.4); }
        else if (e.type === 'boom') shake = Math.min(1, shake + 0.4 / (1 + (v.set(e.pos.x, e.pos.y, e.pos.z).distanceTo(camera.position) / 30) ** 2)); else if (e.type === 'crashed') { end = 2.4; flash = settings.flashes ? 0.5 : 0; slow = 0; } else if (e.type === 'won') end = 2.4;
      }
      const h = f.heli; if (f.phase === 'dead') { tilt = Math.min(1, tilt + dt * 0.55); h.vel.y -= 20 * dt; h.vel.x *= Math.exp(-dt); h.vel.z *= Math.exp(-dt); const next = { x: h.pos.x + h.vel.x * dt, y: h.pos.y + h.vel.y * dt, z: h.pos.z + h.vel.z * dt }; if (!solid(next)) h.pos = next; if (Math.random() < dt * 5) view.explode({ x: h.pos.x + Math.random() * 6 - 3, y: h.pos.y - 1, z: h.pos.z + Math.random() * 6 - 3 }, 0.8); }
      if (end > 0) { end -= dt; if (end <= 0) over = f.phase === 'dead' ? 'dead' : 'won'; }
      shake *= Math.exp(-dt * 6); hurt *= Math.exp(-dt * 2.6); flash *= Math.exp(-dt * 8);
      const s = settings.shake ? shake * shake * 0.035 + view.near * 0.004 + 0.0011 : 0, speed = Math.hypot(h.vel.x, h.vel.y, h.vel.z), won = f.phase === 'won' ? 1 - Math.min(1, end / 2.2) : 0, spin = tilt * tilt * 3.4; lean += (h.roll - lean) * Math.min(1, dt * 7);
      camera.position.set(h.pos.x, h.pos.y, h.pos.z); camera.rotation.set(input.pitch + jitter(s, 1) - tilt * 0.35, input.yaw + jitter(s, 1.31) + spin, lean * 0.62 + jitter(s, 0.83) + tilt * 0.7, 'YXZ');
      const want = 78 + Math.min(1, speed / HELI.speed) * 9; fov += (want - fov) * Math.min(1, dt * 3); if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
      poseHeli(h.pos, input.yaw + spin, input.pitch * 0.86 + h.nose * 0.45 - tilt * 0.3, lean * 1.15 + tilt * 0.8); view.heli.root.position.y -= shake * shake * 0.02; camera.updateMatrixWorld(true); view.heli.root.updateMatrixWorld(true);
      view.events(events, settings.flashes); view.update(f, worldDt, camera, height, solid); world.muzzle.power = 0; world.update(dt, worldDt, 0); if (world.lightning()) sounds.thunder();
      sounds.air.play(events, { pos: h.pos, yaw: input.yaw }, { hp: h.hp, heat: f.phase === 'flying' ? Math.min(1, 0.25 + f.foes.length / 16) : 0.1 }); sounds.air.pass(view.near); sounds.air.rotor(0.85, Math.min(1, speed / 40 + Math.abs(i.lift) * 0.3), true);
      const marks: { x: number; y: number; r: number; big: boolean; out: number }[] = []; for (const c of f.foes) { v.set(c.pos.x, c.pos.y, c.pos.z); const far = v.distanceTo(camera.position), rad = c.kind === 'carrier' ? 13 : 3; v.project(camera); if (v.z < 1 && Math.abs(v.x) < 0.97 && Math.abs(v.y) < 0.95) marks.push({ x: v.x * 0.5 + 0.5, y: 0.5 - v.y * 0.5, r: Math.max(0.012, rad / far / (2 * Math.tan(camera.fov * Math.PI / 360))), big: c.kind === 'carrier', out: Math.min(1, far / 60) }); } hud.marks(f.phase === 'dead' ? [] : marks); hud.air(f, events, dt, { yaw: input.yaw, cinema: false });
      Object.assign(post.fx, { shift: hurt * 0.7 + shake * 0.25 + slow * 0.3, blur: Math.max(0, speed - 29) * 0.014, bars: Math.max(slow > 0 ? Math.min(1, slow * 3) * 0.6 : 0, won), hurt: Math.max(hurt * 0.8, h.hp < 35 ? 0.35 + 0.15 * Math.sin(time * 6) : 0), flash, drain: tilt * 0.6 }); post.render(dt); return over;
    },
    /** Is there a clear line? For the test pilot. */
    clear: (o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }) => hitBoxes(boxes, o, d),
  };
}
export type FlightMode = ReturnType<typeof createFlightMode>;
