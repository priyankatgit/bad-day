import * as THREE from 'three';
import { isSupported, type GameEvent } from '../sim/game';
import type { CreatureKind } from '../data/creatures';
import type { GunId } from '../data/guns';
import type { Settings } from '../ui/settings';
import { NO_REFLECT } from './scene';
import { blob } from './geo';
import { partGeometry } from './creatureView';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

interface Bit { pos: THREE.Vector3; vel: THREE.Vector3; rot: THREE.Quaternion; spin: THREE.Vector3; size: number; life: number; full: number; /** Part of a rope of blood that pulls apart: metres a second. */ rope: number }
/** Fixed pool of moving bits. When full, the oldest is reused. */
export class Pool {
  mesh: THREE.InstancedMesh; bits: Bit[]; next = 0;
  private m = new THREE.Matrix4(); private s = new THREE.Vector3(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private up = new THREE.Vector3(0, 0, 1); private d = new THREE.Vector3();
  constructor(scene: THREE.Scene, geo: THREE.BufferGeometry, mat: THREE.Material, readonly max: number, readonly o: { gravity: number; bounce: number; stretch: number; drag: number; rest?: number; onFloor?: (b: Bit) => void }) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.layers.set(NO_REFLECT); scene.add(this.mesh);
    this.bits = Array.from({ length: max }, (_, i) => { this.mesh.setMatrixAt(i, HIDE); this.mesh.setColorAt(i, new THREE.Color(1, 1, 1)); return { pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Quaternion(), spin: new THREE.Vector3(), size: 0, life: 0, full: 1, rope: 0 }; });
  }
  add(pos: THREE.Vector3, vel: THREE.Vector3, size: number, life: number, color: THREE.Color): Bit {
    const i = this.next++ % this.max, b = this.bits[i];
    b.pos.copy(pos); b.vel.copy(vel); b.size = size; b.rope = 0; b.life = b.full = life; b.spin.set(rand(-12, 12), rand(-12, 12), rand(-12, 12)); b.rot.random();
    this.mesh.setColorAt(i, color); this.mesh.instanceColor!.needsUpdate = true; return b;
  }
  update(dt: number) {
    for (let i = 0; i < this.max; i++) {
      const b = this.bits[i]; if (b.life <= 0) continue;
      b.life -= dt; if (b.life <= 0) { this.mesh.setMatrixAt(i, HIDE); continue; }
      b.vel.y -= this.o.gravity * dt; b.vel.multiplyScalar(Math.exp(-this.o.drag * dt)); b.pos.addScaledVector(b.vel, dt);
      const low = 0.02 + (this.o.rest ?? 0) * b.size; if (b.pos.y < low && b.pos.y > low - 1 && b.vel.y < 0 && isSupported(b.pos.x, b.pos.z)) {
        if (this.o.onFloor) { this.o.onFloor(b); b.life = 0; this.mesh.setMatrixAt(i, HIDE); continue; }
        b.pos.y = low; b.vel.y *= -this.o.bounce; b.vel.x *= 0.6; b.vel.z *= 0.6; b.spin.multiplyScalar(0.5);
      }
      const k = b.size * Math.min(1, b.life / b.full * 3), v = b.vel.length();
      if (this.o.stretch) { if (b.rope) this.d.copy(b.spin); else this.d.copy(b.vel).divideScalar(v || 1); this.q.setFromUnitVectors(this.up, this.d); if (b.rope) { const l = k * 1.3 + b.rope * 0.62 * Math.min(b.full - b.life, 0.24), w = k * Math.sqrt(k * 3 / (l + k * 1.7)); this.s.set(w, w, l); } else this.s.set(k, k, k * (1 + v * this.o.stretch)); }
      else { this.e.set(b.spin.x * dt, b.spin.y * dt, b.spin.z * dt); b.rot.multiply(this.q.setFromEuler(this.e)); this.q.copy(b.rot); this.s.setScalar(k); }
      this.mesh.setMatrixAt(i, this.m.compose(b.pos, this.q, this.s));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

function puffTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!;
  for (let i = 0; i < 26; i++) { const a = Math.random() * 7, r = Math.random() * 30, s = rand(14, 32), px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r; const g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  return new THREE.CanvasTexture(c);
}
function splatTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!; x.fillStyle = '#fff';
  for (let k = 0; k < 4; k++) {
    const cx = 128 + (k % 2) * 256, cy = 128 + (k >> 1) * 256, dot = (px: number, py: number, r: number) => { x.beginPath(); x.arc(cx + px, cy + py, r, 0, 7); x.fill(); };
    for (let i = 0; i < 12; i++) { const a = Math.random() * 7, r = rand(0, 28); dot(Math.cos(a) * r, Math.sin(a) * r, rand(16, 34)); }
    for (let i = 0; i < 20; i++) { const a = Math.random() * 7, len = rand(45, 112), w = rand(2, 7); for (let t = 0.2; t < 1; t += 0.03) dot(Math.cos(a) * len * t, Math.sin(a) * len * t, w * (1.25 - t)); dot(Math.cos(a) * len, Math.sin(a) * len, w * rand(0.7, 1.5)); }
  }
  return new THREE.CanvasTexture(c);
}

const RED = new THREE.Color(0.2, 0.0016, 0.004), SPARK = new THREE.Color(6, 2.6, 0.7), ICE = new THREE.Color(0.8, 4, 5), GORE: Record<CreatureKind, THREE.Color> = {
  splitter: new THREE.Color(0x4a1a22), splitterling: new THREE.Color(0x4a1a22), screamer: new THREE.Color(0x16323a), stalker: new THREE.Color(0x9a8f88) };

export function createEffects(scene: THREE.Scene) {
  const splatN = 150, splatGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), splatCell = new THREE.InstancedBufferAttribute(new Float32Array(splatN * 2), 2), splatAge = new THREE.InstancedBufferAttribute(new Float32Array(splatN).fill(1), 1);
  splatGeo.setAttribute('aCell', splatCell); splatGeo.setAttribute('aAge', splatAge);
  const splats = new THREE.InstancedMesh(splatGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { uMap: { value: splatTexture() } },
    vertexShader: 'attribute vec2 aCell; attribute float aAge; varying vec2 vU; varying float vA; varying vec3 vW; void main(){ vU = (uv + aCell) * .5; vA = aAge; vec4 w = instanceMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform sampler2D uMap; varying vec2 vU; varying float vA; varying vec3 vW; void main(){ float m = texture2D(uMap, vU).a; float e = texture2D(uMap, vU + vec2(.004)).a; if (m * vA < .1) discard; vec3 v = normalize(cameraPosition - vW); float gl = pow(1. - v.y, 3.) * .35 + max(0., m - e) * .5; gl_FragColor = vec4(vec3(.085,.0012,.003) + gl * vec3(.34,.1,.19), m * vA * .93); }',
  }), splatN);
  splats.frustumCulled = false; splats.layers.set(NO_REFLECT); scene.add(splats);
  let splatNext = 0; const sm = new THREE.Matrix4(), sq = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), tv = new THREE.Vector3(), tv2 = new THREE.Vector3(), sv = new THREE.Vector3();
  const splat = (x: number, z: number, size: number) => {
    const i = splatNext++ % splatN; sq.setFromAxisAngle(Y, Math.random() * 7); splats.setMatrixAt(i, sm.compose(tv2.set(x, 0.012 + (i % 40) * 0.0004, z), sq, sv.set(size, 1, size)));
    splatCell.setXY(i, Math.random() < 0.5 ? 0 : 1, Math.random() < 0.5 ? 0 : 1); splatCell.needsUpdate = splats.instanceMatrix.needsUpdate = true; splatAge.setX(i, 1); splatAge.needsUpdate = true;
  };

  const wet = new THREE.MeshStandardMaterial({ roughness: 0.15, metalness: 0.1, emissive: 0x1c0001 });
  const blood = new Pool(scene, new THREE.IcosahedronGeometry(1, 1), wet, 900, { gravity: 15, bounce: 0, stretch: 0.22, drag: 0.6, onFloor: b => { if (Math.random() < 0.22) splat(b.pos.x, b.pos.z, Math.min(0.75, b.size * rand(16, 38))); } });
  const gore = new Pool(scene, blob(v => v.multiplyScalar(1 + 0.35 * Math.sin(v.x * 6 + v.y * 5) * Math.cos(v.z * 5)), 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.3, emissive: 0x160003 }), 160, { gravity: 18, bounce: 0.32, stretch: 0, drag: 0.2 });
  const sparks = new Pool(scene, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 260, { gravity: 13, bounce: 0.4, stretch: 0.5, drag: 1.2 });
  const torn = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, emissive: 0x2a0206 }), part = (g: THREE.BufferGeometry, n: number, rest: number) => new Pool(scene, g, torn, n, { gravity: 17, bounce: 0.28, stretch: 0, drag: 0.15, rest });
  const parts = { halfLeft: part(partGeometry.halfLeft(), 14, 0.3), halfRight: part(partGeometry.halfRight(), 14, 0.3), leg: part(partGeometry.leg(), 40, 0.08), screamerHead: part(partGeometry.screamerHead(), 3, 0.3), stalkerHead: part(partGeometry.stalkerHead(), 6, 0.15) };
  const PART_TINT = new THREE.Color(1.5, 0.75, 0.75);
  /** Heavy hits rip the creature into recognisable pieces. */
  const tear = (kind: CreatureKind, pos: THREE.Vector3, dir: THREE.Vector3, power: number) => {
    const s = kind === 'splitterling' ? 0.46 : 1, side = new THREE.Vector3(-dir.z, 0, dir.x), fling = (p: Pool, out: number, size: number) => p.add(tv2.copy(pos).addScaledVector(side, out * 0.25), tv.set(dir.x * power * rand(0.6, 1.2) + side.x * out * 3, rand(2.5, 5.5), dir.z * power * rand(0.6, 1.2) + side.z * out * 3), size, rand(5, 8), PART_TINT);
    if (kind === 'splitter' || kind === 'splitterling') { fling(parts.halfLeft, -1, s); fling(parts.halfRight, 1, s); }
    else fling(kind === 'screamer' ? parts.screamerHead : parts.stalkerHead, 0.2, 1).vel.y += 3;
    for (let i = 0; i < (s < 1 ? 1 : 4); i++) fling(parts.leg, rand(-1.4, 1.4), s);
  };
  const shells = new Pool(scene, new THREE.CylinderGeometry(0.5, 0.5, 2.4, 8), new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.8, emissive: 0x221100 }), 70, { gravity: 16, bounce: 0.4, stretch: 0, drag: 0 });

  const puffN = 90, puffPos = new THREE.BufferAttribute(new Float32Array(puffN * 3).fill(-999), 3), puffInfo = new THREE.BufferAttribute(new Float32Array(puffN * 4), 4), puffCol = new THREE.BufferAttribute(new Float32Array(puffN * 3), 3);
  const puffGeo = new THREE.BufferGeometry(); puffGeo.setAttribute('position', puffPos); puffGeo.setAttribute('aInfo', puffInfo); puffGeo.setAttribute('aCol', puffCol);
  const puffs = new THREE.Points(puffGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uMap: { value: puffTexture() }, uH: { value: 600 } },
    vertexShader: 'attribute vec4 aInfo; attribute vec3 aCol; uniform float uH; varying vec4 vI; varying vec3 vC; void main(){ vI = aInfo; vC = aCol; vec4 mv = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(700., aInfo.y * uH / max(.1, -mv.z)); }',
    fragmentShader: 'uniform sampler2D uMap; varying vec4 vI; varying vec3 vC; void main(){ vec2 p = gl_PointCoord - .5; float c = cos(vI.z), s = sin(vI.z); p = mat2(c, -s, s, c) * p + .5; float a = texture2D(uMap, p).a * vI.x; if (a < .005) discard; gl_FragColor = vec4(vC, a); }',
  })); puffs.frustumCulled = false; puffs.layers.set(NO_REFLECT); scene.add(puffs);
  const puffState = Array.from({ length: puffN }, () => ({ v: new THREE.Vector3(), life: 0, full: 1, size: 1, alpha: 1 })); let puffNext = 0;
  const puff = (p: THREE.Vector3, v: THREE.Vector3, size: number, life: number, alpha: number, r: number, g: number, b: number) => {
    const i = puffNext++ % puffN, s = puffState[i]; s.v.copy(v); s.life = s.full = life; s.size = size; s.alpha = alpha; puffPos.setXYZ(i, p.x, p.y, p.z); puffInfo.setXYZW(i, alpha, size, Math.random() * 7, 0); puffCol.setXYZ(i, r, g, b); puffCol.needsUpdate = true;
  };

  const tracerN = 60, tracerGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5);
  const tracers = new THREE.InstancedMesh(tracerGeo, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), tracerN); tracers.frustumCulled = false; scene.add(tracers);
  const tracerState = Array.from({ length: tracerN }, (_, i) => { tracers.setMatrixAt(i, HIDE); tracers.setColorAt(i, new THREE.Color(1, 1, 1)); return { a: new THREE.Vector3(), d: new THREE.Vector3(), len: 0, t: 0, speed: 0, w: 0, tail: 0 }; }); let tracerNext = 0;

  const ringMat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 3.4, 2.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const rings = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 40), ringMat()); m.visible = false; m.layers.set(NO_REFLECT); scene.add(m); return { m, t: 1 }; }); let ringNext = 0;

  /** power 1 is a normal hit. */
  const spray = (pos: THREE.Vector3, dir: THREE.Vector3, power: number, set: Settings) => {
    if (set.blood === 'off') { for (let i = 0; i < 6 * power; i++) sparks.add(pos, tv.set(rand(-1, 1), rand(-0.4, 1.2), rand(-1, 1)).multiplyScalar(rand(2, 7)), 0.02, rand(0.2, 0.5), ICE); return; }
    const much = set.blood === 'reduced' ? 0.25 : 1, n = Math.ceil(16 * power * much), ropes = Math.ceil(2.2 * power * much);
    // Fine drops everywhere.
    for (let i = 0; i < n; i++) {
      const back = Math.random() < 0.25 ? -0.45 : 1, f = rand(2, 11) * back * (0.7 + power * 0.18);
      blood.add(pos, tv.set(dir.x * f + rand(-2, 2), dir.y * f + rand(-0.6, 3.6), dir.z * f + rand(-2, 2)), (0.0035 + 0.012 * Math.random() ** 3) * (1 + power * 0.06), rand(0.6, 1.5), RED);
    }
    // And ropes that leave together, thin out and tear into beads.
    for (let i = 0; i < ropes; i++) {
      const back = Math.random() < 0.3 ? -0.5 : 1, f = rand(3, 8.5) * back * (0.75 + power * 0.12), w = rand(0.01, 0.021) * (1 + power * 0.04), life = rand(0.8, 1.5); tv2.set(dir.x * f + rand(-2.4, 2.4), dir.y * f + rand(0.2, 4), dir.z * f + rand(-2.4, 2.4)); const links = 9, fast = tv2.length(), pull = fast * 0.62 / links;
      for (let j = 0; j < links; j++) { const k = 1 - 0.62 * j / links + rand(-0.012, 0.012), b = blood.add(pos, tv.copy(tv2).multiplyScalar(k), w * (0.55 + 0.75 * Math.sin(Math.PI * (0.15 + 0.8 * j / links))) * rand(0.7, 1.25), life, RED); b.rope = pull; /* A bead lies along its rope. */ b.spin.copy(tv2).divideScalar(fast); }
    }
    for (let i = 0; i < (much < 1 ? 1 : 3); i++) puff(pos, tv.set(dir.x * (0.8 + i * 1.5) + rand(-0.5, 0.5), 0.3 + rand(0, 0.7), dir.z * (0.8 + i * 1.5) + rand(-0.5, 0.5)), 0.34 + power * 0.1 + i * 0.12, 0.38 + i * 0.1, much < 1 ? 0.25 : 0.55, 0.13, 0.002, 0.005);
  };

  return {
    spray, splat, tear,
    /** Blood by the bucket, for a thing as big as a house. soft: how gently it pours. */
    gush(pos: THREE.Vector3, dir: THREE.Vector3, k: number, set: Settings, soft = 1) {
      if (set.blood === 'off') { for (let i = 0; i < 10 * k; i++) sparks.add(pos, tv.copy(dir).multiplyScalar(rand(2, 12)).add(tv2.set(rand(-6, 6), rand(-3, 7), rand(-6, 6))), rand(0.04, 0.1), rand(0.4, 1), ICE); return; }
      const much = set.blood === 'reduced' ? 0.25 : 1, wide = 0.5 + k * 0.3; for (let i = 0; i < Math.ceil(12 * k * much); i++) { const b = blood.add(tv2.copy(pos).add(tv.set(rand(-wide, wide), rand(-wide, wide), 0)), tv.copy(dir).multiplyScalar(rand(3, 15) / soft), 0.035 + 0.13 * Math.random() ** 2.5, rand(1.4, 2.8), RED); b.vel.x += rand(-4, 4) / soft; b.vel.y += rand(-1, 6) / soft; b.vel.z += rand(-3, 3) / soft; }
      for (let i = 0; i < Math.ceil(2 * k * much); i++) { const v = new THREE.Vector3().copy(dir).multiplyScalar(rand(5, 14) / soft).add(tv.set(rand(-4, 4), rand(0, 6), rand(-3, 3)).divideScalar(soft)), fast = v.length(), w = rand(0.07, 0.15), life = rand(1.4, 2.4); for (let j = 0; j < 9; j++) { const b = blood.add(pos, tv.copy(v).multiplyScalar(1 - 0.6 * j / 9), w * (0.5 + 0.8 * Math.sin(Math.PI * (0.15 + 0.8 * j / 9))), life, RED); b.rope = fast * 0.6 / 9; b.spin.copy(v).divideScalar(fast); } }
      for (let i = 0; i < (much < 1 ? 1 : 2); i++) puff(tv2.copy(pos).addScaledVector(dir, 0.6 + i), tv.copy(dir).multiplyScalar(rand(1, 4)), 1.3 + k * 0.7, 0.45 + k * 0.08, 0.5 * much + 0.1, 0.15, 0.003, 0.006);
    },
    /** A shot that only scars its armour. */
    chip(pos: THREE.Vector3, dir: THREE.Vector3) { for (let i = 0; i < 7; i++) sparks.add(pos, tv.copy(dir).multiplyScalar(rand(3, 14)).add(tv2.set(rand(-7, 7), rand(-3, 8), rand(-5, 5))), rand(0.03, 0.075), rand(0.25, 0.7), SPARK); puff(pos, tv.copy(dir).multiplyScalar(2), 1.5, 0.7, 0.3, 0.09, 0.08, 0.1); },
    burst(pos: THREE.Vector3, dir: THREE.Vector3, kind: CreatureKind, power: number, set: Settings) {
      spray(pos, dir, power, set);
      if (set.blood === 'off') return;
      const n = Math.ceil((kind === 'splitterling' ? 4 : 10) * (set.blood === 'reduced' ? 0.4 : 1));
      for (let i = 0; i < n; i++) { const f = rand(1, 6); gore.add(tv2.copy(pos).add(tv.set(rand(-0.3, 0.3), rand(-0.4, 0.4), rand(-0.3, 0.3))), tv.set(dir.x * f + rand(-3, 3), rand(1.5, 6.5), dir.z * f + rand(-3, 3)), rand(0.04, kind === 'splitterling' ? 0.08 : 0.15), rand(3, 6), i % 3 ? GORE[kind] : RED); }
      if (isSupported(pos.x, pos.z) && pos.y > -0.5) { splat(pos.x, pos.z, rand(1.3, 2) * (kind === 'splitterling' ? 0.55 : 1)); splat(pos.x + dir.x * 1.4, pos.z + dir.z * 1.4, rand(0.9, 1.7) * (kind === 'splitterling' ? 0.5 : 1)); }
    },
    drip(pos: THREE.Vector3, n: number, dt: number, set: Settings) { if (set.blood === 'full' && Math.random() < dt * 1.6 * Math.min(4, n)) blood.add(tv2.copy(pos).add(tv.set(rand(-0.3, 0.3), rand(0.6, 1), rand(-0.3, 0.3))), tv.set(0, -0.5, 0), 0.013, 1, RED); },
    events(events: GameEvent[], muzzle: THREE.Vector3, port: THREE.Vector3, right: THREE.Vector3, set: Settings) {
      for (const e of events) {
        if (e.type === 'fired') {
          if (e.gun !== 'railgun') for (const end of e.ends) {
            const to = new THREE.Vector3(end.pos.x, end.pos.y, end.pos.z), i = tracerNext++ % tracerN, s = tracerState[i]; s.a.copy(muzzle); s.d.copy(to).sub(muzzle); s.len = s.d.length(); s.d.normalize(); s.t = 0;
            [s.speed, s.w, s.tail] = e.gun === 'sniper' ? [900, 0.035, 60] : e.gun === 'minigun' ? [260, 0.016, 7] : [230, 0.01, 4];
            tracers.setColorAt(i, e.gun === 'sniper' ? tint.setRGB(3, 1.2, 6) : e.gun === 'minigun' ? tint.setRGB(6, 2.6, 0.5).multiplyScalar(e.ends.length > 1 ? 1 : 1.3) : tint.setRGB(4, 2, 0.8)); tracers.instanceColor!.needsUpdate = true;
            if (end.surface === 'floor' || end.surface === 'cover') { for (let k = 0; k < (e.gun === 'sniper' ? 16 : 4); k++) sparks.add(to, tv.set(rand(-3, 3) - s.d.x * 2, rand(1, 6), rand(-3, 3) - s.d.z * 2), rand(0.008, 0.016), rand(0.15, 0.5), SPARK); if (Math.random() < 0.35) puff(to, tv.set(0, 0.8, 0), 0.5, 0.6, 0.22, 0.3, 0.3, 0.36); }
          }
          if (!BARREL.has(e.gun)) continue;
          shells.add(port, tv.copy(right).multiplyScalar(rand(1.8, 2.8)).add(tv2.set(rand(-0.3, 0.3), rand(1.8, 2.8), rand(-0.3, 0.3))), e.gun === 'shotgun' ? 0.02 : e.gun === 'sniper' ? 0.015 : 0.009, 2.5, e.gun === 'shotgun' ? SHELL_RED : SHELL_BRASS);
          if (e.gun !== 'minigun') for (let k = 0; k < 4; k++) puff(tv2.copy(muzzle).addScaledVector(tracerState[(tracerNext - 1) % tracerN].d, k * 0.18), tv.copy(tracerState[(tracerNext - 1) % tracerN].d).multiplyScalar(rand(0.5, 2)).add(new THREE.Vector3(0, 0.35, 0)), rand(0.25, 0.5), rand(0.4, 0.9), 0.13, 0.5, 0.45, 0.55);
        } else if (e.type === 'hit') spray(tv2.set(e.pos.x, e.pos.y, e.pos.z).clone(), new THREE.Vector3(e.dir.x, e.dir.y, e.dir.z), (HIT[e.gun] ?? 0.55) * (e.weak ? 1.7 : 1), set);
        else if (e.type === 'killed' && e.gun === 'blackhole') spray(new THREE.Vector3(e.pos.x, e.pos.y + 0.8, e.pos.z), new THREE.Vector3(e.dir.x, e.dir.y, e.dir.z), 2.4, set);
        else if (e.type === 'killed' && !e.fell) { if (set.blood !== 'off') tear(e.kind, new THREE.Vector3(e.pos.x, e.pos.y + (e.kind === 'splitterling' ? 0.35 : e.kind === 'splitter' ? 0.9 : 1.6), e.pos.z), new THREE.Vector3(e.dir.x, 0, e.dir.z).normalize(), e.gun ? THROW[e.gun] ?? 8 : 8); this.burst(new THREE.Vector3(e.pos.x, e.pos.y + (e.kind === 'splitterling' ? 0.35 : 1), e.pos.z), new THREE.Vector3(e.dir.x, e.dir.y, e.dir.z), e.kind, e.gun === 'minigun' ? 2 : 3.2, set); }
        else if (e.type === 'scream') for (let k = 0; k < 3; k++) { const r = rings[ringNext++ % rings.length]; r.t = -k * 0.14; r.m.position.set(e.pos.x, e.pos.y + 2, e.pos.z); }
        else if (e.type === 'playerHit') splat(e.from.x, e.from.z, 0.6);
      }
    },
    update(dt: number, camera: THREE.PerspectiveCamera, height: number, holes: { pos: { x: number; y: number; z: number }; age: number }[] = []) {
      // Blood and pieces fall into a black hole too.
      for (const h of holes) for (const p of [blood, gore, ...Object.values(parts)]) for (const b of p.bits) {
        if (b.life <= 0) continue; const x = h.pos.x - b.pos.x, y = h.pos.y - b.pos.y, z = h.pos.z - b.pos.z, d = Math.hypot(x, y, z); if (d > 13) continue; if (d < 0.8) { b.life = 1e-6; continue; }
        const a = (30 + 160 / (1 + d)) * dt / d; b.vel.x += (x - z * 0.5) * a; b.vel.y += y * a + 14 * dt; b.vel.z += (z + x * 0.5) * a; b.vel.multiplyScalar(Math.exp(-dt * 3)); b.life = Math.max(b.life, 0.2);
      }
      for (const p of [blood, gore, sparks, shells, ...Object.values(parts)]) p.update(dt);
      (puffs.material as THREE.ShaderMaterial).uniforms.uH.value = height / (2 * Math.tan(camera.fov * Math.PI / 360));
      puffState.forEach((s, i) => { if (s.life <= 0) return; s.life -= dt; const k = Math.max(0, s.life / s.full); s.v.multiplyScalar(Math.exp(-dt * 2.5)); puffPos.setXYZ(i, puffPos.getX(i) + s.v.x * dt, puffPos.getY(i) + s.v.y * dt, puffPos.getZ(i) + s.v.z * dt); puffInfo.setX(i, k * k * s.alpha); puffInfo.setY(i, s.size * (1 + (1 - k) * 2.4)); });
      puffPos.needsUpdate = puffInfo.needsUpdate = true;
      tracerState.forEach((s, i) => { if (!s.len) return; s.t += dt * s.speed; const head = Math.min(s.len, s.t + s.tail * 0.4), tail = Math.max(0, s.t - s.tail); if (tail >= s.len) { s.len = 0; tracers.setMatrixAt(i, HIDE); return; } sq.setFromUnitVectors(tv.set(0, 0, 1), s.d); tracers.setMatrixAt(i, sm.compose(tv2.copy(s.a).addScaledVector(s.d, tail), sq, sv.set(s.w, s.w, Math.max(0.01, head - tail)))); }); tracers.instanceMatrix.needsUpdate = true;
      for (const r of rings) { r.t += dt * 0.9; r.m.visible = r.t > 0 && r.t < 1; if (r.m.visible) { r.m.lookAt(camera.position); r.m.scale.setScalar(0.5 + r.t * 9); (r.m.material as THREE.MeshBasicMaterial).opacity = (1 - r.t) ** 2; } }
    },
    /** Slowly fades old splashes at a new wave. */
    wash() { for (let i = 0; i < splatN; i++) splatAge.setX(i, splatAge.getX(i) * 0.6); splatAge.needsUpdate = true; },
  };
}
/** Guns that throw out an empty case, how much each one's hits bleed, and how far it throws the pieces. */
const BARREL = new Set(['shotgun', 'minigun', 'sniper']), HIT: Partial<Record<GunId, number>> = { sniper: 2.5, minigun: 0.75, rocket: 1.6, lightning: 0.12, plasma: 0.3, railgun: 3.2 }, THROW: Partial<Record<GunId, number>> = { minigun: 3, lightning: 3, plasma: 3, rocket: 13, railgun: 15 };
const tint = new THREE.Color(), SHELL_RED = new THREE.Color(0.8, 0.06, 0.08), SHELL_BRASS = new THREE.Color(0.9, 0.6, 0.22);
