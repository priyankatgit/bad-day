import * as THREE from 'three';
import { STAIR, tread } from './aboard';
import { F, made } from './detail';
import { angleAtHeight, onSheet, onSkin, skinAt, type Corner } from './hull';
import { block, box, join, pipe, rod, spare, tiny, V, type Part } from './parts';
import { DOOR, SPLIT } from './skin';

/**
 * The way in. The door is cut in two: its upper half swings up like a small roof, its lower half falls open and carries a staircase in three parts that slide out of each other.
 * The steps hang in the frame so that they always lie flat, as on the stairs of an airliner, and the hand rails rise with them.
 */
const PIVOT = { x: 2.46, y: 1.93, z: STAIR.z }, /** How far the lower half turns, from standing in the wall to lying on its slope. */ LEAN = Math.PI / 2 + Math.atan2(STAIR.rise, STAIR.run), C = Math.cos(LEAN), Q = Math.sin(LEAN), GAP = Math.hypot(STAIR.rise, STAIR.run), HIGH = 0.92;
/** A place of the open staircase, seen from the frame that turns. */
const inFrame = (x: number, y: number): [number, number] => [(x - PIVOT.x) * C - (y - PIVOT.y) * Q, (x - PIVOT.x) * Q + (y - PIVOT.y) * C];
const [X, Y1] = inFrame(tread(1).x, tread(1).y), /** Which steps belong to which part, and from where to where each part reaches along the slope. */ PARTS = [{ from: 1, to: 4, a: 0.05, b: 1.4, z: 0.5 }, { from: 5, to: 7, a: 1.3, b: 2.42, z: 0.478 }, { from: 8, to: 10, a: 2.32, b: 3.46, z: 0.456 }] as const;
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** One half of the door: the skin outside, a lining inside, and the edge between them. */
function half(y0: number, y1: number, fine: boolean): { skin: THREE.BufferGeometry; inner: Part[] } {
  const at = (z: number, y: number): Corner => [z, angleAtHeight(z, y)], c = [at(DOOR.z0 + 0.012, y0 + 0.012), at(DOOR.z1 - 0.012, y0 + 0.012), at(DOOR.z1 - 0.012, y1 - 0.008), at(DOOR.z0 + 0.012, y1 - 0.008)] as const, n = fine ? 8 : 5, out = onSkin(c, 1, 0.004, n, 0.13), low = onSkin(c, 1, -0.05, n, 0.13), g = low.shape.toNonIndexed(), p = g.attributes.position, m = g.attributes.normal, t = V(), q = V();
  for (let i = 0; i < p.count; i += 3) { t.fromBufferAttribute(p, i + 1); q.fromBufferAttribute(p, i + 2); p.setXYZ(i + 1, q.x, q.y, q.z); p.setXYZ(i + 2, t.x, t.y, t.z); t.fromBufferAttribute(m, i + 1); q.fromBufferAttribute(m, i + 2); m.setXYZ(i + 1, q.x, q.y, q.z); m.setXYZ(i + 2, t.x, t.y, t.z); } for (let i = 0; i < m.count; i++) m.setXYZ(i, -m.getX(i), -m.getY(i), -m.getZ(i));
  const v: number[] = []; for (let i = 0; i + 1 < out.rim.length; i++) { const a = out.rim[i], b = out.rim[i + 1], d = low.rim[i], e = low.rim[i + 1]; v.push(a.x, a.y, a.z, d.x, d.y, d.z, b.x, b.y, b.z, b.x, b.y, b.z, d.x, d.y, d.z, e.x, e.y, e.z); } const edge = new THREE.BufferGeometry(); edge.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); edge.computeVertexNormals();
  const back = edge.clone(), w = back.attributes.position; for (let i = 0; i < w.count; i += 3) { t.fromBufferAttribute(w, i + 1); q.fromBufferAttribute(w, i + 2); w.setXYZ(i + 1, q.x, q.y, q.z); w.setXYZ(i + 2, t.x, t.y, t.z); } back.computeVertexNormals();
  return { skin: out.shape, inner: [made(g, F.plates, 0.75), made(edge, F.dull, 0.8), made(back, F.dull, 0.8)] };
}
/** Where each point of the door lies on the painted sheet, so that the door carries on the skin round it. */
function sheetOf(g: THREE.BufferGeometry): THREE.BufferAttribute { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const z = p.getZ(i); uv.set(onSheet(z, angleAtHeight(z, p.getY(i)), 1), i * 2); } return new THREE.BufferAttribute(uv, 2); }

