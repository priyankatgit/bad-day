import * as THREE from 'three';
import { createGlide, poseOf, type Pose } from './glide';
import type { Kit } from './visit';

export interface Ride { /** Where the ship looks. */ face: THREE.Quaternion; bank: number; push: number; v: number; leap: number; heat: number; lookX: number; lookY: number; view: boolean; /** The ship has arrived: the lens steps back, and the world is the star of the picture. */ there?: boolean }
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** In space the lens hangs behind the ship and follows a little late. V sits you in the pilot's seat. The lens stays at 0: everything else moves. */
export function createChase(kit: Kit, scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
  const { ship } = kit, lag = new THREE.Quaternion(), q = new THREE.Quaternion(), e = new THREE.Euler(), a = V(), at = V(); let seat = false, sit = 0, back = 0, step = 0, swingX = 0, swingY = 0, first = true; const glide = createGlide(), rest = new THREE.Quaternion();
  return { get seat() { return seat; }, set seat(v: boolean) { seat = v; }, /** from: how the ship stood in the picture before this one. */ board(from: Pose | null = null) { scene.add(ship.root); ship.root.scale.setScalar(1); first = true; glide.start(from); }, pose: (): Pose => poseOf(cam, ship.root, rest),
    frame(dt: number, t: number, o: Ride) {
      const { face, push } = o; if (o.view) seat = !seat; sit += ((seat ? 1 : 0) - sit) * Math.min(1, dt * 5); if (seat && sit > 0.985) sit = 1; if (first) { lag.copy(face); first = false; } lag.slerp(face, 1 - Math.exp(-dt * 2.6));
      const calm = 1 - Math.min(1, dt * (seat ? 0.8 : 0.35)); swingX = (swingX - o.lookX) * calm; swingY = Math.max(-1.2, Math.min(1.2, (swingY - o.lookY) * calm)); if (seat) swingX = Math.max(-1.3, Math.min(1.3, swingX)); q.setFromEuler(e.set((seat ? 0 : -0.06 - 0.035 * back) - swingY * (seat ? -1 : 1) - o.bank * 0.24, swingX + o.bank * 0.1, 0, 'YXZ')); cam.quaternion.copy(lag).slerp(face, sit).multiply(q);
      if (kit.shake() > 0) { const s = (push * 0.12 + o.heat * 0.9 + o.leap * 0.8) * kit.shake() * 0.0035; cam.quaternion.multiply(q.setFromEuler(e.set(Math.sin(t * 43) * s, Math.sin(t * 51.7) * s, Math.sin(t * 37) * s))); }
      step += ((o.there ? 1 : 0) - step) * Math.min(1, dt * 0.9); back += (step - back) * Math.min(1, dt * 1.4); const thin = 1 + 0.85 * Math.max(0, 1 - cam.aspect); /* A phone held upright sees less to the sides. */ at.set(-7.5 * back * Math.min(1, cam.aspect), (-4.9 - 0.8 * push - 5.6 * back) * thin, (-21 - 5 * push - 13 * back) * thin).applyQuaternion(cam.quaternion); a.copy(ship.seat.position).applyQuaternion(face).negate(); at.lerp(a, sit); ship.root.position.copy(at); ship.root.quaternion.copy(face); ship.seat.visible = sit > 0.97; rest.copy(face).multiply(q.setFromEuler(e.set(sit > 0.5 ? 0 : -0.06, 0, 0)));
      cam.position.set(0, 0, 0); cam.fov = 52 + (seat ? 14 : 0) + 20 * S(8, 60, o.v); glide.lens(dt, cam); glide.ship(cam, ship.root); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      Object.assign(ship.s, { legs: 0, door: 0, tilt: 0, lift: 0, push: push * 0.8, lamps: 0, thin: 1 }); ship.u.uHeat.value = o.heat * 0.55; ship.u.uFlow.value.set(0, -1, 0); ship.u.uLit.value = 0.6; /* Loose things swing back when the ship pushes, and float when it does not. */ ship.told.pull.set(0, 0, push > 0.04 ? push * 3.2 : 0).applyQuaternion(face); ship.update(dt, t);
    } };
}
