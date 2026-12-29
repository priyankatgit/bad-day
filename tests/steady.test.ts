import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { alive, beyond, density, follow, largest, limbAt, LIMBS, nudge, nudges, trail, type Sight } from '../src/render/steady';
import { lowest, slotAt, THIN } from '../src/tour/void';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), M = () => new THREE.Matrix4();
/** A lens that is always in the middle of its scene. eye: where it really is. */
const cam = (look: THREE.Vector3, fov = 50) => { const c = new THREE.PerspectiveCamera(fov, 1.6, 0.1, 5000); c.lookAt(look); c.updateMatrixWorld(); return c; };
const sight = (c: THREE.PerspectiveCamera, o: Partial<Sight>) => ({ p: c.projectionMatrix.clone(), w: c.matrixWorld.clone(), eye: V(0, 0, 0), turn: new THREE.Quaternion(), body: M(), ...o });
const same = (m: THREE.Matrix4, inNow: THREE.Vector3, now: THREE.PerspectiveCamera, was: THREE.PerspectiveCamera, inWas: THREE.Vector3) => { const v = new THREE.Vector4(...inNow.clone().applyMatrix4(now.matrixWorldInverse).toArray(), 1).applyMatrix4(m), s = inWas.clone().project(was); expect(v.x / v.w).toBeCloseTo(s.x, 5); expect(v.y / v.w).toBeCloseTo(s.y, 5); };

