import * as THREE from 'three';
import { createBlackHole } from '../cinema/blackhole';
import { createNebula } from '../cinema/nebula';
import { createWormhole } from '../cinema/space';
import type { Post } from '../render/post';
import { createChase } from './chase';
import type { Hands, Kit } from './visit';

const S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, hold = (v: number, m: number) => Math.min(m, Math.max(-m, v));
export interface Wonder {
  scene: THREE.Scene; cam: THREE.PerspectiveCamera; seat: boolean; read: { line: string; rush: number; /** The way through is over. */ done: boolean; fall: number };
  board(): void; frame(dt: number, k: Hands, height: number): void; dispose(): void;
}
const wipe = (s: THREE.Scene, keep: THREE.Object3D) => { if (keep.parent === s) keep.removeFromParent(); s.traverse(o => { const m = o as THREE.Mesh; if (!m.geometry) return; m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) { const u = (q as THREE.ShaderMaterial).uniforms; if (u) for (const x of Object.values(u)) { const t = x.value as THREE.Texture | null; if (t?.isTexture && !t.userData.stays) t.dispose(); } q.dispose(); } }); };
/** The ship in front of a lens, steered softly. What the wonder looks like is drawn behind it. */
function sail(kit: Kit, scene: THREE.Scene, far = 1600) {
  const cam = new THREE.PerspectiveCamera(52, 1.78, 0.1, far), chase = createChase(kit, scene, cam), face = new THREE.Quaternion(), e = new THREE.Euler(); let yaw = 0, pitch = 0, lean = 0;
  return { cam, chase, face, get yaw() { return yaw; }, get pitch() { return pitch; }, get lean() { return lean; }, steer(dt: number, t: number, k: Hands, o: { wide: number; high: number; yaw: number; pitch: number; push: number; v: number; leap: number; heat: number; roll?: number }) { const j = Math.min(1, dt * 1.6); yaw += (o.yaw + k.x * o.wide - yaw) * j; pitch += (o.pitch + k.y * o.high - pitch) * j; lean += (k.x - lean) * Math.min(1, dt * 2.2); face.setFromEuler(e.set(pitch, -yaw, -lean * 0.6 + (o.roll ?? 0), 'YXZ')); chase.frame(dt, t, { face, bank: 0, push: o.push, v: o.v, leap: o.leap, heat: o.heat, lookX: k.lookX, lookY: k.lookY, view: k.view }); } };
}
/** The tunnel between two places that are far apart. seconds: how long the way is. */
export function createWorm(post: Post, kit: Kit, seconds = 13): Wonder {
  const w = createWormhole(), { cam, chase, steer } = sail(kit, w.scene), read = { line: '', rush: 0, done: false, fall: 0 }, lamp = new THREE.DirectionalLight(0x9fc0ff, 1.6), back = new THREE.HemisphereLight(0x8090c0, 0x402010, 0.7); lamp.position.set(-0.4, 0.8, -1); w.scene.add(lamp, back); let t = 0;
  return { scene: w.scene, cam, read, get seat() { return chase.seat; }, board: chase.board, frame(dt, k) { t += dt; const n = Math.min(1, t / seconds); w.u.uTime.value = t; w.u.uIn.value = 0.13 + 0.87 * n; w.u.uAspect.value = cam.aspect; steer(dt, t, k, { wide: 0.35, high: 0.24, yaw: Math.sin(t * 0.7) * 0.12, pitch: Math.cos(t * 0.55) * 0.08, push: 0.8, v: 14 + 26 * n, leap: 0.5, heat: 0 }); lamp.intensity = 1.2 + 0.9 * Math.sin(t * 2.7) * Math.sin(t * 1.9); read.rush = S(0, 0.2, n); read.line = t < 5.5 ? 'Nobody has ever found one of these. We imagined it.' : ''; read.done = n >= 1; post.fx.blur = kit.shake() * (0.12 + 0.3 * S(0.8, 1, n)); post.fx.shift = 0.1; post.fx.flash = 0; if (post.melt > 0) post.melt = Math.max(0, post.melt - dt / 1.6); }, dispose() { wipe(w.scene, kit.ship.root); } };
}
/** Towers of gas where stars are born. You drift between them as long as you like. */
export function createPillars(r: THREE.WebGLRenderer, post: Post, kit: Kit): Wonder {
  const n = createNebula(r), world = new THREE.Group(), K = 34; for (const c of [...n.scene.children]) { world.add(c); c.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) { m.depthTest = true; m.depthWrite = false; } o.frustumCulled = false; }); } world.scale.setScalar(K); n.scene.add(world);
  const { cam, chase, steer } = sail(kit, n.scene, 20000), read = { line: '', rush: 0, done: false, fall: 0 }, warm = new THREE.DirectionalLight(0xffc890, 1.5), cool = new THREE.HemisphereLight(0x5fb0c8, 0x50220e, 0.55); warm.position.set(0.2, 1, -0.5); n.scene.add(warm, cool); let t = 0, x = 3.4, y = -3.2, z = 27, vx = 0, vy = 0;
  return { scene: n.scene, cam, read, get seat() { return chase.seat; }, board: chase.board, frame(dt, k) { t += dt; vx += (k.x * 1.5 - vx + (Math.abs(k.x) < 0.1 ? Math.sin(t * 0.11 + 2.4) * 0.35 : 0)) * Math.min(1, dt); vy += (k.y * 1.1 - vy + (Math.abs(k.y) < 0.1 ? 0.22 * Math.cos(t * 0.09) : 0)) * Math.min(1, dt); x = hold(x + vx * dt, 6.5); y = Math.max(-5, Math.min(6, y + vy * dt)); z += (10.5 - z) * Math.min(1, dt * 0.055); n.update(Math.min(t, 40)); world.position.set(-x * K, -y * K, -z * K); const look = Math.atan2(-x * 0.55, z + 10), rise = Math.atan2(1.6 - y * 0.6, z + 12);
    steer(dt, t, k, { wide: 0.12, high: 0.1, yaw: look, pitch: rise, push: 0.3, v: 2, leap: 0, heat: 0 }); read.line = t > 3 && t < 9 ? 'Each tower is about four light-years tall.' : t > 13 && t < 20 ? 'Inside them, gas falls together and lights up. New suns.' : t > 25 && t < 32 ? 'The light you see left here 7,000 years ago.' : ''; post.fx.blur = 0; post.fx.shift = 0.04; post.fx.flash = 0; if (post.melt > 0) post.melt = Math.max(0, post.melt - dt / 1.6); }, dispose() { wipe(n.scene, kit.ship.root); } };
}
/** A black hole to circle, and to fall into. */
export function createHole(r: THREE.WebGLRenderer, post: Post, kit: Kit): Wonder {
  const h = createBlackHole(r, new THREE.Texture()); h.scene.children.filter(c => (c as THREE.Light).isLight).forEach(c => c.removeFromParent()); const { cam, chase, steer } = sail(kit, h.scene), read = { line: '', rush: 0, done: false, fall: 0 }, eye = new THREE.PerspectiveCamera(), hot = new THREE.DirectionalLight(0xffa860, 2.6), dim = new THREE.HemisphereLight(0x5a4030, 0x101420, 0.4), look = new THREE.Object3D(); h.scene.add(hot, dim); let t = 0, a = -0.6, up = 0.2, R = 30, fall = -1, from = 9;
  return { scene: h.scene, cam, read, get seat() { return chase.seat; }, board: chase.board, frame(dt, k) {
    t += dt; if (k.go && fall < 0 && t > 6) { fall = 0; from = R; } if (fall >= 0) fall += dt / 11; const f = Math.min(1, Math.max(0, fall)); R += ((8.2 - k.y * 3.4) - R) * Math.min(1, dt * (t < 14 ? 0.22 : 0.6)); if (fall >= 0) R = from + (1.02 - from) * S(0, 1, f) ** 1.15; a += dt * (0.05 + 0.26 / Math.max(1, R - 1) ** 0.7 + k.x * 0.1); up += (0.16 + 0.1 * Math.sin(t * 0.13) - f * 0.09 - up) * Math.min(1, dt * 0.4);
    // The ship flies round it, and looks a little ahead of it. While it falls it turns to face it.
    look.position.set(Math.sin(a) * Math.cos(up) * R, Math.sin(up) * R, Math.cos(a) * Math.cos(up) * R); look.up.set(0.12, 1, 0); eye.position.copy(look.position); look.lookAt(0, 0, 0); look.rotateY(Math.PI); const side = (1 - S(0, 0.3, f)) * (1 - S(26, 12, R) * 0) * 0.34 * S(24, 10, R); steer(dt, t, k, { wide: 0.18, high: 0.12, yaw: -side, pitch: 0.05 * (1 - f), push: 0.45 + f * 0.5, v: 4 + f * 40, leap: f * 0.5, heat: f * f * 0.35, roll: side * 0.9 });
    eye.fov = cam.fov; eye.aspect = cam.aspect; eye.quaternion.copy(look.quaternion).multiply(cam.quaternion); h.update(eye, t * (1 + 1.2 * f), 0); hot.position.set(0, 0, 0).sub(look.position).normalize().applyQuaternion(look.quaternion.clone().invert()); hot.position.y += 0.18; hot.intensity = 2.6 * S(30, 9, R) * (1 - S(0.75, 1, f)) + 0.35;
    read.fall = f; read.rush = f; read.done = fall >= 1; read.line = fall >= 0 ? (f < 0.35 ? 'Time slows down here. Outside, years go by.' : f < 0.75 ? 'Past this edge, not even light comes back.' : '') : t > 4 && t < 10 ? 'The black part is not a thing. It is where light stops coming back.' : t > 16 && t < 23 ? 'The glow is gas, torn apart and hotter than any star.' : t > 30 && t < 37 ? 'One ring, seen over and under: the hole bends its light round.' : '';
    post.fx.blur = kit.shake() * f * 0.55; post.fx.shift = 0.04 + f * 0.4; post.fx.flash = 0; post.fx.fade = S(0.86, 1, f); if (post.melt > 0) post.melt = Math.max(0, post.melt - dt / 1.6); }, dispose() { post.fx.fade = 0; wipe(h.scene, kit.ship.root); } };
}
