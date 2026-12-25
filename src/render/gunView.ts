import * as THREE from 'three';
import { GUNS, type GunId } from '../data/guns';
import type { Game, GameEvent } from '../sim/game';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Settings } from '../ui/settings';
import { NO_REFLECT } from './scene';
import { merge } from './geo';

const toIndexed = (g: THREE.BufferGeometry) => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };
const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => { const g: THREE.BufferGeometry = Math.min(w, h, d) > 0.018 ? toIndexed(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.24)) : new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.translate(x, y, z); return g; };
const tube = (r: number, len: number, x: number, y: number, z: number, r2 = r, sides = 18) => { const g = new THREE.CylinderGeometry(r2, r, len, sides); g.rotateX(-Math.PI / 2); g.translate(x, y, z); return g; };
/** `reach` is where the elbow is, seen from the hand. Without one there is only the hand. */
const hand = (x: number, y: number, z: number, side: number, reach: number[] | null = side > 0 ? [0.16, -0.42, 0.5] : [-0.42, -0.36, 0.56]) => {
  const parts: THREE.BufferGeometry[] = [box(0.075, 0.07, 0.095, x, y, z)];
  for (let i = 0; i < 4; i++) parts.push(box(0.026, 0.05, 0.022, x - side * 0.045, y + 0.028, z - 0.036 + i * 0.024));
  if (!reach) return merge(parts);
  // The forearm runs from the wrist back to an elbow below the picture, so its end is never seen.
  const wrist = new THREE.Vector3(x + side * 0.012, y - 0.022, z + 0.03), elbow = new THREE.Vector3(x + reach[0], y + reach[1], z + reach[2]), along = elbow.clone().sub(wrist), len = along.length(), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), along.clone().normalize());
  const limb = (top: number, low: number, from: number, to: number) => { const g = new THREE.CylinderGeometry(top, low, (to - from) * len, 14); g.applyQuaternion(turn); const m = wrist.clone().addScaledVector(along, (from + to) / 2); g.translate(m.x, m.y, m.z); return g; };
  parts.push(limb(0.034, 0.04, 0, 0.14), limb(0.05, 0.052, 0.12, 0.2), limb(0.045, 0.074, 0.18, 1));
  return merge(parts);
};

export interface GunView {
  root: THREE.Group; muzzle: THREE.Object3D; port: THREE.Object3D;
  update(game: Game, events: GameEvent[], dt: number, set: Settings, motion: { yaw: number; pitch: number; speed: number; scope: number }): void;
}

