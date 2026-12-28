import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createGlide, GLIDE, poseOf } from '../src/tour/glide';

const turn = (x: number, y: number, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
/** Two places with their own axes: the ship stands a little differently in each, and the first lens is still swinging. */
const first = () => { const cam = new THREE.PerspectiveCamera(56), ship = new THREE.Object3D(), rest = turn(-0.6, 2); cam.quaternion.copy(rest).multiply(turn(0.05, -0.12)); ship.position.set(0, -5.5, -25).applyQuaternion(cam.quaternion); ship.quaternion.copy(rest); return { cam, ship, rest }; };
const second = () => { const cam = new THREE.PerspectiveCamera(52), ship = new THREE.Object3D(), rest = turn(-0.64, 0); cam.position.set(3, 900, -7); cam.quaternion.copy(rest); ship.position.set(0, -4.9, -21).applyQuaternion(rest).add(cam.position); ship.quaternion.copy(turn(-0.3, 0)); return { cam, ship, rest }; };
const step = (g: ReturnType<typeof createGlide>, b: ReturnType<typeof second>) => { g.lens(1 / 60, b.cam); g.ship(b.cam, b.ship); };
const off = (a: ReturnType<typeof poseOf>, b: ReturnType<typeof poseOf>) => Math.max(a.at.distanceTo(b.at), a.turn.angleTo(b.turn), a.off.angleTo(b.off), Math.abs(a.fov - b.fov));

describe('the ship from one place to the next', () => {
  it('stands in the first picture exactly as in the last one', () => { const a = first(), b = second(), g = createGlide(), pose = poseOf(a.cam, a.ship, a.rest); g.start(pose); step(g, b); expect(off(poseOf(b.cam, b.ship, b.rest), pose)).toBeLessThan(1e-5); });
  it('ends exactly where the new place wants it, and then lets go', () => { const a = first(), g = createGlide(); g.start(poseOf(a.cam, a.ship, a.rest)); let b = second(); for (let i = 0; i < GLIDE * 60 + 3; i++) { b = second(); step(g, b); } const c = second(); expect(g.on).toBe(false); expect(off(poseOf(b.cam, b.ship, b.rest), poseOf(c.cam, c.ship, c.rest))).toBeLessThan(1e-6); });
  it('never jumps on the way', () => { const a = first(), g = createGlide(); let was = poseOf(a.cam, a.ship, a.rest), most = 0; g.start(was); for (let i = 0; i < GLIDE * 60 + 3; i++) { const b = second(); step(g, b); const now = poseOf(b.cam, b.ship, b.rest); most = Math.max(most, off(was, now)); was = now; } expect(most).toBeLessThan(0.08); });
});