describe('the steady picture', () => {
  it('shifts each picture by less than a point, to a new place each time, evenly to all sides', () => {
    const l = Array.from({ length: 16 }, (_, i) => nudge(i)); expect(new Set(l.map(String)).size).toBe(16); for (const [x, y] of l) { expect(Math.abs(x)).toBeLessThanOrEqual(0.5); expect(Math.abs(y)).toBeLessThanOrEqual(0.5); }
    for (const k of [0, 1]) expect(Math.abs(l.reduce((s, v) => s + v[k], 0) / 16)).toBeLessThan(0.05); for (const [a, b] of [[-0.5, 0], [0, 0.5]]) for (const [c, d] of [[-0.5, 0], [0, 0.5]]) expect(l.filter(([x, y]) => x >= a && x < b && y >= c && y < d).length).toBeGreaterThanOrEqual(3);
  });
  it('takes more pictures into one the coarser they are', () => { expect(nudges(1)).toBe(8); expect(nudges(0.5)).toBe(32); expect(nudges(0.1)).toBeLessThanOrEqual(48); });
  it('finds where a stone on the ground was a picture ago, thousands of kilometres from where the world is counted from', () => {
    const a = cam(V(0.1, -0.2, -1)), b = cam(V(0.14, -0.18, -1), 52), ea = V(4.2e6, 81, -9.6e6), eb = V(4.2e6 + 1.4, 80.6, -9.6e6 - 2), stone = V(4.2e6 + 3, 78, -9.6e6 - 22), m = follow(sight(a, { eye: ea }), sight(b, { eye: eb }));
    same(m.world, stone.clone().sub(eb), b, a, stone.clone().sub(ea));
  });
  it('knows that a star does not move when the lens flies on', () => {
    const a = cam(V(0, 0, -1)), b = cam(V(0.05, 0.02, -1)), m = follow(sight(a, { eye: V(0, 0, 0) }), sight(b, { eye: V(30, 2, -50) })), star = V(0.1, 0.05, -1), v = star.clone().applyMatrix4(b.matrixWorldInverse), q = new THREE.Vector4(v.x, v.y, v.z, 0).applyMatrix4(m.world), s = star.clone().multiplyScalar(1000).project(a); expect(q.x / q.w).toBeCloseTo(s.x, 5); expect(q.y / q.w).toBeCloseTo(s.y, 5);
  });
  it('follows the ship, and a planet that comes nearer', () => {
    const a = cam(V(0, 0, -1)), b = cam(V(0.04, 0.01, -1)), ship = M().makeTranslation(1, -4, -20), ship2 = M().makeRotationY(0.05).setPosition(1.4, -4.1, -20.4), wing = V(4, 0.1, -0.4), was = sight(a, { body: ship }), now = sight(b, { body: ship2 }), m = follow(was, now);
    same(m.body, wing.clone().applyMatrix4(ship2), b, a, wing.clone().applyMatrix4(ship)); const spot = V(-3, 5, 20); same(trail(was, now, M().makeTranslation(10, 2, -90), M().makeTranslation(9, 2, -86)), spot.clone().add(V(9, 2, -86)), b, a, spot.clone().add(V(10, 2, -90)));
  });
  it('knows which part of somebody who walks a point belongs to, and leaves the ground beside the boot alone', () => {
    const part = (x: number, y: number, turn: number) => { const o = new THREE.Object3D(); o.position.set(x, y, 0); o.rotation.x = turn; o.updateMatrixWorld(); return o; }, chest = { o: part(0, 1, 0), a: V(0, 0, 0), b: V(0, 0.5, 0), r: 0.3 }, arm = { o: part(0.36, 1.4, 0.9), a: V(0, 0, 0), b: V(0, -0.6, 0), r: 0.08 }, boot = { o: part(0.1, 0, 0), a: V(0, 0.08, 0), b: V(0, 0.1, -0.1), r: 0.08 }, all = [chest, arm, boot];
    expect(limbAt(all, V(0, 1.2, 0.29))).toBe(0); expect(limbAt(all, V(0.36 + 0.07, 1.4, 0).add(V(0, -0.5 * Math.cos(0.9), -0.5 * Math.sin(0.9))))).toBe(1); expect(limbAt(all, V(0.1, 0.02, -0.05))).toBe(2); expect(limbAt(all, V(0.1, 0, 0.4))).toBe(-1); expect(limbAt(all, V(2, 1, 0))).toBe(-1); expect(limbAt([], V(0, 0, 0))).toBe(-1); expect(LIMBS).toBeGreaterThanOrEqual(13);
  });
  it('follows a planet that grows in the telescope and turns by itself', () => {
    const a = cam(V(0, 0, -1), 10), b = cam(V(0, 0, -1), 10), was = sight(a), now = sight(b), crater = V(0.3, 0.2, 0.93); const put = (x: number, y: number, r: number, turn: number) => M().compose(V(x, y, -10), new THREE.Quaternion().setFromAxisAngle(V(0.3, 1, 0).normalize(), turn), V(r, r, r)), before = put(0.01, 0, 0.5, 0.3), after = put(-0.01, 0.02, 0.51, 0.34); same(trail(was, now, before, after), crater.clone().applyMatrix4(after), b, a, crater.clone().applyMatrix4(before));
  });
  it('follows the Moon in front of you, not the Earth behind you, though the Earth is larger from there', () => {
    const c = new THREE.PerspectiveCamera(55, 1.78, 0.1, 1600); c.quaternion.set(-0.0909, -0.7453, -0.1213, 0.6493).normalize(); c.updateMatrixWorld(); const o = new THREE.Object3D(), earth = { o, at: V(-0.605, -0.63, 2.934), r: 1 }, moon = { o, at: V(1.508, -0.324, 0.27), r: 0.4586 }, half = 0.82, into = c.matrixWorldInverse;
    expect(earth.r / earth.at.length()).toBeGreaterThan(moon.r / moon.at.length()); expect(largest([earth, moon], into, half)).toEqual([moon]);
  });
  it('follows a moon and its planet at the same time, the largest first, and no more than three', () => {
    const c = cam(V(0, 0, -1), 55), o = new THREE.Object3D(), io = { o, at: V(0.4, 0, -2), r: 0.43 }, jupiter = { o, at: V(-4, 1, -14), r: 4.2 }, europa = { o, at: V(1, 1, -9), r: 0.4 }, far = { o, at: V(2, 0, -60), r: 0.5 }; expect(largest([far, europa, jupiter, io], c.matrixWorldInverse, 0.82)).toEqual([jupiter, io, europa]);
    /* Low over a world its middle lies behind the lens, and its edge fills the picture. */ const low = { o, at: V(0, -1.02, 0.1), r: 1 }; expect(largest([low], c.matrixWorldInverse, 0.82)).toEqual([low]);
  });
  it('never takes the slice of depth that a far world is given for a distance', () => {
    const c = new THREE.PerspectiveCamera(55, 1.78, 0.1, 1600), e = c.projectionMatrix.elements, away = (n: number) => beyond(e[10], e[14], n); for (const n of [1, 14, 24]) for (let i = 0; i < n; i++) expect(away(slotAt(i))).toBeGreaterThan(away(lowest(n))); expect(away(slotAt(23))).toBeLessThan(160);
    /* All of them lie well behind the ship, and in front of the stars. */ expect(away(lowest(24))).toBeGreaterThan(80); expect(slotAt(0) + THIN).toBeLessThan(0.99999); for (let i = 1; i < 24; i++) expect(slotAt(i - 1) - slotAt(i)).toBeGreaterThan(2 * THIN);
  });
  it('follows it all when the whole sky turns, as it does beside the station', () => {
    const a = cam(V(0, 0, -1)), b = cam(V(0.02, 0, -1)), F = new THREE.Quaternion().setFromAxisAngle(V(0.2, 1, 0).normalize(), 0.4), G = new THREE.Quaternion().setFromAxisAngle(V(0.2, 1, 0).normalize(), 0.41), bolt = V(3, 1, -12), ea = V(0, 0, 1), eb = V(0.1, 0, 0.9), m = follow(sight(a, { turn: F, eye: ea }), sight(b, { turn: G, eye: eb }));
    same(m.world, bolt.clone().sub(eb).applyQuaternion(G), b, a, bolt.clone().sub(ea).applyQuaternion(F));
  });
  it('follows the stars when a night passes in a minute, while the hill stands still', () => {
    const a = cam(V(0, 0.4, -1)), b = cam(V(0.03, 0.41, -1)), pole = V(0, 0.4, -1).normalize(), F = new THREE.Quaternion().setFromAxisAngle(pole, 1.2), G = new THREE.Quaternion().setFromAxisAngle(pole, 1.21), star = V(0.2, 0.5, -1), rock = V(2, 0, -9), m = follow(sight(a, { sky: F }), sight(b, { sky: G }));
    const v = star.clone().applyQuaternion(G).applyMatrix4(b.matrixWorldInverse), q = new THREE.Vector4(v.x, v.y, v.z, 0).applyMatrix4(m.sky), s = star.clone().applyQuaternion(F).multiplyScalar(1000).project(a); expect(q.x / q.w).toBeCloseTo(s.x, 5); expect(q.y / q.w).toBeCloseTo(s.y, 5); same(m.world, rock, b, a, rock);
  });
  it('fills the points of a sharp phone, and asks no more of a weak chip than it can give', () => {
    const phone = density(390, 844, 3, 'phone'); expect(phone.fine).toBe(2.5); expect(phone.start).toBeGreaterThanOrEqual(1.5); expect(phone.least).toBeGreaterThanOrEqual(1);
    const weak = density(1920, 1080, 1, 'weak'); expect(weak.fine).toBe(1); expect(weak.start).toBeLessThan(0.8); expect(weak.least).toBeGreaterThanOrEqual(0.5);
    /* A graphics card draws every point of the screen, on a wall of a screen too, and hardly gives way. */ for (const [w, h, d] of [[1920, 1080, 1], [2560, 1440, 1], [3840, 2160, 1], [1536, 864, 2.5]]) { const card = density(w, h, d, 'card'); expect(card.fine).toBeCloseTo(Math.min(d, 2), 5); expect(card.start).toBe(card.fine); /* If it must give way, then never below what fills a full HD screen. */ expect(w * h * card.least ** 2).toBeGreaterThan(Math.min(2.5e6, 0.7 * w * h * card.fine ** 2)); expect(card.least).toBeLessThan(card.start); } expect(density(3840, 2160, 1, 'card').least).toBeLessThan(0.65);
    const strong = density(1920, 1080, 1, 'strong'); expect(strong).toMatchObject({ fine: 1, start: 1 }); const wall = density(3840, 2160, 1, 'weak'); expect(3840 * 2160 * wall.fine ** 2).toBeLessThan(2.5e6); expect(density(1536, 864, 1.25, 'weak').fine).toBeCloseTo(1.25, 5);
    for (const d of [phone, weak, strong, wall]) { expect(d.least).toBeLessThan(d.start); expect(d.start).toBeLessThanOrEqual(d.fine); }
  });
});
describe('what moves on its own', () => {
  it('keeps the colours as they were and only takes away from the fourth channel', () => {
    const glow = alive(new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending })), snow = alive(new THREE.ShaderMaterial({ transparent: true })); for (const m of [glow, snow]) { expect(m.blending).toBe(THREE.CustomBlending); expect(m.blendSrc).toBe(THREE.SrcAlphaFactor); expect(m.blendSrcAlpha).toBe(THREE.ZeroFactor); expect(m.blendDstAlpha).toBe(THREE.OneMinusSrcAlphaFactor); }
    expect(glow.blendDst).toBe(THREE.OneFactor); expect(snow.blendDst).toBe(THREE.OneMinusSrcAlphaFactor);
  });
});
