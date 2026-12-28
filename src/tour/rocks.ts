import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { AIR, type AirUniforms } from './air';
import { groundTiles } from './ground';
import { dice, noise } from './heights';
import type { World } from './worlds';

/** A stone: a ball cut by flat faces, then worn. hard 1: sharp splinters, 0: river pebbles. */
export function stone(seed: number, hard: number, fine: number): THREE.BufferGeometry {
  const raw = new THREE.IcosahedronGeometry(1, fine); raw.deleteAttribute('uv'); raw.deleteAttribute('normal'); const g = mergeVertices(raw, 1e-3), p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3(), cuts = Array.from({ length: 17 }, (_, i) => ({ n: new THREE.Vector3(dice(i, seed, 1) - 0.5, (dice(i, seed, 2) - 0.5) * 0.9, dice(i, seed, 3) - 0.5).normalize(), d: 0.6 + 0.36 * dice(i, seed, 4) }));
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let r = 1; for (const c of cuts) { const k = v.dot(c.n); if (k > 0.05) { const cut = c.d / k; r = Math.min(r, cut + (1 - hard) * 0.12 * Math.max(0, r - cut)); } } r = r * (0.35 + 0.65 * hard) + (0.86 + 0.14 * noise(v.x * 1.5 + seed, v.z * 1.5 + v.y, seed)) * (0.65 - 0.65 * hard); r *= 1 + (0.05 * noise(v.x * 4 + v.y * 3, v.z * 4 - v.y * 2, seed + 1) + 0.025 * noise(v.x * 11 + v.y * 9, v.z * 11 - v.y * 7, seed + 2)) * (0.4 + hard); p.setXYZ(i, v.x * r, v.y * r * 0.74, v.z * r * (0.8 + 0.2 * dice(seed, 5, 1))); }
  g.computeVertexNormals(); return g;
}
/** Sizes in three layers: square, how far they are shown, radius from and to, how many squares have one. */
const LAYERS = [{ cell: 1.7, reach: 34, from: 0.05, to: 0.42, few: 0.8, fine: 1 }, { cell: 11, reach: 190, from: 0.32, to: 1.5, few: 0.7, fine: 4 }, { cell: 64, reach: 900, from: 1.4, to: 6, few: 0.5, fine: 5 }] as const;
/** On Titan the Huygens probe saw pebbles of ice as large as a hand, and no boulders. */
const SIZE: Partial<Record<World['id'], [number, number, number]>> = { titan: [0.5, 0.3, 0.15] };
const HARD: Partial<Record<World['id'], number>> = { titan: 0.05, earth: 0.35, venus: 0.75, mars: 0.7, coral: 0.4, amber: 0.5 };

