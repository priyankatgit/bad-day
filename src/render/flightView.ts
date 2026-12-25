import * as THREE from 'three';
import { fighters, mothership } from '../cinema/aliens';
import { glow } from '../cinema/space';
import { FOES, HELI, SALVO, type Box, type Flight, type FlightEvent } from '../sim/flight';
import { Bolts } from './bolts';
import { createFire, createStreaks, puffMap } from './fire';
import { Glows, rocketModel } from './fireworks';
import { createHeli } from './heli';
import type { Post } from './post';
import { NO_REFLECT, type Building, type World } from './scene';

const MAX = 26, WRECKS = 10, rand = (a: number, b: number) => a + Math.random() * (b - a), C = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const HOT = C(6, 3.2, 1.2), AMBER = C(4.5, 1.7, 0.4), VENOM = C(5, 0.5, 2.6), TRACE = C(7, 3.6, 1), HAZE = C(0.05, 0.022, 0.045), Z = new THREE.Vector3(0, 0, 1);
type P = { x: number; y: number; z: number };

/** Everything that can stop a helicopter: the towers, the hero's own building, the bridge and the tower at its far end. */
export const solidCity = (list: Building[]): Box[] => [...list.map(b => ({ x: b.x, z: b.z, w: b.w, d: b.d, h: b.top })), { x: 0, z: 0, w: 40.6, d: 40.6, h: 0.75 }, { x: 0, z: -82.6, w: 8.4, d: 125, h: 1.1, low: -0.5 }, { x: 0, z: -165, w: 44, d: 40, h: -0.1 }];

