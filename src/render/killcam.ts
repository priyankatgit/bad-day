import * as THREE from 'three';
import type { GameEvent } from '../sim/game';
import { NO_REFLECT } from './scene';

const LAUNCH = 0.34, CHASE = 1.0, ARRIVE = 0.3;
export const IMPACT = LAUNCH + CHASE + ARRIVE;
export const KILLCAM_SECONDS = 2.5;
const NEAR = 3.2, LAST = 2.6;
const ease = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/** Distance the bullet has travelled: crawls out of the gun, rushes across, then crawls into the target. */
export function bulletAt(t: number, distance: number): number {
  if (t < LAUNCH) return 1.2 + (NEAR - 1.2) * (t / LAUNCH);
  if (t < LAUNCH + CHASE) return NEAR + (distance - LAST - NEAR) * ease((t - LAUNCH) / CHASE);
  return distance - LAST * (1 - clamp01((t - LAUNCH - CHASE) / ARRIVE));
}

type LongKill = Extract<GameEvent, { type: 'longKill' }>;

export function createKillcam(scene: THREE.Scene, env: THREE.Texture) {
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  const bullet = new THREE.Group(); group.add(bullet);
  const lathe = new THREE.LatheGeometry([[0, 0.13], [0.006, 0.122], [0.014, 0.1], [0.022, 0.066], [0.0255, 0.03], [0.026, 0], [0.026, -0.07], [0.022, -0.09], [0, -0.09]].map(([x, y]) => new THREE.Vector2(x, y)), 28); lathe.rotateX(Math.PI / 2);
  bullet.add(new THREE.Mesh(lathe, new THREE.MeshStandardMaterial({ color: 0xc87a3a, metalness: 1, roughness: 0.18, envMap: env, envMapIntensity: 3, side: THREE.DoubleSide })));
  const grooves = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0035, 0.002, 0.055), new THREE.MeshStandardMaterial({ color: 0x3a1c0c, metalness: 1, roughness: 0.4 }), 8), m = new THREE.Matrix4();
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; m.compose(new THREE.Vector3(Math.cos(a) * 0.026, Math.sin(a) * 0.026, -0.035), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, a + Math.PI / 2)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.3, 0))), new THREE.Vector3(1, 1, 1)); grooves.setMatrixAt(i, m); }
  bullet.add(grooves);
  // Cone of pressed air at the tip, and the disturbed trail behind.
  const air = (open: number, len: number, z: number, color: THREE.Color, power: number) => {
    const g = new THREE.CylinderGeometry(open, 0.012, len, 40, 1, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, z);
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uC: { value: color } }, vertexShader: 'varying vec2 u; varying vec3 n, e; void main(){ u = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -mv.xyz; gl_Position = projectionMatrix * mv; }', fragmentShader: `varying vec2 u; varying vec3 n, e; uniform float uT; uniform vec3 uC; void main(){ float r = 1. - abs(dot(normalize(n), normalize(e))); float w = .6 + .4 * sin(u.y * 46. - uT * 30. + sin(u.x * 25.) * 1.4); gl_FragColor = vec4(uC * pow(r, 2.) * w * pow(1. - u.y, 1.4) * ${power.toFixed(2)}, 1.); }` });
    const mesh = new THREE.Mesh(g, mat); group.add(mesh); return mat;
  };
  const airs = [air(0.34, 0.55, -0.14, new THREE.Color(0.75, 0.7, 1.3), 1.5), air(0.12, 2.6, -1.36, new THREE.Color(1.6, 0.6, 2.4), 1.2)];
  const rings = Array.from({ length: 10 }, () => { const r = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.1, 2.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); r.visible = false; scene.add(r); return { r, born: -9 }; });
  const lamp = new THREE.PointLight(0xffc9a0, 0, 5, 1.5); group.add(lamp); lamp.position.set(0.5, 0.5, 0.6);
  group.traverse(o => o.layers.set(NO_REFLECT)); lamp.layers.set(0);

  const dir = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), start = new THREE.Vector3(), pos = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  let shot: LongKill | null = null, t = 0, lastRing = 0, hitDone = false;
  const cam = {
    get active() { return shot !== null; },
    get time() { return t; },
    /** How the world looks while the bullet flies, to prepare for it: its little lamp changes the light on everything. */
    pose() { group.visible = true; return () => { group.visible = !!shot; }; },
    start(k: LongKill) {
      shot = k; t = 0; hitDone = false; lastRing = NEAR;
      start.set(k.from.x, k.from.y - 0.06, k.from.z); dir.set(k.pos.x, k.pos.y, k.pos.z).sub(start).normalize();
      side.crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(); up.crossVectors(side, dir).normalize();
      group.quaternion.setFromUnitVectors(Z, dir); group.visible = true; bullet.visible = true; for (const r of rings) r.r.visible = false;
    },
    stop() { shot = null; group.visible = false; for (const r of rings) r.r.visible = false; },
    /** Moves the camera. Returns how fast the world should run, and whether the bullet lands in this frame. */
    update(dt: number, camera: THREE.PerspectiveCamera): { scale: number; impact: boolean; fx: { shift: number; blur: number; bars: number } } {
      const k = shot!; t += dt;
      const full = start.distanceTo(a.set(k.pos.x, k.pos.y, k.pos.z)), d = bulletAt(Math.min(t, IMPACT), full), impact = !hitDone && t >= IMPACT; if (impact) hitDone = true;
      pos.copy(start).addScaledVector(dir, d); group.position.copy(pos); bullet.rotation.z = t * 34; for (const m2 of airs) m2.uniforms.uT.value = t; lamp.intensity = 5;
      const chase = clamp01((t - LAUNCH) / CHASE), arrive = clamp01((t - LAUNCH - CHASE) / ARRIVE), after = Math.max(0, t - IMPACT);
      while (d - lastRing > full / 14 && !hitDone) { lastRing += full / 14; const r = rings[Math.round(lastRing) % rings.length]; r.born = t; r.r.visible = true; r.r.position.copy(start).addScaledVector(dir, lastRing); r.r.quaternion.copy(group.quaternion); }
      for (const r of rings) { const age = t - r.born; if (age > 0.7) r.r.visible = false; r.r.scale.setScalar(0.06 + age * 1.5); (r.r.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.5 - age * 0.75); }

      // Beside the bullet, then swinging behind it, then out to the side to watch it land.
      const swing = ease(clamp01(chase * 1.5)), out = ease(clamp01((chase - 0.72) / 0.28 * 0.45 + arrive * 0.55));
      eye.copy(pos).addScaledVector(side, 0.36 * (1 - swing) + 0.1).addScaledVector(up, 0.05 + 0.07 * swing).addScaledVector(dir, 0.16 - 0.72 * swing);
      look.copy(pos).addScaledVector(dir, 0.03 + swing * 5);
      const h = a.set(k.pos.x, k.pos.y, k.pos.z), angle = k.boss ? -1.2 + after * 0.2 : -0.55 + after * 0.42, /** The giant's whole face has to fit. */ wide = k.boss ? 34 : 2.5;
      b.copy(h).addScaledVector(side, Math.cos(angle) * wide).addScaledVector(dir, Math.sin(angle) * wide + after * 0.5); b.y = h.y + (0.22 - after * 0.25) * (k.boss ? 14 : 1);
      eye.lerp(b, out); look.lerp(h.clone().addScaledVector(dir, 0.35), out);
      camera.position.copy(eye); camera.lookAt(look); camera.rotateZ((1 - out) * 0.16 * swing - 0.07 * out);
      camera.fov = 48 + 32 * Math.sin(chase * Math.PI) - 4 * out - after * 5; camera.updateProjectionMatrix();
      bullet.visible = !hitDone; group.visible = !hitDone;
      if (t >= KILLCAM_SECONDS) cam.stop();
      return { scale: hitDone ? 0.05 + 0.18 * clamp01(after / 0.8) ** 2 : 0.012, impact, fx: { shift: 0.25 + Math.max(0, 1 - after * 5) * (hitDone ? 1.6 : 0), blur: Math.sin(chase * Math.PI) ** 2 * 1.1 + (hitDone ? Math.max(0, 0.5 - after * 3) : 0), bars: Math.min(1, t * 6, (KILLCAM_SECONDS - t) * 7) } };
    },
  };
  return cam;
}
