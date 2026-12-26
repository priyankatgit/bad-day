import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { paint } from '../cinema/bake';
import { COVER, ROOF } from '../data/arena';
import { MOON_DIR, sign, skyline, worn, type Building } from './city';
import { NOISE, TOOLS } from './glsl';
import { blob, limb, merge } from './geo';

/** Things on this layer are left out of the puddle reflections. */
export const NO_REFLECT = 1;
const FOG = new THREE.Color(0x0f0b1c);
export const PORTAL_Z = -130;

const seeded = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

export interface World {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  /** The one moving light. fade: how fast it dies; a gun flash is gone at once, an explosion lingers. */
  muzzle: { pos: THREE.Vector3; color: THREE.Color; power: number; fade: number };
  /** worldDt slows with slow motion, slow runs 0 to 1. */
  update(dt: number, worldDt: number, slow: number): void;
  lightning(): boolean;
  /** For the film. white: how much the sky lights up. arrive: how far the giant and the gate have come, 0 to 1. */
  film: { white: number; arrive: number; /** The giant has left the horizon: giantView draws it. */ near: boolean };
  /** Where the far giant stands, left to right. */
  giantX(): number;
  /** Lightning, now. */
  strike(): void;
  /** Puts what ruined the player's day on the sign behind them. */
  blame(name: string): void;
  /** What every material of this place shares: time, lightning, fog, gun light, noise. */
  uniforms: Record<string, THREE.IUniform>;
  buildings: Building[];
  /** Up in the air: the roof's mirror rests, which saves half the work. */
  air: boolean;
  /** The lamps of the roof. Far above the city nobody sees them, and every lamp costs time. */
  neon: THREE.Group;
  /** Ways the world will look later on, so it can be prepared for them while loading. Each returns how to undo it. */
  poses: (() => () => void)[];
  /** k 0 stands, 1 is a burning stump. */
  collapse(b: Building, k: number): void;
}
export type { Building };

/** Repeating noise, so big surfaces need one lookup instead of heavy maths. Channels hold rising detail. */
function noiseTexture(): [noise: THREE.DataTexture, /** How steep channels G and B are, each left to right and down. */ slope: THREE.DataTexture] {
  const n = 256, data = new Uint8Array(n * n * 4), height = [new Float32Array(n * n), new Float32Array(n * n)], rnd = seeded(5), grid = Array.from({ length: 64 * 64 }, () => rnd());
  const at = (x: number, y: number, p: number) => { const i = Math.floor(x), j = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t), fx = s(x - i), fy = s(y - j), g = (a: number, b: number) => grid[((b % p) * 64 + (a % p)) % 4096]; return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) { let s = 0, a = 0.5, p = [4, 8, 16, 4][c]; for (let o = 0; o < 4 && p <= 64; o++) { s += a * at(x / n * p, y / n * p, p); a *= 0.5; p *= 2; } if (c === 1 || c === 2) height[c - 1][y * n + x] = s; data[(y * n + x) * 4 + c] = Math.min(255, s / (1 - a * 2) * 255 * (c === 3 ? 1 : 1)); }
  const steep = new Uint8Array(n * n * 4), w = n - 1; height.forEach((h, k) => { const at2 = (x: number, y: number) => h[(y & w) * n + (x & w)]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4 + k * 2, level = (d: number) => Math.max(0, Math.min(255, Math.round(127.5 + d * 127.5 * 9))); steep[o] = level(at2(x + 1, y) - at2(x - 1, y)); steep[o + 1] = level(at2(x, y + 1) - at2(x, y - 1)); } });
  const made = (d: Uint8Array) => { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }; return [made(data), made(steep)];
}