export function createGunView(camera: THREE.PerspectiveCamera, env: THREE.Texture): GunView {
  const std = (color: number, roughness: number, metalness: number, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: env, envMapIntensity: 1.5, ...more });
  const steel = std(0x4b4d58, 0.26, 1), black = std(0x30313c, 0.36, 0.85), wood = std(0x5a2a14, 0.5, 0.05), glove = std(0x2b2d38, 0.75, 0.05), brass = std(0xd09a40, 0.25, 1);
  const neon = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  const root = new THREE.Group(); camera.add(root);
  const guns = {} as Record<GunId, { group: THREE.Group; move: THREE.Object3D; muzzle: THREE.Vector3; port: THREE.Vector3; heat?: THREE.MeshStandardMaterial }>;
  const add = (g: THREE.Object3D, parts: THREE.BufferGeometry[], m: THREE.Material) => { const x = new THREE.Mesh(merge(parts), m); g.add(x); return x; };

  { // Shotgun
    const g = new THREE.Group();
    add(g, [tube(0.021, 0.72, 0, 0.03, -0.42), tube(0.026, 0.05, 0, 0.03, -0.76), tube(0.019, 0.6, 0, -0.018, -0.36), box(0.01, 0.014, 0.02, 0, 0.062, -0.75)], steel);
    add(g, [box(0.056, 0.088, 0.28, 0, 0.006, 0.04), box(0.05, 0.02, 0.2, 0, 0.055, 0.03), box(0.012, 0.045, 0.012, 0, -0.06, 0.05), box(0.012, 0.01, 0.07, 0, -0.082, 0.08), box(0.012, 0.05, 0.01, 0, -0.06, 0.115)], black);
    add(g, [box(0.046, 0.07, 0.26, 0, -0.035, 0.29, -0.16), box(0.042, 0.11, 0.055, 0, -0.075, 0.15, -0.35)], wood);
    add(g, [0, 1, 2, 3].map(i => tube(0.0105, 0.055, 0.037, 0.01, -0.05 + i * 0.027)), brass);
    add(g, [box(0.004, 0.006, 0.17, -0.03, 0.03, 0.03)], neon(5, 0.5, 1.8));
    add(g, [hand(0.005, -0.075, 0.15, 1)], glove);
    const move = new THREE.Group(); g.add(move);
    add(move, [tube(0.036, 0.17, 0, -0.018, -0.36, 0.036, 12), ...[0, 1, 2, 3, 4].map(i => tube(0.039, 0.013, 0, -0.018, -0.3 - i * 0.03, 0.039, 12))], wood);
    add(move, [hand(-0.005, -0.062, -0.36, -1)], glove);
    guns.shotgun = { group: g, move, muzzle: new THREE.Vector3(0, 0.03, -0.82), port: new THREE.Vector3(0.04, 0.03, 0) };
  }
  { // Minigun
    const g = new THREE.Group(), hot = std(0x4b4d58, 0.3, 1, { emissive: new THREE.Color(0) });
    add(g, [tube(0.068, 0.24, 0, 0, 0.05), tube(0.08, 0.08, 0, 0, -0.1), tube(0.05, 0.05, 0, 0, 0.19), box(0.03, 0.05, 0.18, 0, 0.075, 0.05), tube(0.062, 0.1, -0.13, -0.06, 0.05)], black);
    add(g, [tube(0.074, 0.03, 0, 0, -0.62), box(0.022, 0.09, 0.022, -0.05, 0.13, 0.06), box(0.022, 0.09, 0.022, 0.05, 0.13, 0.06), box(0.13, 0.022, 0.03, 0, 0.18, 0.06)], steel);
    add(g, Array.from({ length: 9 }, (_, i) => tube(0.008, 0.06, -0.075 - i * 0.008, 0.045 - i * 0.006 - Math.abs(i - 4) * 0.004, -0.02 + i * 0.017)), brass);
    add(g, [box(0.004, 0.008, 0.2, 0.067, 0.03, 0.06), box(0.004, 0.008, 0.2, 0.067, -0.03, 0.06)], neon(0.3, 3.2, 5));
    add(g, [hand(0.04, -0.095, 0.14, 1), hand(-0.06, 0.15, 0.04, -1, null)], glove);
    const move = new THREE.Group(); g.add(move);
    add(move, [...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2; return tube(0.0145, 0.62, Math.cos(a) * 0.045, Math.sin(a) * 0.045, -0.42, 0.0145, 10); }), tube(0.062, 0.02, 0, 0, -0.36), tube(0.014, 0.56, 0, 0, -0.4)], hot);
    guns.minigun = { group: g, move, muzzle: new THREE.Vector3(0, 0.03, -0.78), port: new THREE.Vector3(0.08, 0, 0), heat: hot };
  }
  { // Sniper
    const g = new THREE.Group();
    add(g, [tube(0.016, 0.95, 0, 0.012, -0.6, 0.013), tube(0.027, 0.13, 0, 0.012, -1.1, 0.025, 8), box(0.05, 0.075, 0.42, 0, 0, 0), box(0.034, 0.1, 0.07, 0, -0.085, -0.04)], black);
    add(g, [tube(0.027, 0.24, 0, 0.095, 0), tube(0.036, 0.09, 0, 0.095, -0.15, 0.04), tube(0.032, 0.06, 0, 0.095, 0.14), box(0.02, 0.05, 0.03, 0, 0.055, -0.07), box(0.02, 0.05, 0.03, 0, 0.055, 0.07), box(0.045, 0.02, 0.4, 0, -0.03, -0.38)], steel);
    add(g, [box(0.04, 0.1, 0.24, 0, -0.03, 0.33), box(0.038, 0.11, 0.05, 0, -0.085, 0.13, -0.3), box(0.05, 0.13, 0.03, 0, -0.03, 0.46)], black);
    add(g, [tube(0.031, 0.004, 0, 0.095, -0.197)], neon(3.2, 0.9, 5));
    add(g, [box(0.004, 0.005, 0.32, -0.027, 0.015, 0)], neon(3, 0.7, 5));
    add(g, [hand(0.004, -0.09, 0.13, 1), hand(-0.005, -0.075, -0.36, -1)], glove);
    const move = new THREE.Group(); g.add(move); add(move, [tube(0.01, 0.12, 0.03, 0.02, 0.05), box(0.05, 0.012, 0.012, 0.055, 0.015, 0.09), tube(0.013, 0.025, 0.085, 0.012, 0.09)], steel);
    guns.sniper = { group: g, move, muzzle: new THREE.Vector3(0, 0.012, -1.2), port: new THREE.Vector3(0.04, 0.02, 0.02) };
  }
  for (const s of Object.values(guns)) { s.group.visible = false; root.add(s.group); }
  const muzzle = new THREE.Object3D(), port = new THREE.Object3D(); root.add(muzzle, port);

  const flashMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uA: { value: 0 }, uSeed: { value: 0 }, uC: { value: new THREE.Color(1, 0.55, 0.2) } },
    vertexShader: 'varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 q; uniform float uA, uSeed; uniform vec3 uC; void main(){ float r = length(q), a = atan(q.y, q.x); float spikes = .38 + .3 * pow(abs(sin(a * 2.5 + uSeed)), 5.) + .24 * pow(abs(sin(a * 4. - uSeed * 1.7)), 9.); float f = smoothstep(spikes, 0., r); gl_FragColor = vec4((uC * f * 7. + vec3(6.) * smoothstep(.2, 0., r)) * uA, 1.); }',
  });
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), flashMat); muzzle.add(flash);
  const tongue = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 1.1), flashMat); tongue.rotation.x = -Math.PI / 2; tongue.position.z = -0.42; muzzle.add(tongue);
  root.traverse(o => o.layers.set(NO_REFLECT));

  const REST: Record<GunId, THREE.Vector3> = { shotgun: new THREE.Vector3(0.19, -0.19, -0.5), minigun: new THREE.Vector3(0.25, -0.25, -0.52), sniper: new THREE.Vector3(0.19, -0.2, -0.42) };
  const kick = { z: 0, vz: 0, r: 0, vr: 0 }; let shown: GunId = 'shotgun', raise = 0, since = 9, bob = 0, swayX = 0, swayY = 0, lastYaw = 0, lastPitch = 0, spin = 0;
  const KICK: Record<GunId, [number, number, number]> = { shotgun: [3.4, 9, 1], minigun: [0.7, 0.9, 0.42], sniper: [4.6, 11, 1.25] };

  return {
    root, muzzle, port,
    update(game, events, dt, set, m) {
      for (const e of events) if (e.type === 'fired') {
        const [z, r, f] = KICK[e.gun]; kick.vz += z; kick.vr += r * (0.85 + Math.random() * 0.3); since = 0;
        flashMat.uniforms.uA.value = set.flashes ? 1 : 0.18; flashMat.uniforms.uSeed.value = Math.random() * 9; flash.scale.setScalar(f * (0.8 + Math.random() * 0.5)); tongue.scale.setScalar(f); flash.rotation.z = Math.random() * 6;
        flashMat.uniforms.uC.value.set(e.gun === 'sniper' ? 0xb070ff : 0xff8c38);
      } else if (e.type === 'switched') raise = 0;
      since += dt; raise = Math.min(1, raise + dt / 0.28);
      if (raise > 0.02 || shown === game.current) shown = game.current;
      flashMat.uniforms.uA.value *= Math.exp(-dt * 34); flash.visible = tongue.visible = flashMat.uniforms.uA.value > 0.01;
      // Damped springs for recoil, in small steps so slow frames stay stable.
      for (let i = 0; i < 4; i++) { const h = dt / 4; kick.vz += (-kick.z * 260 - kick.vz * 20) * h; kick.z += kick.vz * h; kick.vr += (-kick.r * 190 - kick.vr * 16) * h; kick.r += kick.vr * h; }
      if (dt > 0) { const k = Math.min(1, dt * 12); swayX += ((m.yaw - lastYaw) / dt * 0.011 - swayX) * k; swayY += ((m.pitch - lastPitch) / dt * 0.011 - swayY) * k; }
      lastYaw = m.yaw; lastPitch = m.pitch; swayX = Math.max(-0.07, Math.min(0.07, swayX)); swayY = Math.max(-0.05, Math.min(0.05, swayY));
      bob += dt * m.speed * 1.35;
      const w = game.guns[shown], spec = GUNS[shown], g = guns[shown], walk = Math.min(1, m.speed / 6);
      const reload = w.reloadLeft > 0 ? Math.sin(Math.PI * Math.min(1, w.reloadLeft / spec.reloadTime)) : 0, down = (1 - raise) ** 2;
      const scope = shown === 'sniper' ? m.scope : 0;
      for (const id in guns) guns[id as GunId].group.visible = id === shown && scope < 0.85;
      root.position.copy(REST[shown]); root.position.x += (0 - REST.sniper.x) * scope; root.position.y += 0.105 * scope;
      root.position.x += Math.cos(bob) * 0.009 * walk + swayX; root.position.y += -Math.abs(Math.sin(bob)) * 0.013 * walk - swayY - down * 0.35 - reload * 0.1;
      root.position.z += kick.z;
      root.rotation.set(kick.r * 0.1 - down * 0.9 - reload * 0.55 + swayY, swayX * 1.4 + reload * 0.35, reload * -0.5 + swayX * 1.8);
      if (shown === 'minigun') {
        spin += w.spin * dt * 34; g.move.rotation.z = spin; if (w.spin > 0.9) { root.position.x += (Math.random() - 0.5) * 0.004; root.position.y += (Math.random() - 0.5) * 0.004; }
        g.heat!.emissive.setRGB(2.8, 0.34, 0.03).multiplyScalar(Math.max(0, w.heat - 0.25) ** 1.6 * 1.6);
      } else if (shown === 'shotgun') { const p = since > 0.24 && since < 0.6 ? Math.sin((since - 0.24) / 0.36 * Math.PI) : 0; const pump = w.reloadLeft > 0 ? Math.max(0, Math.sin(w.reloadLeft * 16)) * 0.5 : p; g.move.position.z = pump * 0.13; }
      else { const p = since > 0.35 && since < 0.95 ? Math.sin((since - 0.35) / 0.6 * Math.PI) : 0; g.move.position.z = p * 0.09; g.move.rotation.z = p * 0.7; }
      muzzle.position.copy(g.muzzle); port.position.copy(g.port);
    },
  };
}
