import * as THREE from 'three';
import { bakeLater } from '../cinema/bake';

/** Four boiling clouds on one sheet. Red: light from above. Green: how hot each fold is. Alpha: how thick. */
let sheet: THREE.Texture | null = null;
export const puffMap = (r: THREE.WebGLRenderer): THREE.Texture => { if (sheet) return sheet; sheet = bakeLater(r, 1024, 1024, `float lump(vec2 p, float s){ float w = fbm7(vec3(p * 1.3, s)); float b = 1. - abs(fbm7(vec3(p * 2.1 + w * 1.5, s + 5.)) * 2.13 - 1.); return smoothstep(1., .2, length(p) + (w - .47) * .9) * (.45 + .55 * b * b); }
  void main(){ vec2 q = vUv * 2., id = floor(q), p = (fract(q) - .5) * 2.1; float s = id.x * 11. + id.y * 23. + 3., h = lump(p, s), lit = clamp(.42 + (h - lump(p + vec2(.03, .07), s)) * 5., 0., 1.), w = fbm7(vec3(p * 1.3, s)), fold = 1. - abs(fbm7(vec3(p * 2.8 + w * 2.2, s + 9.)) * 2.13 - 1.); gl_FragColor = vec4(lit, fold * fold, h, smoothstep(.04, .5, h) * smoothstep(1.04, .8, length(p))); }`, undefined, THREE.UnsignedByteType).texture; sheet.userData.stays = true; return sheet; };
/** Fire that turns into smoke as it ages. */
export const ORANGE = ['.32,.025,.0', '1.25,.3,.035', '3.,1.45,.42', '.3,.085,.02'], GREEN = ['.01,.16,.02', '.12,1.5,.2', '1.2,4.,.9', '.03,.2,.05'];
export function createFire(scene: THREE.Object3D, n: number, map: THREE.Texture, hue = ORANGE) {
  const pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3), info = new THREE.BufferAttribute(new Float32Array(n * 4), 4), geo = new THREE.BufferGeometry(); geo.setAttribute('position', pos); geo.setAttribute('aI', info);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uMap: { value: map }, uH: { value: 700 }, uNear: { value: new THREE.Vector2(0.7, 3.2) }, /** 1 where there is no air: fire goes out without leaving smoke. */ uSpace: { value: 0 } },
    vertexShader: 'attribute vec4 aI; uniform float uH; uniform vec2 uNear; varying vec4 vI; varying float vN; void main(){ vI = aI; vec4 mv = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; vN = smoothstep(uNear.x, uNear.y, -mv.z); gl_PointSize = aI.x >= 1. || vN < .02 ? 0. : min(aI.w < 0. ? 1100. : 520., aI.y * uH / max(.5, -mv.z)); }',
    fragmentShader: `uniform sampler2D uMap; uniform float uSpace; varying vec4 vI; varying float vN; void main(){ vec2 p = gl_PointCoord - .5; p.y = -p.y; float turn = sin(vI.z * 7.) * .5 + vI.x * .5, c = cos(turn), s = sin(turn); vec2 q = clamp(mat2(c, -s, s, c) * p + .5, .01, .99); vec4 t = texture2D(uMap, (q + vec2(step(3.5, vI.z), step(.5, fract(vI.z * 3.)))) * .5);
      float dust = step(vI.w, -.001), hot = max(vI.w, .06), age = vI.x, a = t.a * smoothstep(1., .4, age) * smoothstep(0., .03, age); a = smoothstep(age * .35, age * .35 + .6, a); float soft = smoothstep(.5, .08, length(p)); a = mix(a, soft * soft * (.25 + .75 * t.b) * .8 * smoothstep(1., .35, age) * smoothstep(0., .12, age), dust); a *= vN * mix(.3, 1., max(dust, smoothstep(.06, .2, vI.w))); if (a < .01) discard; float heat = (1. - dust) * (1. - smoothstep(.02, .5 * hot, age)) * (.22 + 1.05 * t.g) * (.55 + .6 * t.b); a *= mix(1., smoothstep(.05, .32, heat), uSpace); vec3 fire = mix(vec3(${hue[0]}), mix(vec3(${hue[1]}), vec3(${hue[2]}), smoothstep(.62, 1., heat)), smoothstep(.1, .6, heat));
      vec3 smoke = mix(vec3(.05,.045,.056) * (.25 + 1.5 * t.r), vec3(.088,.066,.082) * (.62 + .55 * t.r), dust) + vec3(${hue[3]}) * smoothstep(.8, .15, age) * t.g * clamp(vI.w * 2., 0., .8); vec3 col = mix(smoke, fire, max(uSpace, smoothstep(.1, .34, heat))); gl_FragColor = vec4(col * a, a * mix(.9, .45, smoothstep(.2, .7, heat))); }` });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  const s = Array.from({ length: n }, () => ({ v: new THREE.Vector3(), life: 0, full: 1, size: 1, rise: 0 })); let next = 0; for (let i = 0; i < n; i++) info.setX(i, 1);
  return {
    mat, points: pts,
    /** hot below 0: dust, thick and without fire. */ add(p: THREE.Vector3, v: THREE.Vector3, size: number, life: number, hot: number, rise: number) { const i = next++ % n, q = s[i]; q.v.copy(v); q.life = q.full = life; q.size = size; q.rise = rise; pos.setXYZ(i, p.x, p.y, p.z); info.setXYZW(i, 0, size, Math.random() * 7, hot); },
    update(dt: number) { for (let i = 0; i < n; i++) { const q = s[i]; if (q.life <= 0) continue; q.life -= dt; const a = 1 - Math.max(0, q.life) / q.full; q.v.multiplyScalar(Math.exp(-dt * 2.2)); q.v.y += q.rise * dt; pos.setXYZ(i, pos.getX(i) + q.v.x * dt, pos.getY(i) + q.v.y * dt, pos.getZ(i) + q.v.z * dt); info.setX(i, q.life <= 0 ? 1 : a); info.setY(i, q.size * (0.55 + Math.sqrt(a) * 1.5)); } pos.needsUpdate = info.needsUpdate = true; },
  };
}
/** Chunks and tracers: straight flying boxes, stretched along their path. */
export function createStreaks(scene: THREE.Object3D, n: number, mat: THREE.Material, gravity: number, stretch: number) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n), hide = new THREE.Matrix4().makeScale(0, 0, 0); mesh.frustumCulled = false; scene.add(mesh); for (let i = 0; i < n; i++) mesh.setMatrixAt(i, hide);
  const s = Array.from({ length: n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, w: 1 })), m = new THREE.Matrix4(), q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1), d = new THREE.Vector3(), k = new THREE.Vector3(); let next = 0;
  return {
    add(p: THREE.Vector3, v: THREE.Vector3, w: number, life: number) { const b = s[next++ % n]; b.p.copy(p); b.v.copy(v); b.w = w; b.life = life; },
    update(dt: number) { s.forEach((b, i) => { if (b.life <= 0) return; b.life -= dt; if (b.life <= 0) { mesh.setMatrixAt(i, hide); return; } b.v.y -= gravity * dt; b.p.addScaledVector(b.v, dt); const sp = b.v.length(); q.setFromUnitVectors(z, d.copy(b.v).divideScalar(sp || 1)); mesh.setMatrixAt(i, m.compose(b.p, q, k.set(b.w, b.w, b.w + sp * stretch))); }); mesh.instanceMatrix.needsUpdate = true; },
  };
}