/** skin: what the ship is painted with. metal: what its machine parts are made of. */
export function createStairs(skin: THREE.Material, metal: THREE.Material, fine: boolean) {
  const root = new THREE.Group(), low = new THREE.Group(), high = new THREE.Group(), top = V(skinAt(STAIR.z, angleAtHeight(STAIR.z, DOOR.y1), 1).x, DOOR.y1, STAIR.z); low.position.set(PIVOT.x, PIVOT.y, PIVOT.z); high.position.copy(top); root.add(low, high);
  const add = <T extends THREE.Mesh>(to: THREE.Object3D, x: T): T => { x.frustumCulled = false; x.castShadow = x.receiveShadow = true; x.layers.enable(5); to.add(x); return x; }, solid = (to: THREE.Object3D, l: Part[]) => { const x = add(to, new THREE.Mesh(join(l), metal)); spare(x); return x; };
  { const a = half(DOOR.y0, SPLIT, fine), b = half(SPLIT, DOOR.y1, fine); for (const [h, to, x, y] of [[a, low, PIVOT.x, PIVOT.y], [b, high, top.x, top.y]] as const) { h.skin.setAttribute('uv', sheetOf(h.skin)); add(to, new THREE.Mesh(h.skin.translate(-x, -y, -STAIR.z), skin)); solid(to, h.inner.map(g => g.translate(-x, -y, -STAIR.z))); } }
  // The arms it hangs on, and two struts that push the upper half up.
  solid(low, [-0.46, 0.46].flatMap(z => [made(rod([0, 0, z - 0.05], [0, 0, z + 0.05], 0.045, 0.045, 16), F.steel, 0.7), made(pipe([[0, 0, z], [0.03, 0.1, z], [0.04, 0.24, z], [-0.02, 0.36, z]], 0.028, 8), F.dull, 0.7)]));
  // Three frames that slide out of each other, each a little narrower than the one before.
  const frames = PARTS.map((p, i) => { const g = new THREE.Group(), L = p.b - p.a, l: Part[] = []; low.add(g); for (const s of [-1, 1]) { l.push(made(block(0.17, L, 0.02, 0.012).translate(X + 0.03, (p.a + p.b) / 2, s * p.z), F.plates, 0.85), made(box(0.018, L - 0.03, 0.045, X + 0.112, (p.a + p.b) / 2, s * (p.z - 0.014)), F.steel, 0.8), made(box(0.018, L - 0.03, 0.045, X - 0.052, (p.a + p.b) / 2, s * (p.z - 0.014)), F.steel, 0.95)); for (let k = p.from; k <= p.to; k++) l.push(tiny(made(rod([X + 0.012, Y1 + (k - 1) * GAP, s * (p.z - 0.004)], [X + 0.012, Y1 + (k - 1) * GAP, s * (p.z + 0.018)], 0.026, 0.024, 14), F.chrome))); if (i === 2) l.push(made(rod([X + 0.06, p.b - 0.03, s * p.z - 0.035], [X + 0.06, p.b - 0.03, s * p.z + 0.035], 0.075, 0.075, 22), F.rubber, 0.9), made(rod([X + 0.06, p.b - 0.03, s * p.z - 0.04], [X + 0.06, p.b - 0.03, s * p.z + 0.04], 0.03, 0.03, 14), F.steel, 0.9)); } l.push(made(rod([X + 0.06, p.b - 0.05, -p.z], [X + 0.06, p.b - 0.05, p.z], 0.02, 0.02, 10), F.dull, 0.6)); solid(g, l); return g; });
  // The steps. Every one has a rough top, a yellow edge and a line of light under its nose, so that you find it in the dark.
  const plank = join([made(block(0.284, 0.03, 0.88, 0.007).translate(0, -0.015, 0), F.plates, 0.9), ...Array.from({ length: 6 }, (_, i) => made(box(0.014, 0.005, 0.8, -0.115 + i * 0.036, 0.002, 0), F.rubber, 0.9)), made(box(0.036, 0.006, 0.84, 0.118, 0.0025, 0), F.yellow, 0.95), made(box(0.008, 0.01, 0.78, 0.141, -0.022, 0), F.warm), ...[-1, 1].map(s => made(block(0.2, 0.05, 0.012, 0.005).translate(0, -0.03, s * 0.438), F.steel, 0.8))], true), planks = add(low, new THREE.InstancedMesh(plank, metal, STAIR.n)), posts = add(low, new THREE.InstancedMesh(join([made(rod([0, 0, 0], [0, HIGH, 0], 0.016, 0.014, fine ? 12 : 8), F.steel), made(rod([0, -0.03, 0], [0, 0.05, 0], 0.026, 0.024, 12), F.dull, 0.8), made(new THREE.SphereGeometry(0.024, 12, 9).translate(0, HIGH, 0), F.steel)], true), metal, PARTS.length * 4));
  const rails = PARTS.map((p, i) => { const g = new THREE.Group(); frames[i].add(g); solid(g, [-1, 1].flatMap(s => { const z = s * (p.z + 0.012), a = p.a + (i ? -0.02 : 0.14), end: [number, number, number][] = i === 2 ? [[X, p.b - 0.1, z], [X + 0.05, p.b + 0.02, z], [X + 0.18, p.b + 0.05, z], [X + 0.27, p.b - 0.02, z]] : [[X, p.b - 0.04, z]]; return [made(pipe([[X, a, z], [X, (a + p.b) / 2, z], ...end], 0.021, fine ? 12 : 8), F.white, 0.95), ...(i === 2 ? [made(rod([X, p.b - 0.52, z], [X, p.b - 0.14, z], 0.0225, 0.0225, 12), F.yellow)] : [])]; })); return g; });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = V(), one = V(1, 1, 1), axis = V(0, 0, 1); let last = -1, was = -1;
  return { root,
    /** door: 0 shut, 1 open. down: 0 the staircase stays folded in the door, as out in space, 1 it slides out. */
    set(door: number, down: number) {
      if (door === last && down === was) return; last = door; was = down; low.rotation.z = -LEAN * step(0, 0.78, door) * (0.72 + 0.28 * down); high.rotation.z = 1.32 * step(0, 0.55, door); const out = step(0.42, 0.92, door) * down, up = step(0.58, 1, door) * down;
      const slide = PARTS.map((_, i) => -(1 - out) * 3 * GAP * i); frames.forEach((f, i) => { f.position.y = slide[i]; }); const flat = Math.PI / 2 + (LEAN - Math.PI / 2) * up, turn = Math.PI + (LEAN - Math.PI) * up, dx = -Math.sin(turn) * HIGH, dy = Math.cos(turn) * HIGH; rails.forEach(r => { r.position.set(dx, dy, 0); r.visible = up > 0.02; });
      q.setFromAxisAngle(axis, flat); PARTS.forEach((p, i) => { for (let k = p.from; k <= p.to; k++) planks.setMatrixAt(k - 1, m.compose(at.set(X, Y1 + (k - 1) * GAP + slide[i], 0), q, one)); }); q.setFromAxisAngle(axis, turn); PARTS.forEach((p, i) => { [-1, 1].forEach((s, a) => [0.3, 0.88].forEach((t, b) => posts.setMatrixAt(i * 4 + a * 2 + b, m.compose(at.set(X, p.a + (p.b - p.a) * t + slide[i], s * (p.z + 0.012)), q, one)))); }); planks.instanceMatrix.needsUpdate = posts.instanceMatrix.needsUpdate = true; posts.visible = up > 0.02;
    } };
}
export type Stairs = ReturnType<typeof createStairs>;
