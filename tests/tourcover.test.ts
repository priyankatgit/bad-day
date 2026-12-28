import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCover, POLE, turnTo, wayOver } from '../src/tour/cover';
import { overWorld, ahead, createFlight } from '../src/tour/fly';
import { placesFor, type V3 } from '../src/tour/map';
import { WORLDS } from '../src/tour/worlds';

const v = (a: V3) => new THREE.Vector3(...a), D = Math.PI / 180;
describe('the globe that lies over the ground at first', () => {
  it('stands exactly as it stood in free flight: the ground below, the Sun where the visit has it', () => {
    const sun: V3 = [0.6, 0, -0.8]; for (const w of Object.values(WORLDS)) { const o = overWorld(w.light.up, w.light.round, sun, 33), q = turnTo(o, 33), up = v(o.u).applyQuaternion(q), s = v(sun).applyQuaternion(q);
      expect(up.distanceTo(new THREE.Vector3(0, 1, 0)), w.id).toBeLessThan(1e-6); const a = w.light.up * D, r = w.light.round * D; expect(s.distanceTo(new THREE.Vector3(Math.sin(r) * Math.cos(a), Math.sin(a), -Math.cos(r) * Math.cos(a))), w.id).toBeLessThan(1e-5); expect(v(ahead(o.yaw, o.pitch)).applyQuaternion(q).y).toBeCloseTo(-Math.sin(33 * D), 5); }
  });
  it('rolls over Saturn until the rings stand in the sky as they do on its globe', () => {
    for (let a = 0; a < 6.3; a += 0.37) { const sun: V3 = [Math.cos(a), 0, Math.sin(a)], l = WORLDS.saturn.light, o = wayOver(l.up, l.round, sun, 33, POLE.saturn), q = turnTo(o, 33), s = v(sun).applyQuaternion(q), n = v(POLE.saturn!).normalize().applyQuaternion(q); expect(v(o.u).applyQuaternion(q).y).toBeCloseTo(1, 5); expect(Math.asin(s.y) / D).toBeCloseTo(l.up, 4); expect(Math.atan2(s.x, -s.z) / D).toBeCloseTo(l.round, 4); expect(Math.asin(n.y) / D).toBeCloseTo(24, 4); expect(Math.abs(Math.atan2(-n.x, n.z) / D)).toBeLessThan(75); }
  });
  it('goes home as it came', () => {
    const home = new THREE.Scene(), there = new THREE.Scene(), o = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(1, 4, 4), new THREE.ShaderMaterial()); o.add(ball); home.add(o); const u = () => ({ value: 0 }), own = { uSun: { value: new THREE.Vector3(1, 0, 0) }, uAt: { value: new THREE.Vector3() } }, slot = { uSlot: u(), uMid: u(), uSpan: u(), uSeen: { value: 1 }, uHalo: { value: 1 } }, cam = new THREE.PerspectiveCamera();
    const c = createCover({ o, r: 1, own, slot, home }, there, turnTo({ yaw: 1, pitch: -0.4 }, 33), 6e6); c.show(0.5, 2e6, 0, cam); expect(o.parent).toBe(there); expect(slot.uSeen.value).toBe(0.5); c.show(1, 1e5, 0, cam); expect(slot.uHalo.value).toBe(0); c.show(0.5, 2e6, 0, cam); expect(o.position.y).toBeCloseTo(-4 / 3, 5); expect(ball.material.transparent).toBe(true); c.show(0, 1e5, 0, cam); expect(o.visible).toBe(false);
    c.off(); c.off(); expect(o.parent).toBe(home); expect(o.visible).toBe(true); expect(ball.material.transparent).toBe(false); expect(own.uSun.value.toArray()).toEqual([1, 0, 0]); expect(slot.uSeen.value).toBe(1);
  });
  it('lets the film point the nose straight down, and brings it back softly', () => {
    const f = createFlight(placesFor('home', new Date('2026-12-28T12:00:00Z')), 'mars'); f.s.pitch = -1.9; f.step(1 / 60, { x: 0, y: 0, faster: false, slower: false }); expect(f.s.pitch).toBeLessThan(-1.88); for (let i = 0; i < 400; i++) f.step(1 / 60, { x: 0, y: 0, faster: false, slower: false }); expect(f.s.pitch).toBeGreaterThan(-1.4);
  });
});