/** The air battle: the machine you fly, their ships, and everything that burns. */
export function createFlightView(renderer: THREE.WebGLRenderer, world: World, env: THREE.Texture, post: Post) {
  const root = new THREE.Group(); root.visible = false; world.scene.add(root); const map = puffMap(renderer);
  const heli = createHeli(env); root.add(heli.root);
  const small = fighters(env, MAX + WRECKS); root.add(small.group); const nobody = () => { for (let i = 0; i < MAX + WRECKS; i++) small.place(i, new THREE.Vector3(0, -900, 0), Z, 0.001, 0, 0.001); small.done(); }; nobody();
  const mould = mothership(env, HAZE), ships = [0, 1, 2].map(() => { const g = mould.clone(); g.scale.setScalar(0.62); g.visible = false; root.add(g); return g; }), king = mould.clone(); king.scale.setScalar(5); king.position.set(30, 250, -330); king.rotation.y = Math.PI + 0.25; root.add(king);
  // A carrier that breaks in two: the same ship twice, each half cut off by a plane that travels with it.
  const halves = [1, -1].map(side => {
    const plane = new THREE.Plane(), g = mould.clone(); g.scale.setScalar(0.62); g.visible = false; root.add(g);
    g.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const old = m.material as THREE.Material, n = old.clone(); n.onBeforeCompile = old.onBeforeCompile; n.customProgramCacheKey = old.customProgramCacheKey; n.clippingPlanes = [plane]; n.side = THREE.DoubleSide; m.material = n; });
    return { side, plane, g, vel: new THREE.Vector3(), spin: new THREE.Vector3() };
  }); renderer.localClippingEnabled = true; let broken = 99; for (const h of halves) h.g.traverse(o => { o.frustumCulled = false; });
  // The city is lit differently while flying. Prepare that light, and the broken ship, before anyone needs them.
  for (const out of [true, false]) world.poses.push(() => { const was = root.visible; root.visible = true; world.neon.visible = out; heli.lit(out); if (!out) for (const h of halves) h.g.visible = true; return () => { root.visible = was; world.neon.visible = true; heli.lit(true); for (const h of halves) h.g.visible = false; }; });
  const fire = createFire(root, 620, map), embers = createStreaks(root, 360, new THREE.MeshBasicMaterial({ color: C(7, 2.4, 0.5) }), 9, 0.045), chunks = createStreaks(root, 160, new THREE.MeshStandardMaterial({ color: 0x1b1a22, roughness: 0.8, emissive: 0x1a0601 }), 14, 0.02), tracers = createStreaks(root, 70, new THREE.MeshBasicMaterial({ color: TRACE }), 0, 0.022), glows = new Glows(root, 150), bars = new Bolts(root, 90); fire.points.layers.set(NO_REFLECT); fire.mat.uniforms.uNear.value.set(3.5, 13);
  const rockets = Array.from({ length: 14 }, () => { const g = rocketModel(env); g.scale.setScalar(2.6); g.visible = false; root.add(g); return g; });
  const flash = new THREE.PointLight(0xff9a48, 0, 60, 1.4), blast = new THREE.PointLight(0xff8a3a, 0, 150, 1.2), cabin = new THREE.PointLight(0x6fffc0, 0.5, 1.6, 1.6); cabin.position.set(0, -0.2, -0.62); heli.body.add(cabin); root.add(flash, blast);
  // The city still burns: smoke and fire on some of the roofs you fly past.
  const burning = world.buildings.filter((b, i) => i % 7 === 2 && b.top > 0 && Math.hypot(b.x, b.z) < 250).slice(0, 26), pyres = burning.map(b => { const s = glow(C(0.7, 0.19, 0.035), 34); s.position.set(b.x, b.top + 5, b.z); root.add(s); return s; });
  const wrecks: { p: THREE.Vector3; v: THREE.Vector3; roll: number; spin: number; t: number }[] = [], booms: { p: THREE.Vector3; k: number; at: number }[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion(), bank = new Map<number, number>(), flashes: { p: THREE.Vector3; size: number; t: number; life: number; k: number; c: THREE.Color }[] = [], wave = { p: new THREE.Vector3(), t: 9, size: 1, power: 0 }; let time = 0, gunHeat = 0, near = 0, bright = true, came = 1, gone = 0;
  const light = (p: P, size: number, life: number, k: number, c = HOT) => { if (flashes.length > 26) flashes.shift(); flashes.push({ p: new THREE.Vector3(p.x, p.y, p.z), size, t: 0, life, k, c }); };
  const explode = (p: P, k: number, soot = 1) => {
    const eye = heli.root.position, far = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z), few = far > 130 ? 0.6 : 1;
    for (let i = 0; i < 15 * few; i++) { d.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); fire.add(a.set(p.x, p.y, p.z).addScaledVector(d, rand(0.1, 1) * k), b.copy(d).multiplyScalar(rand(2, 9) * k), rand(1.7, 3.4) * k, rand(0.6, 1.3), rand(0.8, 1.2), 1.6); }
    for (let i = 0; i < 5 * soot * few; i++) fire.add(a.set(p.x + rand(-1, 1) * k, p.y + rand(-0.5, 1) * k, p.z + rand(-1, 1) * k), b.set(rand(-1, 1), rand(0.6, 2.4), rand(-1, 1)), rand(2.4, 4) * k, rand(1.8, 3), 0.25, 0.9);
    for (let i = 0; i < 24 * few; i++) embers.add(a.set(p.x, p.y, p.z), b.set(rand(-1, 1), rand(-0.6, 1), rand(-1, 1)).normalize().multiplyScalar(rand(8, 26) * Math.sqrt(k)), rand(0.03, 0.08) * Math.sqrt(k), rand(0.4, 1.4)); for (let i = 0; i < 7 * k; i++) chunks.add(a.set(p.x, p.y, p.z), b.set(rand(-1, 1), rand(-0.3, 1), rand(-1, 1)).multiplyScalar(rand(6, 18)), rand(0.12, 0.4) * Math.sqrt(k), rand(1, 2.4));
    if (bright) light(p, 9 * k, 0.12, 0.6); light(p, 7 * k, 0.5, 0.24, AMBER); if (blast.intensity < 260 * k) { blast.position.set(p.x, p.y, p.z); blast.intensity = 260 * k * (bright ? 1 : 0.3); } if (k * 60 / (10 + far) > 0.5) { wave.p.set(p.x, p.y, p.z); wave.t = 0; wave.size = 10 * k; wave.power = 1; }
  };
  const split = (id: P, vel: P) => { broken = 0; const g = ships.find(s => s.visible && a.set(id.x, id.y, id.z).distanceTo(s.position) < 6) ?? ships[0]; for (const h of halves) { h.g.visible = true; h.g.position.copy(g.position); h.g.quaternion.copy(g.quaternion); d.set(0, 0, h.side).applyQuaternion(g.quaternion); h.vel.set(vel.x, vel.y, vel.z).addScaledVector(d, 4.5).add(b.set(0, 1.5, 0)); h.spin.set(-h.side * 0.34, rand(-0.12, 0.12), h.side * rand(0.1, 0.3)); } for (let i = 0; i < 13; i++) booms.push({ p: b.set(rand(-6, 6), rand(-1, 2), rand(-19, 11)).applyQuaternion(g.quaternion).add(g.position).clone(), k: rand(1.6, 3.6), at: 0.05 + i * 0.13 + rand(0, 0.1) }); explode(g.position, 5.5); };

  return {
    root, heli, king, explode,
    /** The great ship climbs away, out of a helicopter's reach. */
    leave(k: number) { gone = k; },
    /** An engine that has had enough. */
    smoke(p: P, k: number) { fire.add(a.set(p.x + rand(-0.4, 0.4), p.y, p.z + rand(-0.4, 0.4)), b.set(rand(-1, 1), rand(1, 3), rand(-1, 1)), rand(1.2, 2.4) * k, rand(1.2, 2.2), rand(0.12, 0.5), 2); },
    /** The city as it looks from the air, to prepare it. Returns how to undo it. */
    pose() { const was = root.visible; root.visible = true; world.neon.visible = false; heli.lit(false); return () => { root.visible = was; world.neon.visible = true; heli.lit(true); }; },
    /** The great ship sinks through the clouds while the helicopter comes. */
    arrive(t: number) { came = 1 - (1 - Math.min(1, t / 7)) ** 2; },
    show(on: boolean) { root.visible = on; if (!on) { cabin.intensity = 0; post.shock.set(0, 0, 0, 0); } else cabin.intensity = 0.5; },
    reset() { gone = 0; wrecks.length = booms.length = flashes.length = 0; broken = 99; for (const h of halves) h.g.visible = false; for (const s of ships) s.visible = false; bank.clear(); nobody(); },
    /** How close a passing enemy or blast is, 0 to 1, for the shake. */
    get near() { return near; },
    events(events: FlightEvent[], flashy: boolean) {
      bright = flashy; const eye = heli.root.position;
      for (const e of events) {
        if (e.type === 'shot') {
          a.set(e.side * 1.3, -1.12, -1.9).applyQuaternion(heli.root.quaternion).add(eye); b.set(e.to.x, e.to.y, e.to.z).sub(a); const len = b.length(); if (Math.random() < 0.6) tracers.add(d2.copy(a).addScaledVector(b, Math.min(0.8, 7 / len)), b.multiplyScalar(320 / len), 0.04, Math.max(0.02, Math.min(0.72, (len - 7) / 320))); gunHeat = 1;
          if (flashy || Math.random() < 0.4) light(a, rand(0.8, 1.5), 0.045, 0.5, HOT); flash.position.set(e.side * 1.6, -0.9, -3.4).applyQuaternion(heli.root.quaternion).add(eye); flash.intensity = flashy ? 9 : 2;
          if (e.hit) { for (let i = 0; i < (e.hit === 'foe' ? 4 : 3); i++) embers.add(a.set(e.to.x, e.to.y, e.to.z), b.set(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).multiplyScalar(e.hit === 'foe' ? 14 : 8), rand(0.02, 0.06), rand(0.15, 0.5)); if (e.hit === 'foe') light(e.to, 2.2, 0.08, 0.7, HOT); else if (Math.random() < 0.5) fire.add(a.set(e.to.x, e.to.y, e.to.z), b.set(rand(-1, 1), 1.5, rand(-1, 1)), rand(0.8, 1.8), rand(0.5, 0.9), 0.08, 0.5); }
        } else if (e.type === 'boom') explode(e.pos, 1.5);
        else if (e.type === 'foeFired') light(e.pos, 3.4, 0.12, 0.6, VENOM);
        else if (e.type === 'down') { if (e.kind === 'carrier') split(e.pos, e.vel); else { explode(e.pos, 1.25); if (wrecks.length >= WRECKS) wrecks.shift(); wrecks.push({ p: new THREE.Vector3(e.pos.x, e.pos.y, e.pos.z), v: new THREE.Vector3(e.vel.x * 0.9, e.vel.y * 0.5 + 3, e.vel.z * 0.9), roll: 0, spin: rand(4, 11) * (Math.random() < 0.5 ? -1 : 1), t: rand(1.6, 3) }); } }
        else if (e.type === 'scrape') for (let i = 0; i < 26; i++) embers.add(a.set(rand(-1.2, 1.2), rand(-1.6, 0.4), -1.9).applyQuaternion(heli.root.quaternion).add(eye), b.set(rand(-6, 6), rand(-1, 6), rand(-6, 6)), rand(0.012, 0.03), rand(0.3, 0.8));
        else if (e.type === 'crashed') explode(eye, 2.4);
      }
    },
    /** `solid`: is this place inside a building? */
    update(f: Flight, dt: number, camera: THREE.PerspectiveCamera, height: number, solid: (p: P) => boolean) {
      time += dt; const eye = camera.position, uH = height / (2 * Math.tan(camera.fov * Math.PI / 360)); fire.mat.uniforms.uH.value = glows.mat.uniforms.uH.value = uH; glows.clear(); bars.clear(); near *= Math.exp(-dt * 5); gunHeat *= Math.exp(-dt * 5); heli.update(dt, gunHeat); flash.intensity *= Math.exp(-dt * 40); blast.intensity *= Math.exp(-dt * 4.5);
      king.position.y = 250 + (1 - came) * 330 + gone * 520 + Math.sin(time * 0.2) * 2; king.position.z = -330 - gone * 260; king.rotation.x = gone * 0.5; let s = 0, n = 0; const u = heli.u.uFoe.value, yaw = f.heli.yaw; let dial = 0;
      const put = (p: P, d0: P, size: number, roll: number, tail: number) => { small.place(n++, a.set(p.x, p.y, p.z), b.set(d0.x, d0.y, d0.z).normalize(), size, roll, tail); };
      for (const c of f.foes) {
        const dx = c.pos.x - f.heli.pos.x, dz = c.pos.z - f.heli.pos.z; if (dial < 12) { const k = 1 / 170, rx = Math.cos(yaw) * dx - Math.sin(yaw) * dz, rz = Math.sin(yaw) * dx + Math.cos(yaw) * dz, l = Math.max(1, Math.hypot(rx, rz) * k / 0.88); u[dial++].set(rx * k / l, -rz * k / l, c.kind === 'carrier' ? 2 : 1); }
        if (c.kind === 'carrier') { const g = ships[s++]; if (!g) continue; g.visible = true; g.position.set(c.pos.x, c.pos.y, c.pos.z); const want = Math.atan2(-c.vel.x, -c.vel.z); g.rotation.y += Math.atan2(Math.sin(want - g.rotation.y), Math.cos(want - g.rotation.y)) * Math.min(1, dt * 0.8); g.rotation.z = Math.sin(time * 0.4 + c.id) * 0.05; const hurt = 1 - c.hp / FOES.carrier.hp; if (hurt > 0.3 && Math.random() < dt * 22 * hurt) { b.set(rand(-6, 6), 1.5, rand(-14, 9)).applyQuaternion(g.quaternion).add(g.position); fire.add(b, d.set(c.vel.x, 3, c.vel.z), rand(2.5, 5) * (0.6 + hurt), rand(1.2, 2.2), rand(0.5, 1), 1.4); } }
        else { if (n >= MAX) continue; const old = bank.get(c.id) ?? 0, side = (c.vel.x * dz - c.vel.z * dx) / (Math.hypot(dx, dz) * FOES.darter.speed + 1), roll = old + (side * 1.15 - old) * Math.min(1, dt * 3); bank.set(c.id, roll); put(c.pos, c.vel, 1.5, roll, 9); const far = Math.hypot(dx, c.pos.y - f.heli.pos.y, dz); near = Math.max(near, Math.max(0, 1 - far / 13) * 0.6); glows.add(a.set(c.pos.x - c.vel.x * 0.05, c.pos.y - c.vel.y * 0.05, c.pos.z - c.vel.z * 0.05), 3.2, C1, 0.5); if (c.fireIn < 0.35 && !c.away) glows.add(a.set(c.pos.x + c.vel.x * 0.05, c.pos.y, c.pos.z + c.vel.z * 0.05), 2.4 * (1 - c.fireIn / 0.35), VENOM, 0.8); if (c.hp < FOES.darter.hp * 0.6 && Math.random() < dt * 24) fire.add(a.set(c.pos.x, c.pos.y, c.pos.z), d.set(0, 1, 0), rand(1, 2), 0.9, 0.6, 1); }
      }
      for (; dial < 12; dial++) u[dial].z = 0; for (; s < 3; s++) ships[s].visible = false; for (const id of bank.keys()) if (!f.foes.some(c => c.id === id)) bank.delete(id);
      for (let i = wrecks.length - 1; i >= 0; i--) { const w = wrecks[i]; w.t -= dt; w.v.y -= 15 * dt; w.p.addScaledVector(w.v, dt); w.roll += w.spin * dt; if (Math.random() < dt * 34) fire.add(a.copy(w.p), d.copy(w.v).multiplyScalar(0.2), rand(1.4, 2.8), rand(0.9, 1.7), rand(0.6, 1.1), 1.5); near = Math.max(near, Math.max(0, 1 - w.p.distanceTo(eye) / 13)); if (w.t <= 0 || solid(w.p)) { explode(w.p, 1.7); wrecks.splice(i, 1); continue; } put(w.p, w.v, 1.5, w.roll, 0.01); }
      for (; n < MAX + WRECKS; n++) small.place(n, a.set(0, -900, 0), Z, 0.001, 0, 0.001); small.done();
      if (broken < 9) { broken += dt; for (const h of halves) { h.vel.y -= 6.5 * dt; h.g.position.addScaledVector(h.vel, dt); h.g.rotateX(h.spin.x * dt * Math.min(1.6, broken)); h.g.rotateZ(h.spin.z * dt); d.set(0, 0, h.side).applyQuaternion(h.g.quaternion); b.set(0, 0, -5 * 0.62).applyQuaternion(h.g.quaternion).add(h.g.position); h.plane.setFromNormalAndCoplanarPoint(d, b); if (h.g.position.y < -70) h.g.visible = false; else if (Math.random() < dt * 34) fire.add(a.set(rand(-6, 6), rand(-1, 2), 0).applyQuaternion(h.g.quaternion).add(b), d.copy(h.vel).multiplyScalar(0.3), rand(3, 6), rand(1, 2), rand(0.7, 1.2), 2); if (h.g.visible) glows.add(b, 14, AMBER, 0.24 + 0.06 * Math.sin(time * 37)); } if (broken >= 9) for (const h of halves) h.g.visible = false; }
      for (let i = booms.length - 1; i >= 0; i--) if ((booms[i].at -= dt) <= 0) { const e = booms.splice(i, 1)[0]; e.p.y -= broken * broken * 2.4; explode(e.p, e.k, 0.6); }

      let r = 0; for (const x of f.rockets) { const m = rockets[r++]; if (!m) break; d.set(x.vel.x, x.vel.y, x.vel.z).normalize(); m.visible = true; m.position.set(x.pos.x, x.pos.y, x.pos.z); m.quaternion.copy(q.setFromUnitVectors(Z, d)); a.copy(m.position).addScaledVector(d, -1); { const k = Math.min(1, Math.max(0, a.distanceTo(eye) / 26 - 0.12)); glows.add(a, 3.6, AMBER, 1.1 * k); glows.add(a, 1.2, HOT, 0.35 + 1.15 * k); } if (dt > 0) { fire.add(b.copy(a).addScaledVector(d, -Math.random() * 1.2), d2.copy(d).multiplyScalar(8), rand(0.5, 0.8), 0.16, 1.1, 0); for (let i = 0; i < 2; i++) fire.add(b.copy(a).addScaledVector(d, -Math.random() * SALVO.speed * dt), d2.copy(d).multiplyScalar(-2).add(s3.set(rand(-0.5, 0.5), rand(-0.5, 0.5), rand(-0.5, 0.5))), rand(1, 1.7), rand(0.8, 1.5), 0.15, 0.4); } }
      for (; r < rockets.length; r++) rockets[r].visible = false;
      for (const x of f.bolts) { a.set(x.pos.x, x.pos.y, x.pos.z); d.set(x.vel.x, x.vel.y, x.vel.z).normalize(); bars.bar(b.copy(a).addScaledVector(d, -1.6), a, 0.13, WHITEHOT); bars.bar(b.copy(a).addScaledVector(d, -3.4), a, 0.07, VENOM); glows.add(a, 2.6, VENOM, 0.55); near = Math.max(near, Math.max(0, 1 - a.distanceTo(eye) / 7) * 0.4); } bars.done();
      burning.forEach((o, i) => { const far = Math.hypot(o.x - eye.x, o.z - eye.z); (pyres[i].material as THREE.SpriteMaterial).opacity = 0.42 + 0.14 * Math.sin(time * 11 + i) + 0.08 * Math.sin(time * 23 + i * 2); if (far > 150) return; if (Math.random() < dt * 9) fire.add(a.set(o.x + rand(-0.3, 0.3) * o.w, o.top + 0.5, o.z + rand(-0.3, 0.3) * o.d), b.set(rand(-0.5, 1.5), rand(3, 6), rand(-0.5, 0.5)), rand(2, 4.4), rand(0.5, 1.1), rand(0.7, 1.1), 3); if (Math.random() < dt * 2) fire.add(a.set(o.x + rand(-0.3, 0.3) * o.w, o.top + 4, o.z + rand(-0.3, 0.3) * o.d), b.set(2, 6, 0.6), rand(6, 11), rand(3, 4.5), 0.14, 1.2); });
      for (let i = flashes.length - 1; i >= 0; i--) { const x = flashes[i]; x.t += dt; if (x.t >= x.life) { flashes.splice(i, 1); continue; } glows.add(x.p, x.size * (0.7 + 0.5 * x.t / x.life), x.c, x.k * (1 - x.t / x.life) ** 2); } glows.done(); for (const x of [fire, embers, chunks, tracers]) x.update(dt);
      wave.t += dt; const w = wave.t / 0.5; if (w < 1) { a.copy(wave.p); const far = a.distanceTo(eye); a.project(camera); if (Math.abs(a.z) < 1) post.shock.set(a.x * 0.5 + 0.5, a.y * 0.5 + 0.5, wave.size * Math.sqrt(w) / far / (2 * Math.tan(camera.fov * Math.PI / 360)), wave.power * (1 - w) ** 1.5); } else post.shock.set(0, 0, 0, 0);
      const h = f.heli; heli.u.uSpeed.value = Math.min(1, Math.hypot(h.vel.x, h.vel.y, h.vel.z) / 44); heli.u.uHeight.value = Math.max(0, Math.min(1, (h.pos.y - HELI.low) / (HELI.high - HELI.low))); heli.u.uRoll.value = h.roll; heli.u.uNose.value = h.pitch * 0.6 + h.nose; heli.u.uHp.value = h.hp / HELI.hp; heli.u.uSalvo.value = 1 - h.salvoIn / SALVO.every;
    },
  };
}
const C1 = C(0.25, 0.9, 1.7), WHITEHOT = C(8, 3, 6), d2 = new THREE.Vector3(), s3 = new THREE.Vector3();
export type FlightView = ReturnType<typeof createFlightView>;