/** Paints the sky once into a cube, then shows that. Alpha keeps cloud thickness for the lightning. */
function bakedSky(renderer: THREE.WebGLRenderer, u: Record<string, THREE.IUniform>): THREE.Mesh {
  const target = new THREE.WebGLCubeRenderTarget(paint.most < Infinity ? 512 : 1024, { type: THREE.HalfFloatType }), cam = new THREE.CubeCamera(0.1, 1000, target), once = new THREE.Scene(); once.add(sky(u)); cam.update(renderer, once);
  const m = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...u, uSky: { value: target.texture } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: `uniform samplerCube uSky; uniform float uBolt, uWhite; uniform vec3 uBoltDir; varying vec3 vDir; void main(){ vec3 d = normalize(vDir); vec4 s = textureCube(uSky, vec3(-d.x, d.yz)); float near = pow(max(0., dot(normalize(d * vec3(1.,.4,1.)), uBoltDir)), 8.); gl_FragColor = vec4(s.rgb + vec3(.55,.62,1.) * uBolt * near * (.35 + 1.6 * s.a) + vec3(1.5,1.6,1.9) * uWhite * (.5 + 1.2 * s.a) * (1. + 5. * uWhite * smoothstep(.75, 1., dot(d, normalize(vec3(0.,.55,-1.))))), 1.); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 10; return m;
}

function sky(u: Record<string, THREE.IUniform>): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthWrite: false, blending: THREE.NoBlending, uniforms: u,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: `${NOISE}${TOOLS} varying vec3 vDir;
    void main(){
      vec3 d = normalize(vDir); float h = max(d.y, 0.);
      // Night, with the glow of a big city along the bottom.
      vec3 col = mix(vec3(.098,.04,.056), vec3(.026,.02,.05), smoothstep(-.02, .2, h)) * (1. - .55 * smoothstep(0., -.3, d.y)); col = mix(col, vec3(.004,.006,.017), smoothstep(.1, .6, h));
      vec3 sq = d * 210., si = floor(sq); float sh = hash1(si); col += vec3(.8,.88,1.) * smoothstep(.3, .0, length(fract(sq) - .5)) * step(.988, sh) * (.15 + 1.6 * pow(fract(sh * 913.), 4.)) * smoothstep(.12, .5, h);
      // The Moon we flew over: grey seas, craters, and rays of brighter dust.
      vec3 md = ${MOON_DIR}, mx = normalize(cross(vec3(0.,1.,0.), md)), my = cross(md, mx); float S = .093; vec2 q = vec2(dot(d, mx), dot(d, my)) / S; float rr = dot(q, q), front = step(0., dot(d, md)), disc = smoothstep(1.02, .985, rr) * front;
      if (disc > 0.) { vec3 n = vec3(q, sqrt(max(0., 1. - rr))); float sea = smoothstep(.45, .58, fbm7(n * 1.7 + 4.2)), c0 = craters(n, 3., 6, .35, 2.), c1 = craters(normalize(n + vec3(.012, -.006, 0.)), 3., 6, .35, 2.); float lit = smoothstep(-.12, .6, dot(n, normalize(vec3(.55,.25,.8)))), relief = 1. + clamp((c0 - c1) * 26., -.75, .9); vec3 face = mix(vec3(.62,.57,.52), vec3(.27,.25,.25), sea * .85) * (.72 + .5 * fbm7(n * 9.)) * lit * relief; col = mix(col, face * vec3(1.35,1.16,1.) , disc); }
      float a = acos(clamp(dot(d, md), -1., 1.)); col += vec3(.5,.36,.34) * (.16 * exp(-a * 11.) + .05 * exp(-a * 3.2)) * (1. - disc * .8);
      // Torn cloud, silver near the Moon and lit from below by the streets.
      vec2 p = d.xz / (h + .16) * .95; vec2 w = vec2(fbm7(vec3(p * .8, 1.)), fbm7(vec3(p * .8, 7.))) - .5; float big = fbm7(vec3(p * .9 + w * 1.5, 3.)), toMoon = fbm7(vec3((p + normalize(md.xz / (md.y + .16) * .95 - p + 1e-3) * .16) * .9 + w * 1.5, 3.)), fine = fbm7(vec3(p * 3.4 + w * 3., 9.));
      float cover = smoothstep(.45, .64, big + (fine - .5) * .16) * smoothstep(-.02, .06, d.y); float edge = clamp(.4 + (big - toMoon) * 5., 0., 1.); vec3 cloud = mix(vec3(.012,.011,.024), vec3(.085,.075,.11), edge * (.4 + fine)) + vec3(.6,.47,.42) * edge * exp(-a * 5.) * .5 + vec3(.15,.056,.068) * exp(-h * 6.) * (.35 + fine);
      col = mix(col, cloud, cover * .93);
      gl_FragColor = vec4(col, big);
    }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 20), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}