/** Loose stones round the eye. Every stone has its own place: walk away and back, and it is still there. */
export function createRocks(w: World, air: AirUniforms, at: (x: number, z: number) => number, small: boolean, lit: { sunny(x: number, z: number): number; stamp: number; u: Record<string, THREE.IUniform> }) {
  const group = new THREE.Group(), hard = HARD[w.id] ?? 0.85, u = { uSoil: { value: groundTiles().soil }, uTop: { value: new THREE.Color(...w.skin.a) }, uDust: { value: w.id === 'io' || w.id === 'enceladus' || w.id === 'ember' ? 0.95 : w.id === 'cancri' || w.id === 'mirror' ? 0 : 0.55 } };
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(...w.skin.rock), roughness: w.skin.gloss > 0.3 ? 0.42 : 0.94, metalness: 0, envMapIntensity: 0 });
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, u, air, { uShade: lit.u.uShade, uShadeAt: lit.u.uShadeAt, uShadeOn: lit.u.uShadeOn, uSunAt: air.uSun });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${w.air ? AIR : ''} attribute float aLit; uniform sampler2D uShade; uniform mat4 uShadeAt; uniform float uShadeOn; uniform vec3 uSunAt; varying vec3 vRock, vRn, vT, vAdd; varying float vUp, vLit;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvLit = aLit; if (uShadeOn > .5) { /* Is something else between this stone and the Sun? Asked from just outside the stone, or it would shade itself. */ vec3 o = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz - cameraPosition + uSunAt * length(instanceMatrix[0].xyz) * 2.6; vec3 p = (uShadeAt * vec4(o, 1.)).xyz * .5 + .5; if (max(abs(p.x - .5), abs(p.y - .5)) < .49 && p.z < 1. && textureLod(uShade, p.xy, 0.).r < p.z - .0002) vLit = 0.; } vRock = position * length(instanceMatrix[0].xyz) + instanceMatrix[3].xyz * .37; vRn = abs(normal); vUp = normalize(mat3(instanceMatrix) * normal).y; vT = vec3(1.); vAdd = vec3(0.); ${w.air ? 'vec3 far3 = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz - cameraPosition; float far = length(far3); if (far > 25.) vAdd = air(far3 / far, far, 2, vT);' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRock, vRn, vT, vAdd; varying float vUp, vLit; uniform vec3 uTop; uniform float uDust, uExpo; uniform sampler2D uSoil; vec4 rockTile(float size){ vec3 k = vRn * vRn; k /= k.x + k.y + k.z; return texture2D(uSoil, vRock.zy / size) * k.x + texture2D(uSoil, vRock.xz / size) * k.y + texture2D(uSoil, vRock.xy / size) * k.z; }')
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec4 r1 = rockTile(2.6), r2 = rockTile(.47); float rk = r1.b, rf = r2.b; diffuseColor.rgb *= .35 + .85 * rk + .5 * rf; diffuseColor.rgb = mix(diffuseColor.rgb, uTop * (.6 + .8 * rf), uDust * smoothstep(.45, .92, vUp + (rk - .5) * .9));')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (vec3(r1.rg, r1.b) - .5) * 1.1 + (vec3(r2.rg, r2.b) - .5) * .9);')
      // Stones in the shadow of a mountain are dark too.
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= vLit; reflectedLight.directSpecular *= vLit;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = gl_FragColor.rgb * vT + vAdd * uExpo;'); };
  const list = LAYERS.map((l, k) => { const reach = small ? l.reach * 0.62 : l.reach, side = Math.ceil(reach / l.cell), most = (2 * side + 1) ** 2, kinds = [0, 1, 2].map(i => { const m = new THREE.InstancedMesh(stone(i * 7 + k * 31 + 3, hard, small ? Math.max(1, l.fine - 1) : l.fine), mat, Math.ceil(most * 0.55)); m.geometry.setAttribute('aLit', new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count).fill(1), 1)); m.frustumCulled = false; m.count = 0; m.castShadow = false; m.layers.enable(5); m.renderOrder = 0; group.add(m); return m; }); return { ...l, reach, side, kinds, x: 1e9, z: 1e9 }; });
  const pose = new THREE.Object3D(), tint = new THREE.Color(), sea = w.skin.sea?.level ?? -1e9; let stay = { x: 0, z: 0 }, seen = -1;
  const wanted = 0.25 + 0.85 * w.skin.stones; const size = SIZE[w.id] ?? [1, 1, 1];
  /** Places where no stone may lie: something else stands there. */ const keep: { x: number; z: number; r: number }[] = [], taken = (x: number, z: number, r: number) => keep.some(k => Math.hypot(x - k.x, z - k.z) < k.r + r);
  return { group, mat, keep,
    update(eye: { x: number; y: number; z: number }) {
      const low = eye.y - at(eye.x, eye.z); group.visible = low < 900; if (!group.visible) return; let moved = seen !== lit.stamp; seen = lit.stamp; for (const l of list) if (Math.abs(eye.x - l.x) > l.cell * 2 || Math.abs(eye.z - l.z) > l.cell * 2) moved = true;
      if (moved) { stay = { x: Math.round(eye.x), z: Math.round(eye.z) }; list.forEach((l, k) => { l.x = eye.x; l.z = eye.z; const cx = Math.round(eye.x / l.cell), cz = Math.round(eye.z / l.cell), n = [0, 0, 0]; if (low > l.reach * 1.6) { l.kinds.forEach(m => { m.count = 0; }); return; }
        for (let j = -l.side; j <= l.side; j++) for (let i = -l.side; i <= l.side; i++) {
          const a = cx + i, b = cz + j, s = 100 + k * 17, crowd = 0.35 + 1.1 * Math.max(0, noise(a * l.cell / 95, b * l.cell / 95, 77) + 0.35); if (dice(a, b, s) > l.few * wanted * crowd) continue; const x = (a + dice(a, b, s + 1) - 0.5) * l.cell, z = (b + dice(a, b, s + 2) - 0.5) * l.cell, d = Math.hypot(x - eye.x, z - eye.z); if (d > l.reach) continue; const r = (l.from + (l.to - l.from) * dice(a, b, s + 3) ** 2.6) * size[k], home = Math.hypot(x, z); if ((home < 15 + r * 3 && r > 0.1) || (keep.length && taken(x, z, r))) continue;
          const y = at(x, z); if (y < sea - r) continue; const kind = dice(a, b, s + 4) * 3 | 0, m = l.kinds[kind]; if (n[kind] >= m.instanceMatrix.count) continue; const edge = Math.min(1, (l.reach - d) / (l.reach * 0.18)); pose.position.set(x - stay.x, y - r * (0.12 + 0.3 * dice(a, b, s + 5)), z - stay.z); pose.rotation.set((dice(a, b, s + 6) - 0.5) * 0.5, dice(a, b, s + 7) * 6.283, (dice(a, b, s + 8) - 0.5) * 0.5); pose.scale.setScalar(r * edge); pose.updateMatrix(); m.setMatrixAt(n[kind], pose.matrix); tint.setScalar(0.75 + 0.5 * dice(a, b, s + 9)); m.geometry.attributes.aLit.setX(n[kind], lit.sunny(x, z)); m.setColorAt(n[kind]++, tint);
        } l.kinds.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aLit.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }); }); }
      group.position.set(stay.x - eye.x, -eye.y, stay.z - eye.z);
    },
    /** Stones too large to walk through, near a place. */
    solid(x: number, z: number, reach: number): { x: number; z: number; r: number; top: number }[] { const out: { x: number; z: number; r: number; top: number }[] = []; for (const k of [1, 2]) { const l = LAYERS[k], cx = Math.round(x / l.cell), cz = Math.round(z / l.cell), s = 100 + k * 17; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = cx + i, b = cz + j, crowd = 0.35 + 1.1 * Math.max(0, noise(a * l.cell / 95, b * l.cell / 95, 77) + 0.35); if (dice(a, b, s) > l.few * wanted * crowd) continue; const px = (a + dice(a, b, s + 1) - 0.5) * l.cell, pz = (b + dice(a, b, s + 2) - 0.5) * l.cell, r = (l.from + (l.to - l.from) * dice(a, b, s + 3) ** 2.6) * size[k]; if (Math.hypot(px, pz) < 15 + r * 3 || r < 0.45 || Math.hypot(px - x, pz - z) > r + reach || taken(px, pz, r)) continue; out.push({ x: px, z: pz, r: r * 0.86, top: r * 0.55 }); } } return out; },
    dispose() { for (const l of list) for (const m of l.kinds) { m.geometry.dispose(); m.dispose(); } mat.dispose(); },
  };
}
export type Rocks = ReturnType<typeof createRocks>;
