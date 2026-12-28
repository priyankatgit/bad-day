import * as THREE from 'three';
import type { createSounds } from './audio/sounds';
import { ASCENT, createAscent, type AscentFrom, type AscentShot } from './cinema/ascent';
import { PICKUP } from './cinema/pickup';
import type { FlightMode } from './flightMode';
import type { createInput } from './input';
import type { Post } from './render/post';
import type { World } from './render/scene';
import { createSpaceView } from './render/spaceView';
import { createWarmer } from './render/warm';
import type { FlightInput } from './sim/flight';
import { CRAFT, createSpace, ENDING, restartSpace, SPACE_FOES, stepSpace, type Space, type SpaceEvent } from './sim/space';
import type { createHud } from './ui/hud';
import { shareOf } from './sim/player';
import type { Settings } from './ui/settings';

interface Parts { renderer: THREE.WebGLRenderer; world: World; env: THREE.Texture; post: Post; sky: FlightMode; sounds: ReturnType<typeof createSounds>; hud: ReturnType<typeof createHud>; input: ReturnType<typeof createInput>; settings: Settings }
export type SpacePilot = (s: Space, dt: number) => FlightInput;
const REST: FlightInput = { moveX: 0, moveZ: 0, lift: 0, yaw: 0, pitch: 0, guns: false, rockets: false };
const clamp = (x: number) => Math.max(0, Math.min(1, x)), ease = (x: number) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };

/** The last chapter: out of the helicopter, up out of the air, to the door, and home. */
export function createSpaceMode({ renderer, world, env, post, sky, sounds, hud, input, settings }: Parts) {
  const view = createSpaceView(renderer, env, post), { cam, craft } = view, city = world.camera, s = createSpace(); let stage: 'off' | 'ascent' | 'flying' = 'off', t = 0, time = 0, shot = createAscent({ pos: { x: 0, y: 70, z: -40 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, roll: 0, room: 999, over: false }), out = false, shake = 0, slow = 0, hurt = 0, flash = 0, end = 0, over = 0, tilt = 0, fov = 80, lean = 0, turned = 0, east = 0, pilot: SpacePilot | null = null; const v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  const jitter = (n: number, k: number) => Math.sin(time * 57 * k + k * 9) * n;
  /** Which of the two places is on screen: the city, or space. The ship goes along. */
  const place = (space: boolean) => { out = space; (space ? view.scene : world.scene).add(craft.root); craft.root.visible = true; if (space) post.view(view.scene, cam); else post.view(world.scene, city); };
  const lens = (c: THREE.PerspectiveCamera, f: number) => { if (c === cam && cam.aspect !== city.aspect) { cam.aspect = city.aspect; cam.updateProjectionMatrix(); } if (Math.abs(c.fov - f) > 0.01) { c.fov = f; c.updateProjectionMatrix(); } };
  // The film's own caption closes the story the way it opened it.
  const card = document.getElementById('film')!, lines = ['h2', 'p', 'em'].map(n => card.querySelector<HTMLElement>(n)!);
  const say = (at: number) => { if (at < 0) return; if (card.hidden) { card.hidden = false; card.classList.add('last'); card.querySelector('small')!.hidden = true; ['EARTH', 'Tuesday.', 'That thin blue line is still there.'].forEach((x, i) => { lines[i].textContent = x; }); } lines.forEach((l, i) => { l.style.opacity = String(clamp((at - i * 1.5) / 1.3)); }); };
  const hush = () => { if (stage === 'off' || !card.hidden) { card.hidden = true; card.classList.remove('last'); card.querySelector('small')!.hidden = false; lines.forEach(l => { l.style.opacity = '0'; }); } };
  const clear = () => { hush(); shake = slow = hurt = flash = end = over = tilt = lean = turned = 0; };
  const take = () => { sounds.space.start(false); place(true); stage = 'flying'; view.clouds(false); view.air.uAir.value = 0; craft.u.uWake.value = 1; input.aim(0, 0); input.clear(); input.enabled = !pilot; hud.spacePart(s.part); fov = 80; };
  /** The climb, one moment of it. */
  const film = (a: AscentShot, dt: number) => {
    if (a.space !== out) place(a.space); const c = a.space ? cam : city, k = settings.shake ? (a.space ? 0.0035 * a.push * a.air : 0.0014 + 0.006 * a.push + (a.inside ? 0 : 0.0012)) : 0;
    c.position.set(a.cam.pos.x, a.cam.pos.y, a.cam.pos.z); c.quaternion.copy(a.cam.turn).multiply(q.setFromEuler(e.set(jitter(k, 1), jitter(k, 1.31), jitter(k, 0.83)))); lens(c, a.cam.fov); c.updateMatrixWorld(true);
    craft.root.position.set(a.craft.pos.x, a.craft.pos.y, a.craft.pos.z); craft.root.rotation.set(a.craft.pitch, a.craft.yaw, a.craft.roll, 'YXZ'); craft.root.updateMatrixWorld(true); craft.u.uWake.value = a.wake; craft.u.uPush.value = a.push; craft.u.uHp.value = 1; craft.u.uSalvo.value = a.wake; view.air.uAir.value = a.air;
    // Cloud lies round the ship, never inside it.
    const cloud = a.space ? view.entry : fog.u; cloud.uCloud.value = a.cloud; cloud.uOpen.value = a.open; cloud.uTime.value = time; cloud.uAspect.value = city.aspect; view.clouds(a.space && a.cloud > 0.002); fog.city.visible = !a.space && a.cloud > 0.002;
    if (!a.space) { const h = sky.view.heli; h.root.position.set(a.heli.pos.x, a.heli.pos.y, a.heli.pos.z); h.root.rotation.set(a.heli.pitch, a.heli.yaw, a.heli.roll, 'YXZ'); h.outside(t > 5); h.root.visible = true; h.light(0); h.root.updateMatrixWorld(true); sky.view.leave(ease((t - 1.2) / 6)); if (dt > 0 && t > 3.6 && Math.random() < dt * 26) sky.view.smoke({ x: a.heli.pos.x + jitter(1, 2), y: a.heli.pos.y + 0.9, z: a.heli.pos.z }, t > ASCENT.seat ? 1.4 : 0.8); craft.update(dt, innerHeight, c.fov); craft.who([], 1); }
  };
  const fog = view.fog(world.scene);
  // Get the strange ship and its clouds ready for the city's light, and space for itself.
  world.poses.push(() => { const was = craft.root.parent, seen = craft.root.visible; world.scene.add(craft.root); craft.root.visible = fog.city.visible = true; const undo = sky.view.pose(); return () => { undo(); fog.city.visible = false; craft.root.visible = seen; (was ?? view.scene).add(craft.root); }; });

  return {
    get active() { return stage !== 'off'; }, get stage() { return stage; }, get space() { return s; }, get time() { return t; }, get ending() { return end; }, view,
    /** Earth from the film, and one quiet look at everything while the menu is up. */
    async prepare(earth: THREE.Group) { view.earth(earth); const warm = createWarmer(renderer, () => stage === 'flying' || out); lens(cam, 80); view.clouds(true); await warm(view.scene, cam); view.clouds(false); },
    /** From wherever the helicopter is now. */
    begin(from: AscentFrom) { shot = createAscent(from); stage = 'ascent'; t = 0; clear(); s.part = 0; s.phase = 'flying'; s.stats = { downed: 0, time: 0 }; restartSpace(s); view.reset(s); hud.reset(); place(false); sky.view.show(true); sky.view.arrive(PICKUP.seconds); world.film.arrive = 0; world.air = true; world.neon.visible = false; sounds.space.start(true); },
    skip() { if (stage === 'ascent' && t > 0.6) { t = ASCENT.seconds; fog.city.visible = false; sky.view.show(false); film(shot(t), 0); take(); } },
    /** The same part again. */
    retry() { restartSpace(s); view.reset(s); hud.reset(); clear(); take(); },
    leave() { if (stage === 'off') return; hush(); stage = 'off'; fog.city.visible = false; craft.root.visible = false; sky.view.show(false); world.air = false; world.film.arrive = 1; world.neon.visible = true; post.view(world.scene, city); Object.assign(post.fx, { fade: 0, flash: 0, bars: 0 }); post.shock.set(0, 0, 0, 0); sounds.space.stop(); hud.marks([]); },
    pilot(p: SpacePilot | null) { pilot = p; if (stage === 'flying') input.enabled = !p; },
    frame(dt: number, height: number): 'dead' | 'won' | null {
      time += dt; let events: SpaceEvent[] = [];
      if (stage === 'ascent') {
        t += dt; const a = shot(Math.min(t, ASCENT.seconds)), was = out; film(a, dt); if (was !== out && out) sky.view.show(false);
        if (!out) { sky.view.update(sky.flight, dt, city, height, () => false); world.update(dt, dt, 0); if (world.lightning()) sounds.thunder(); } else { v.set(a.craft.pos.x, a.craft.pos.y, a.craft.pos.z); s.craft.pos = { x: v.x, y: v.y, z: v.z }; s.craft.vel = { x: 0, y: 200 * a.push * a.air, z: -CRAFT.drift }; view.update(s, dt, height); }
        sounds.space.climb(t, a); hud.space(s, events, dt, { yaw: 0, cinema: true }); const bars = clamp(t / 0.9) * (1 - clamp((t - ASCENT.seconds + 0.9) / 0.9)); Object.assign(post.fx, { shift: 0.05 + 0.25 * a.push * a.air, blur: 0.3 * a.push * a.air, bars, hurt: 0, flash: 0, drain: 0, fade: 0 });
        if (t >= ASCENT.seconds) { s.craft = { ...s.craft, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: -CRAFT.drift }, yaw: 0, pitch: 0 }; take(); } post.render(dt); return null;
      }
      slow = Math.max(0, slow - dt / 1.8); const worldDt = dt * (1 - 0.8 * Math.min(1, slow * 2.4)); sounds.slowMotion(slow > 0.2);
      let i: FlightInput = REST; if (pilot) { i = pilot(s, dt); input.aim(i.yaw, i.pitch); } else { const r = input.read(), p = Math.max(-1.35, Math.min(1.35, input.pitch)); if (p !== input.pitch) input.aim(input.yaw, p); i = { moveX: r.moveX, moveZ: r.moveZ, lift: (r.jump ? 1 : 0) - (r.sprint ? 1 : 0), yaw: input.yaw, pitch: p, guns: r.fire, rockets: input.scope }; }
      if (s.phase === 'won') i = { ...i, guns: false, rockets: false }; if (s.phase !== 'dead') { s.hurts = shareOf(settings.god); events = stepSpace(s, i, worldDt, Math.random); }
      for (const x of events) {
        if (x.type === 'shot') shake = Math.max(shake, 0.22); else if (x.type === 'salvo') shake = Math.min(1, shake + 0.4); else if (x.type === 'craftHit') { const k = settings.god ? 0.5 : 1; hurt = Math.max(hurt, k); shake = Math.min(1, shake + 0.55 * k); } else if (x.type === 'bump') shake = 1;
        else if (x.type === 'down') { const away = v.set(x.pos.x, x.pos.y, x.pos.z).distanceTo(cam.position); if (x.kind === 'darter') { shake = Math.min(1, shake + 0.5 / (1 + (away / 60) ** 2)); if (away < 36) slow = Math.max(slow, 0.4); } else { slow = 1; shake = Math.min(1, shake + 0.7); flash = settings.flashes ? 0.2 : 0; } }
        else if (x.type === 'boom') shake = Math.min(1, shake + 0.35 / (1 + (v.set(x.pos.x, x.pos.y, x.pos.z).distanceTo(cam.position) / 45) ** 2)); else if (x.type === 'lost') { over = 2.6; flash = settings.flashes ? 0.5 : 0; slow = 0; } else if (x.type === 'won') { end = 0.001; slow = 1; }
      }
      const h = s.craft; if (s.phase === 'dead') { tilt = Math.min(1, tilt + dt * 0.5); h.pos.x += h.vel.x * dt; h.pos.y += h.vel.y * dt; h.pos.z += h.vel.z * dt; if (Math.random() < dt * 4) view.explode({ x: h.pos.x + Math.random() * 8 - 4, y: h.pos.y - 2, z: h.pos.z + Math.random() * 8 - 4 }, 0.8); over -= dt; }
      shake *= Math.exp(-dt * 6); hurt *= Math.exp(-dt * 2.6); flash *= Math.exp(-dt * 8); let bars = slow > 0 ? Math.min(1, slow * 3) * 0.6 : 0, white = 0;
      if (end > 0) {
        end += dt; const k = clamp(end / ENDING.pulled), shut = ease((end - ENDING.pulled + 0.5) / (ENDING.shut - ENDING.pulled + 0.5)); view.close(k, shut); white = Math.exp(-(((end - ENDING.shut) / 0.42) ** 2)) * (settings.flashes ? 1 : 0.35); if (end < ENDING.shut) shake = Math.max(shake, 0.32 * k);
        if (end > ENDING.shut && !turned) { turned = 1; input.aim(input.yaw, Math.max(-0.12, Math.min(0.12, input.pitch))); east = input.yaw; lean = 0; } if (turned) { view.dawn(east, ease((end - ENDING.dawn) / (ENDING.risen - ENDING.dawn))); say(end - ENDING.word); } bars = Math.max(bars, clamp((end - 0.4) / 1.4));
      }
      const n = settings.shake ? shake * shake * 0.034 + view.near * 0.004 + 0.0005 : 0, speed = Math.hypot(h.vel.x, h.vel.y, h.vel.z), spin = tilt * tilt * 2.4; lean += (h.roll - lean) * Math.min(1, dt * 6);
      cam.position.set(h.pos.x, h.pos.y, h.pos.z); cam.rotation.set(input.pitch + jitter(n, 1) - tilt * 0.2, input.yaw + jitter(n, 1.31) + spin, lean * 0.75 + jitter(n, 0.83) + tilt * 0.9, 'YXZ'); fov += (78 + Math.min(1, speed / CRAFT.thrust) * 13 - fov) * Math.min(1, dt * 3); lens(cam, fov);
      // The ship swings a little after the eye, so its weight can be felt.
      craft.root.position.copy(cam.position); craft.root.rotation.set(input.pitch - tilt * 0.2 + h.nose * 0.5 + jitter(n, 1.7) * 0.6, input.yaw + spin, lean * 1.06 + tilt * 0.9, 'YXZ'); craft.root.translateY(-shake * shake * 0.02); craft.u.uPush.value += ((h.vel.x * -Math.sin(input.yaw) + h.vel.z * -Math.cos(input.yaw)) / CRAFT.thrust - craft.u.uPush.value) * Math.min(1, dt * 3); cam.updateMatrixWorld(true); craft.root.updateMatrixWorld(true);
      view.events(events, settings.flashes); view.update(s, worldDt, height); if (tilt > 0.02) craft.u.uWake.value = Math.random() < tilt ? 0.15 : 0.8;
      sounds.space.play(events, { pos: h.pos, yaw: input.yaw }, { hp: h.hp, heat: s.phase === 'flying' ? Math.min(1, 0.3 + s.foes.length / 14 + s.part * 0.12) : 0.08, speed: speed / CRAFT.thrust, end }); if (!end) sounds.space.pass(view.near);
      const marks: { x: number; y: number; r: number; big: boolean; out: number }[] = []; if (s.phase !== 'dead' && !end) for (const c of s.foes) { v.set(c.pos.x, c.pos.y, c.pos.z); const away = v.distanceTo(cam.position), big = c.kind !== 'darter', rad = big ? SPACE_FOES[c.kind].radius * 1.25 : 4; v.project(cam); if (v.z < 1 && Math.abs(v.x) < 0.97 && Math.abs(v.y) < 0.95) marks.push({ x: v.x * 0.5 + 0.5, y: 0.5 - v.y * 0.5, r: Math.max(0.012, rad / away / (2 * Math.tan(cam.fov * Math.PI / 360))), big, out: Math.min(1, away / 90) }); } hud.marks(marks); hud.space(s, events, dt, { yaw: input.yaw, cinema: end > 0 });
      Object.assign(post.fx, { shift: hurt * 0.7 + shake * 0.22 + slow * 0.3, blur: Math.max(0, speed / CRAFT.thrust - 0.75) * 0.5, bars, hurt: Math.max(hurt * 0.8, h.hp < 35 && !end ? 0.35 + 0.15 * Math.sin(time * 6) : 0), flash: flash + white * 1.6, drain: tilt * 0.6, fade: 0 }); post.render(dt);
      if (end > ENDING.over) { hush(); return 'won'; } return s.phase === 'dead' && over <= 0 ? 'dead' : null;
    },
  };
}
export type SpaceMode = ReturnType<typeof createSpaceMode>;