function floor(u: Record<string, THREE.IUniform>): Reflector {
  const r = new Reflector(new THREE.PlaneGeometry(ROOF * 2, ROOF * 2), {
    textureWidth: 560, textureHeight: 280, clipBias: 0.003, multisample: 0,
    shader: {
      name: 'WetRoof',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUvP; varying vec3 vW; void main(){ vUvP = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } uniform sampler2D tDiffuse, uNoise; varying vec4 vUvP; varying vec3 vW;
      uniform float uTime, uBolt, uMuzzlePower; uniform vec3 uMuzzlePos, uMuzzleColor;
      vec2 ripple(vec2 p, float t){ vec2 id = floor(p), f = fract(p) - .5; float h = hash2(id), age = fract(t + h); vec2 o = vec2(hash2(id + 3.1), hash2(id + 7.7)) * .5 - .25; vec2 d = f - o; float l = length(d); float w = sin((l - age * .42) * 60.) * smoothstep(.09, 0., abs(l - age * .42)) * (1. - age); return normalize(d + 1e-4) * w; }
      vec3 pool(vec2 c, vec3 col, float s){ float d = length(vW.xz - c); return col / (1. + d * d * s); }
      void main(){
        float n = texture2D(uNoise, vW.xz * .11).g, fine = texture2D(uNoise, vW.xz * .43).b, wet = smoothstep(.46, .6, texture2D(uNoise, vW.xz * .034 + .3).r);
        vec2 tile = abs(fract(vW.xz / 4.) - .5); float seam = smoothstep(.488, .497, max(tile.x, tile.y));
        vec2 rip = ripple(vW.xz * 1.6, uTime * 1.3) + ripple(vW.xz * 2.3 + 5.3, uTime * 1.1);
        vec3 base = vec3(.05,.052,.066) * (.45 + .8 * n + .5 * fine) * (1. - .6 * seam) * mix(1., .45, wet);
        vec3 light = vec3(.38,.36,.62) + pool(vec2(-19., -4.), vec3(1.9,.2,.9), .035) + pool(vec2(19., 5.), vec3(.13,1.1,1.7), .035) + pool(vec2(0., -20.), vec3(1.2,.3,1.6), .03) + pool(vec2(0.,20.), vec3(2.6,1.2,.3), .04) + uBolt * vec3(1.4,1.6,2.4);
        vec3 toM = uMuzzlePos - vW; light += uMuzzleColor * uMuzzlePower / (1. + dot(toM, toM) * .22);
        vec3 col = base * light;
        vec3 v = normalize(cameraPosition - vW); float fr = pow(1. - max(v.y, 0.), 3.);
        vec2 uv = vUvP.xy / vUvP.w + rip * mix(.004, .02, wet) + (fine - .5) * mix(.05, .004, wet);
        vec3 ref = texture2D(tDiffuse, uv).rgb;
        if (wet < .6) ref = (ref + texture2D(tDiffuse, uv + vec2(0., .025)).rgb + texture2D(tDiffuse, uv - vec2(.0, .02)).rgb) / 3.;
        col += min(ref, vec3(5.)) * mix(.06 + .22 * fr, .28 + .62 * fr, wet) * (1. - .5 * seam);
        gl_FragColor = vec4(col, 1.);
      }`,
    },
  });
  const m = r.material as THREE.ShaderMaterial; Object.assign(m.uniforms, u);
  r.rotation.x = -Math.PI / 2;
  // Reflections refresh on every second frame: hardly visible in rippling water, and much cheaper.
  const mirror = r.onBeforeRender; let turn = 0; r.onBeforeRender = (...a) => { if (!r.userData.rest && turn++ % 2 === 0) mirror.apply(r, a); };
  return r;
}

function rain(u: Record<string, THREE.IUniform>): THREE.LineSegments {
  const n = 3200, rnd = seeded(3), pos = new Float32Array(n * 6), end = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const p = [rnd(), rnd(), rnd()]; pos.set([...p, ...p], i * 6); end[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: `attribute float aEnd; uniform float uTime, uSlow; varying float vA;
    void main(){ vec3 box = vec3(34., 22., 34.); vec3 p = position * box; p.y -= uTime * (21. + 6. * fract(position.x * 9.)); p.x += uTime * 2.2;
      p = mod(p - cameraPosition, box) - box * .5 + cameraPosition; p += aEnd * vec3(-.05, .5, 0.) * mix(1.1, .22, uSlow);
      vec4 mv = viewMatrix * vec4(p, 1.); vA = (mix(.2, .85, uSlow)) * smoothstep(17., 3., -mv.z) * mix(1., .25, aEnd); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(vec3(.62,.72,1.) * vA, vA); }`,
  });
  const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.layers.set(NO_REFLECT);
  return l;
}

/** Drops hanging in the air around the camera during slow motion. */
function drops(u: Record<string, THREE.IUniform>): THREE.Points {
  const n = 900, rnd = seeded(11), pos = new Float32Array(n * 3).map(() => rnd());
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: u,
    vertexShader: `uniform float uTime, uSlow; varying float vA; void main(){ vec3 box = vec3(9.); vec3 p = position * box; p.y -= uTime * 21.; p = mod(p - cameraPosition, box) - box * .5 + cameraPosition;
      vec4 mv = viewMatrix * vec4(p, 1.); vA = uSlow * smoothstep(.12, .5, -mv.z) * smoothstep(4.5, 2., -mv.z); gl_Position = projectionMatrix * mv; gl_PointSize = 17. / -mv.z; }`,
    fragmentShader: `varying float vA; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard; float rim = pow(r, 1.6); float glint = smoothstep(.3, .0, length(p - vec2(-.35,-.4)));
      gl_FragColor = vec4(vec3(.45,.6,1.) * rim + vec3(2.) * glint + vec3(.5,.1,.4) * smoothstep(-.2, 1., p.y) * .5, vA * (.25 + .6 * rim + glint)); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.layers.set(NO_REFLECT);
  return p;
}

function portal(u: Record<string, THREE.IUniform>): THREE.Group {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(11, 48), new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: u,
    vertexShader: `varying vec2 vQ; void main(){ vQ = position.xy / 11.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `${NOISE} varying vec2 vQ; uniform float uTime; void main(){ float r = length(vQ), a = atan(vQ.y, vQ.x); float s = a + 3.5 / (r + .25) + uTime * .9;
      float n = fbm(vec3(cos(s) * 2.2, sin(s) * 2.2, r * 5. - uTime * 1.3)); float arms = pow(n, 2.2) * 4.;
      vec3 c = mix(vec3(1.7,.2,1.5), vec3(.4,.5,2.8), smoothstep(.2, .9, r)) * arms; c += vec3(3.4,1.1,2.6) * smoothstep(.13, .0, abs(r - .9 - .05 * n)); c *= smoothstep(1., .93, r); c += vec3(2.8,2.1,2.8) * exp(-r * 7.);
      gl_FragColor = vec4(c, smoothstep(1., .94, r) * .96); }`,
  }));
  g.add(disc);
  const dark = new THREE.MeshStandardMaterial({ color: 0x15121c, roughness: 0.6, metalness: 0.6 });
  const claws: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + 0.2, p = (r: number, o: number, z: number): [number, number, number] => [Math.cos(a + o) * r, Math.sin(a + o) * r, z];
    claws.push(limb([p(18, 0, -2), p(14, 0.12, 1.5), p(11.5, 0.3, 1), p(9, 0.42, 0.5)], 1.5, 0.12));
  }
  g.add(new THREE.Mesh(merge(claws), dark));
  g.position.set(0, 8, PORTAL_Z);
  return g;
}

function colossus(): { group: THREE.Group; update(t: number): void } {
  const group = new THREE.Group();
  // Hide like wet rock, edged by the Moon, sinking into the glow of the streets.
  const mat = new THREE.ShaderMaterial({ vertexShader: 'varying vec3 vP, vN, vO; void main(){ vO = position; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `${NOISE} varying vec3 vP, vN, vO; void main(){ float big = fbm(vO * .055), fine = fbm(vO * .24), h = big * 9. + fine * 2.6; vec3 sx = dFdx(vP), sy = dFdy(vP), N = normalize(vN), r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1); N = normalize(abs(det) * N - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); vec3 V = normalize(cameraPosition - vP);
    float rim = pow(1. - max(dot(N, V), 0.), 2.6), fold = smoothstep(.36, .56, big * .6 + fine * .4); vec3 c = vec3(.006,.0055,.011) * (.4 + 1.3 * fold) + vec3(.13,.11,.17) * rim * smoothstep(-.2, .8, N.y + N.x * -.4) * (.4 + fine) + vec3(.022,.02,.03) * max(0., dot(N, ${MOON_DIR})) * fold + vec3(.12,.042,.05) * max(0., -N.y) * smoothstep(150., 0., vP.y) * (.4 + fine);
    gl_FragColor = vec4(mix(c, vec3(.05,.026,.038), smoothstep(95., -45., vP.y) * .85 + .1), 1.); }` });
  const wob = (v: THREE.Vector3) => 1 + 0.12 * Math.sin(v.x * 5 + v.y * 3) + 0.09 * Math.sin(v.z * 7 + v.y * 6);
  const body = new THREE.Mesh(blob(v => { v.multiplyScalar(wob(v)); v.set(v.x * 74, v.y * (v.y > 0 ? 46 : 26), v.z * 40); }, 40, 26), mat);
  body.position.y = 150; group.add(body);
  const head = new THREE.Mesh(blob(v => { v.multiplyScalar(wob(v)); v.set(v.x * 27, v.y * 20, v.z * 30); }), mat); head.position.set(-52, 176, 34);
  const eyes = new THREE.Group(), eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 1.1, 0.4), fog: false });
  [[-10, 4, 2.6], [3, 7, 3.6], [13, 1, 2.2], [-2, -4, 1.8], [8, -7, 1.4], [-15, -4, 1.3]].forEach(([x, y, r]) => { const e = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), eyeMat); e.position.set(x, y, 27); eyes.add(e); });
  head.add(eyes); group.add(head);
  const legs: THREE.Object3D[] = [];
  [[-58, 0], [-22, 1], [24, 0.5], [60, 1.5]].forEach(([x], i) => {
    const s = i % 2 ? 1 : -1;
    const l = new THREE.Mesh(limb([[0, 0, 0], [x * 0.35 + s * 8, 34, 10], [x * 0.55, -70, 14], [x * 0.5 + s * 6, -210, 6]], 13, 4, 9), mat);
    l.position.set(x * 0.8, 145, 0); group.add(l); legs.push(l);
  });
  const tent: THREE.Object3D[] = [];
  for (let i = 0; i < 9; i++) {
    const t = new THREE.Mesh(limb([[0, 0, 0], [3, -22, 4], [-3, -46, 2], [5, -70 - (i * 37 % 40), 6]], 3.6, 0.5), mat); t.position.set(-66 + i * 15, 134, 18); group.add(t); tent.push(t);
  }
  group.position.set(70, -40, -390);
  return {
    group,
    update(t) {
      group.position.x = 62 + Math.sin(t * 0.021) * 40; body.position.y = 150 + Math.sin(t * 0.35) * 3; head.position.y = 176 + Math.sin(t * 0.35 - 0.6) * 4;
      head.rotation.y = 0.3 + Math.sin(t * 0.17) * 0.35; head.rotation.x = 0.18 + Math.sin(t * 0.11) * 0.08;
      legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 0.3 + i * 1.7) * 0.05; l.rotation.z = Math.sin(t * 0.22 + i) * 0.03; });
      tent.forEach((l, i) => { l.rotation.z = Math.sin(t * 0.5 + i * 0.9) * 0.16; l.rotation.x = Math.sin(t * 0.4 + i * 1.3) * 0.12; });
      eyeMat.color.setRGB(7, 1.1, 0.4).multiplyScalar(Math.sin(t * 0.7) > 0.995 ? 0.05 : 1);
    },
  };
}

/** Returns the sign that names what is coming. */
function furniture(scene: THREE.Scene, noise: THREE.Texture): THREE.Group {
  const dark = worn(noise, 0x34343c, 0.6, 0.45);
  const metal = worn(noise, 0x57565e, 0.42, 0.8);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
  const R = ROOF + 0.3, wall = [box(0.5, 0.75, R * 2, -R, 0.37, 0), box(0.5, 0.75, R * 2, R, 0.37, 0), box(R * 2, 0.75, 0.5, 0, 0.37, R), box(R - 4, 0.75, 0.5, -(R + 4) / 2, 0.37, -R), box(R - 4, 0.75, 0.5, (R + 4) / 2, 0.37, -R), box(R * 2 + 0.4, 0.5, R * 2 + 0.4, 0, -0.3, 0)];
  // Bridge deck, rails and the tower it ends on.
  wall.push(box(8, 0.5, 125, 0, -0.25, -82.6), box(44.4, 0.5, 40.4, 0, -0.25, -165));
  for (let z = -24; z > -140; z -= 6) wall.push(box(0.18, 1, 0.18, -4.1, 0.5, z), box(0.18, 1, 0.18, 4.1, 0.5, z));
  for (let z = -30; z > -140; z -= 24) wall.push(box(0.5, 11, 0.5, -4.6, 3, z), box(0.5, 11, 0.5, 4.6, 3, z), box(9.7, 0.5, 0.5, 0, 8.4, z));
  scene.add(new THREE.Mesh(merge(wall), dark));
  scene.add(new THREE.Mesh(merge([box(0.1, 0.1, 118, -4.1, 1.02, -81), box(0.1, 0.1, 118, 4.1, 1.02, -81)]), metal));

  // A neon tube never gets thinner than two dots on the screen, only fainter. Thinner ones break up into beads of light.
  const tube = (c: [number, number, number]) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) }); m.customProgramCacheKey = () => 'tube'; m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vThin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat need = -(modelViewMatrix * vec4(position, 1.)).z * 2.3 / (projectionMatrix[1][1] * 640.), grow = max(0., need - .032); transformed += normal * grow; vThin = clamp(.032 / (.032 + grow), .3, 1.);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vThin;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vThin;'); }; return m; };
  const strip = (c: [number, number, number], parts: THREE.BufferGeometry[]) => scene.add(new THREE.Mesh(merge(parts), tube(c)));
  strip([5, 0.35, 2.2], [box(0.06, 0.06, R * 2, -R + 0.27, 0.7, 0), ...[-54, -102].map(z => box(9.2, 0.08, 0.08, 0, 8.1, z))]);
  strip([0.25, 2.6, 4.6], [box(0.06, 0.06, R * 2, R - 0.27, 0.7, 0), ...[-30, -78, -126].map(z => box(9.2, 0.08, 0.08, 0, 8.1, z))]);
  strip([3, 0.6, 4.2], [box(0.07, 0.07, 116, -3.95, 0.06, -80), box(0.07, 0.07, 116, 3.95, 0.06, -80)]);
  strip([4.2, 1.7, 0.25], [box(R * 2, 0.06, 0.06, 0, 0.7, R - 0.27)]);

  for (const c of COVER) {
    const tall = c.h > 2, parts: THREE.BufferGeometry[] = [];
    const cyl = (r: number, h: number, y: number) => { const g = new THREE.CylinderGeometry(r, r, h, 22); g.translate(c.x, y, c.z); return g; };
    parts.push(cyl(c.r, c.h, c.h / 2)); for (let y = 0.25; y < c.h; y += tall ? 0.95 : 0.45) parts.push(cyl(c.r + 0.06, 0.09, y));
    if (tall) { const top = new THREE.ConeGeometry(c.r + 0.1, 0.8, 22); top.translate(c.x, c.h + 0.4, c.z); parts.push(top); }
    scene.add(new THREE.Mesh(merge(parts), tall ? dark : metal));
    const ring = new THREE.TorusGeometry(c.r + 0.08, 0.025, 5, 30); ring.rotateX(Math.PI / 2); ring.translate(c.x, c.h * 0.86, c.z);
    strip(tall ? [4, 0.4, 1.4] : [0.3, 2.4, 3.4], [ring]);
  }
  const put = (m: THREE.Object3D, x: number, y: number, z: number, ry: number) => { m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); };
  put(sign(['BAD DAY?'], '#ff2e88', 26, 9, 230), -42, 13, -26, 0.95);
  put(sign(['UNPAID', 'OVERTIME'], '#28d7ff', 15, 11, 210), 40, 12, -22, -0.95);
  put(sign(['YOUR CALL IS', 'IMPORTANT TO US'], '#ffb020', 24, 9, 130), 46, 10, 18, -1.9);
  put(sign(['PER MY', 'LAST EMAIL'], '#a06bff', 15, 12, 190), -46, 12, 20, 1.9);
  const omen = sign(['MONDAY IS COMING'], '#ff4530', 30, 5, 130); put(omen, 0, 9, 52, Math.PI); return omen;
}

export function createWorld(renderer: THREE.WebGLRenderer): World {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(80, 1, 0.04, 700);
  camera.layers.enable(NO_REFLECT); scene.add(camera);
  scene.fog = new THREE.FogExp2(FOG, 0.0085);
  const muzzle = { pos: new THREE.Vector3(), color: new THREE.Color(1, 0.6, 0.25), power: 0, fade: 26 };
  const [noise, slope] = noiseTexture(), u = {
    uTime: { value: 0 }, uBolt: { value: 0 }, uBoltDir: { value: new THREE.Vector3(0, 0.2, -1).normalize() }, uSlow: { value: 0 }, uFog: { value: FOG },
    uMuzzlePos: { value: muzzle.pos }, uMuzzleColor: { value: muzzle.color }, uMuzzlePower: { value: 0 }, uNoise: { value: noise }, uSlope: { value: slope }, uWhite: { value: 0 },
  };
  const city = skyline(u), gate = portal(u), film = { white: 0, arrive: 1, near: false };
  const wet = floor(u); scene.add(bakedSky(renderer, u), city.group, wet, rain(u), gate);
  const drop = drops(u); scene.add(drop);
  const giant = colossus(); scene.add(giant.group);
  const omen = furniture(scene, u.uNoise.value); let blamed = 'MONDAY';

  const hemi = new THREE.HemisphereLight(0x6a70c8, 0x2a1030, 1.5), moon = new THREE.DirectionalLight(0xff9c8c, 1.1); moon.position.set(0.42, 0.55, -1);
  const neon = new THREE.Group(); scene.add(neon);
  const pt = (c: number, i: number, x: number, y: number, z: number, d = 34) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); neon.add(l); };
  pt(0xff2a80, 60, -18, 4, -4); pt(0x28c8ff, 60, 18, 4, 5); pt(0xd050ff, 55, 0, 5, -26, 40); pt(0xc040ff, 260, 0, 9, PORTAL_Z + 10, 70);
  const flash = new THREE.PointLight(0xffffff, 0, 30, 1.7); neon.add(flash); scene.add(hemi, moon);

  let next = 5, bolt = 0, struck = false;
  return {
    scene, camera, muzzle, film, uniforms: u, giantX: () => giant.group.position.x, strike() { next = 0; bolt = 0; }, blame(name) { if (name === blamed) return; blamed = name; (omen.userData.write as (l: string[]) => void)([`${name} IS COMING`]); }, buildings: city.list, poses: [], neon,
    collapse: city.stand,
    get air() { return !!wet.userData.rest; }, set air(on: boolean) { wet.userData.rest = on; },
    lightning() { const s = struck; struck = false; return s; },
    update(dt, worldDt, slow) {
      u.uTime.value += worldDt; u.uSlow.value = slow; drop.visible = slow > 0.01;
      next -= dt; bolt *= Math.exp(-dt * 5);
      if (next <= 0) {
        if (bolt < 0.2) struck = true;
        bolt = 0.8 + Math.random() * 0.8; next = Math.random() < 0.55 ? 0.09 + Math.random() * 0.12 : 6 + Math.random() * 9;
        if (next > 1) u.uBoltDir.value.set((Math.random() - 0.3) * 0.9, 0.15, -1).normalize();
      }
      u.uBolt.value = bolt; u.uWhite.value = film.white; hemi.intensity = 1.5 + bolt * 2.2 + film.white * 9; scene.environmentIntensity = 0.55 + film.white * 2.5;
      gate.scale.setScalar(Math.max(0.001, film.arrive)); giant.group.visible = film.arrive > 0.01 && !film.near; giant.group.position.y = -40 - (1 - film.arrive) * 190;
      giant.update(u.uTime.value);
      muzzle.power *= Math.exp(-dt * muzzle.fade); u.uMuzzlePower.value = muzzle.power;
      flash.position.copy(muzzle.pos); flash.color.copy(muzzle.color); flash.intensity = muzzle.power * 14;
    },
  };
}
