import * as THREE from 'three';
import { NOISE } from '../render/glsl';

const QUAD = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** Draws a shader once into a texture. */
function bake(r: THREE.WebGLRenderer, w: number, h: number, frag: string, uniforms: Record<string, THREE.IUniform> = {}, type: THREE.TextureDataType = THREE.HalfFloatType): THREE.WebGLRenderTarget {
  const t = new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: false, wrapS: THREE.RepeatWrapping }), s = new THREE.Scene(), geo = new THREE.PlaneGeometry(2, 2), m = new THREE.ShaderMaterial({ uniforms, vertexShader: QUAD, fragmentShader: `${NOISE} varying vec2 vUv; ${frag}`, depthTest: false, blending: THREE.NoBlending });
  s.add(new THREE.Mesh(geo, m)); const old = r.getRenderTarget(); r.setRenderTarget(t); r.render(s, new THREE.Camera()); r.setRenderTarget(old); geo.dispose(); m.dispose(); return t;
}
const DIR = 'float lon = (vUv.x - .5) * 6.28318, lat = (vUv.y - .5) * 3.14159; vec3 d = vec3(cos(lat) * cos(lon), sin(lat), -cos(lat) * sin(lon));';

// Coastlines as longitude, latitude. Rough by hand; noise adds the small detail.
const LAND: number[][] = [
  [-168,66,-156,71,-125,70,-110,68,-95,72,-82,73,-80,63,-94,59,-82,55,-79,52,-77,60,-65,59,-56,52,-66,45,-70,42,-75,36,-81,31,-80,25,-83,29,-90,30,-97,27,-97,21,-91,19,-87,21,-88,16,-83,10,-79,8,-85,11,-95,16,-105,20,-112,30,-110,23,-117,33,-124,40,-124,48,-133,56,-148,60,-160,56,-158,60],
  [-78,8,-72,12,-60,9,-50,1,-35,-6,-39,-15,-48,-27,-57,-36,-65,-43,-68,-54,-74,-50,-72,-35,-70,-18,-78,-10,-81,-4,-78,2],
  [-17,15,-16,24,-9,32,-2,35,10,37,12,33,22,32,32,31,37,21,43,12,51,12,42,-1,40,-12,35,-22,30,-31,20,-35,14,-23,12,-8,9,3,4,6,-8,4],
  [-9,37,-9,43,-1,44,-4,48,3,51,8,54,11,55,19,55,28,60,22,60,22,65,17,61,12,56,6,59,6,62,14,67,26,71,40,67,55,69,70,73,90,76,105,77,130,72,160,70,180,68,178,63,163,60,160,52,155,59,142,59,135,54,140,48,130,42,127,35,122,39,121,31,117,24,108,21,109,12,105,9,100,13,103,2,98,9,94,18,89,22,80,15,78,8,73,18,67,25,57,26,50,30,51,25,56,25,59,22,52,16,44,13,39,21,35,29,36,36,27,37,24,38,20,40,13,45,18,40,16,38,9,44,3,43,-1,37],
  [-5,50,1,51,0,53,-2,57,-5,58,-4,54], [-55,60,-43,60,-22,70,-20,80,-35,83,-60,82,-72,78,-55,69], [114,-22,122,-18,130,-12,137,-12,136,-15,141,-17,142,-11,146,-19,153,-26,150,-37,144,-38,138,-34,131,-31,117,-35],
  [130,31,136,34,141,36,142,43,145,44,140,42,139,38,132,34], [95,5,104,-5,106,-6,101,1], [109,1,114,-4,118,1,117,7], [131,-1,141,-3,150,-10,141,-9,135,-4], [173,-35,178,-38,171,-44,167,-46,172,-41], [44,-16,50,-15,47,-25,44,-24], [105,-6,114,-8,106,-7], [-85,22,-75,20,-80,23], [120,18,122,14,125,8,122,8,120,13], [80,9,82,7,80,6], [-180,-74,180,-74,180,-90,-180,-90], [-24,65,-14,65,-19,63],
];
const CITIES = [-74,41,-87,42,-118,34,-122,38,-95,30,-80,26,-84,34,-77,39,-71,42,-79,44,-99,19,-58,-35,-47,-23,-43,-23,-70,-33,-74,5,-77,-12,0,51,2,49,-4,40,9,45,13,52,12,42,21,52,30,60,37,56,30,50,29,41,31,30,3,6,28,-26,18,-34,37,-1,55,25,51,35,46,25,67,25,73,19,77,29,88,23,80,13,77,13,72,23,90,24,101,14,107,-6,104,1,121,31,116,40,114,22,113,23,106,29,127,37,140,36,135,35,121,14,151,-34,145,-38,106,11,120,30,117,39,7,51,4,52,-97,33,-112,33,-105,40,-90,30,-93,45,79,17,85,20,75,31,81,27,121,25];

function earthMask(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 1024);
  const px = (lon: number) => (lon + 180) / 360 * 2048, py = (lat: number) => (90 - lat) / 180 * 1024;
  x.fillStyle = '#f00'; x.filter = 'blur(5px)'; for (const l of LAND) { x.beginPath(); for (let i = 0; i < l.length; i += 2) x.lineTo(px(l[i]), py(l[i + 1])); x.closePath(); x.fill(); }
  // Inland seas.
  x.fillStyle = '#000'; for (const [lon, lat, rx, ry] of [[-86, 45, 22, 12], [51, 42, 13, 26], [34, 43, 28, 9], [-86, 59, 40, 26]]) { x.beginPath(); x.ellipse(px(lon), py(lat), rx, ry, 0, 0, 7); x.fill(); }
  x.filter = 'none'; x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < CITIES.length; i += 2) { const cx = px(CITIES[i]), cy = py(CITIES[i + 1]); for (let k = 0; k < 230; k++) { const a = Math.random() * 7, r = Math.random() ** 1.9 * 40; x.fillStyle = `rgba(0,255,0,${0.5 * Math.random() * (1 - r / 42)})`; x.fillRect(cx + Math.cos(a) * r * 1.2, cy + Math.sin(a) * r, 1.1, 1.1); } const g = x.createRadialGradient(cx, cy, 0, cx, cy, 4); g.addColorStop(0, 'rgba(0,255,0,.7)'); g.addColorStop(1, 'rgba(0,255,0,0)'); x.fillStyle = g; x.fillRect(cx - 8, cy - 8, 16, 16); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
}

const SURFACE: Record<string, string> = {
  earth: `uniform sampler2D uMask; void main(){ ${DIR} vec2 w = vec2(fbm(d * 9.) - .47, fbm(d * 9. + 9.) - .47) * vec2(.028, .05); float m = texture2D(uMask, vUv + w).r + (fbm(d * 26.) - .47) * .5; float land = smoothstep(.42, .54, m);
    float h = fbm(d * 6. + 3.), dry = smoothstep(.55, .1, abs(abs(lat) - .38) * 2.6) * smoothstep(.36, .56, fbm(d * 2.6 + 4.)), ice = smoothstep(1.08, 1.25, abs(lat) + h * .2);
    vec3 g = mix(vec3(.035,.1,.022), vec3(.1,.13,.04), h); g = mix(g, vec3(.42,.28,.13), dry); g = mix(g, vec3(.2,.17,.13), smoothstep(.56, .72, fbm(d * 15.))); vec3 sea = mix(vec3(.004,.02,.075), vec3(.012,.1,.17), smoothstep(.12, .45, m));
    vec3 c = mix(sea, g, land); c = mix(c, vec3(.75,.8,.86), ice); gl_FragColor = vec4(c, land); }`,
  moon: `void main(){ ${DIR} float n = fbm(d * 3.), f = fbm(d * 22.); float c = 0.; for (int k = 0; k < 3; k++) { float s = 5. * pow(2.3, float(k)); vec3 q = d * s, id = floor(q); float b = 9.; for (int i = 0; i < 8; i++) { vec3 o = vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1) ; vec3 ce = id + o + (vec3(hash1(id + o), hash1(id + o + 5.), hash1(id + o + 9.)) - .5) * .7; b = min(b, length(q - ce)); } c += (smoothstep(.34, .28, b) * -.25 + smoothstep(.05, .0, abs(b - .33)) * .3); } vec3 col = mix(vec3(.12), vec3(.42,.4,.38), smoothstep(.35, .55, n)) * (.7 + .6 * f + c); gl_FragColor = vec4(col, 1.); }`,
  mars: `void main(){ ${DIR} float n = fbm(d * 2.6 + 2.), f = fbm(d * 13.); vec3 c = mix(vec3(.52,.2,.08), vec3(.17,.07,.045), smoothstep(.48, .6, n)); c = mix(c, vec3(.72,.38,.2), smoothstep(.52, .7, fbm(d * 4. + 8.)) * .6); c *= .6 + .85 * f; float canyon = smoothstep(.03, .0, abs(lat + .14 + (f - .47) * .12)) * smoothstep(.75, .3, abs(lon - .2)); c *= 1. - canyon * .75; c = mix(c, vec3(.85), smoothstep(1.32, 1.4, abs(lat) + (n - .5) * .3)); gl_FragColor = vec4(c, 1.); }`,
  jupiter: `void main(){ ${DIR} float turb = fbm(vec3(d.xz * 4., lat * 20.)) - .47; float y = lat + turb * .05 + (fbm(vec3(d * 13.)) - .47) * .035; vec2 sp = vec2((lon - .4) / .27, (lat + .38) / .13); float sr = length(sp + turb * .3); y += exp(-sr * sr * .7) * .07 * sign(sp.y);
    float b = sin(y * 21.) * .5 + sin(y * 47. + 1.) * .25 + sin(y * 90.) * .12; vec3 c = mix(vec3(.36,.19,.1), vec3(.82,.73,.6), smoothstep(-.4, .45, b)); c = mix(c, vec3(.62,.36,.2), smoothstep(.06, .0, abs(abs(y) - .19)) * .8); c = mix(c, vec3(.4,.38,.38), smoothstep(.9, 1.4, abs(lat))); c *= .78 + .5 * fbm(vec3(d.xz * 9., y * 65.)); c = mix(c, vec3(.62,.16,.07), smoothstep(1., .72, sr)); c = mix(c, vec3(.8,.68,.55), smoothstep(.14, .0, abs(sr - 1.12)) * .6); gl_FragColor = vec4(c, 1.); }`,
  saturn: `void main(){ ${DIR} float y = lat + (fbm(d * 5.) - .47) * .012; float b = sin(y * 17.) * .5 + sin(y * 41.) * .3; vec3 c = mix(vec3(.55,.42,.24), vec3(.85,.73,.5), smoothstep(-.6, .7, b)); c = mix(c, vec3(.45,.45,.42), smoothstep(1.15, 1.4, lat)); gl_FragColor = vec4(c, 1.); }`,
  neptune: `void main(){ ${DIR} float n = fbm(vec3(d.xz * 2., lat * 9.)); vec3 c = mix(vec3(.05,.16,.55), vec3(.14,.36,.82), n); vec2 s = vec2((lon - .3) / .25, (lat + .35) / .1); c *= 1. - .55 * exp(-dot(s, s)); c += vec3(.6) * smoothstep(.62, .75, fbm(vec3(d.xz * 5., lat * 34.))); gl_FragColor = vec4(c, 1.); }`,
};

function planet(r: THREE.WebGLRenderer, kind: keyof typeof SURFACE, radius: number, sun: THREE.Vector3, air: THREE.Color, airPower: number): THREE.Group {
  const mask = kind === 'earth' ? earthMask() : null, big = kind === 'earth' || kind === 'jupiter', map = bake(r, big ? 2048 : 1024, big ? 1024 : 512, SURFACE[kind], mask ? { uMask: { value: mask } } : {}).texture;
  const clouds = kind === 'earth' ? bake(r, 2048, 1024, `void main(){ ${DIR} vec3 q = d; float a = fbm(d * 2.4 + 5.) * 5.; q.xz += vec2(cos(a), sin(a)) * .1; float n = fbm(q * vec3(5., 9., 5.)) * .62 + fbm(q * 19.) * .38; float band = .06 * cos(lat * 6.); gl_FragColor = vec4(smoothstep(.47 - band, .68, n)); }`).texture : map;
  const m = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uClouds: { value: clouds }, uMask: { value: mask ?? map }, uSun: { value: sun }, uAir: { value: air }, uP: { value: airPower }, uEarth: { value: mask ? 1 : 0 }, uTime: { value: 0 } },
    vertexShader: 'varying vec3 vL, vN, vW; void main(){ vL = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uMap, uClouds, uMask; uniform vec3 uSun, uAir; uniform float uP, uEarth, uTime; varying vec3 vL, vN, vW;
    void main(){ vec3 d = normalize(vL), n = normalize(vN), v = normalize(cameraPosition - vW), s = normalize(uSun); vec2 uv = vec2(atan(-d.z, d.x) / 6.28318 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159 + .5);
      vec4 t = texture2D(uMap, uv); float l = dot(n, s), day = smoothstep(-.08, .25, l) * (.12 + .88 * max(l, 0.)); vec3 c = t.rgb;
      if (uEarth > .5) { float cl = texture2D(uClouds, uv + vec2(uTime * .0006, 0.)).r, sh = texture2D(uClouds, uv + vec2(uTime * .0006 + .002, -.0015)).r; c *= 1. - sh * .55; c = mix(c, vec3(.9), cl); float sp = pow(max(dot(reflect(-s, n), v), 0.), 60.) * (1. - t.a) * (1. - cl); vec3 night = texture2D(uMask, uv).g * vec3(2.6,1.25,.42) * smoothstep(.06, -.16, l) * (1. - cl * .75); c = c * day * 2.3 + sp * vec3(2.2,1.7,1.1) + night + vec3(.004,.007,.016); c += vec3(1.,.32,.1) * smoothstep(.13, .0, abs(l - .015)) * .12 * (.4 + cl); }
      else c *= day * 2.;
      float f = pow(1. - max(dot(n, v), 0.), 3.2); c += uAir * f * uP * smoothstep(-.25, .35, l); gl_FragColor = vec4(c, 1.); }`,
  });
  const g = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), m); g.add(ball); g.userData.ball = ball;
  if (airPower > 0.5) g.add(new THREE.Mesh(new THREE.SphereGeometry(radius * 1.035, 96, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { uSun: { value: sun }, uAir: { value: air } }, vertexShader: 'varying vec3 vN, vW; void main(){ vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'uniform vec3 uSun, uAir; varying vec3 vN, vW; void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float e = max(dot(-n, v), 0.); float l = dot(n, normalize(uSun)); vec3 warm = mix(vec3(1.6,.5,.15), uAir, smoothstep(-.05, .35, l)); gl_FragColor = vec4(warm * pow(e * 3.4, 2.) * smoothstep(-.3, .2, l) * 1.5, 1.); }' })));
  return g;
}

export function starfield(count: number, spread: number): THREE.Points {
  const p = new Float32Array(count * 3), c = new Float32Array(count * 3), s = new Float32Array(count), v = new THREE.Vector3(), tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.9, 0, 0.5));
  for (let i = 0; i < count; i++) {
    v.randomDirection(); if (i % 5 < 3) { v.y *= 0.14 + 0.2 * Math.random(); v.normalize(); } v.applyQuaternion(tilt).multiplyScalar(spread); v.toArray(p, i * 3);
    const k = Math.random(), b = 0.25 + Math.random() ** 6 * 3.2; c.set(k < 0.25 ? [1.1 * b, 0.75 * b, 0.5 * b] : k < 0.7 ? [b, b, b] : [0.6 * b, 0.75 * b, 1.25 * b], i * 3); s[i] = 1.1 + Math.random() ** 8 * 3.6;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms: {}, vertexShader: 'attribute vec3 color; attribute float aS; varying vec3 vC; void main(){ vC = color; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; gl_PointSize = aS; }', fragmentShader: 'varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5); gl_FragColor = vec4(vC * smoothstep(.5, .1, r), 1.); }' }));
  pts.frustumCulled = false; pts.renderOrder = -5; return pts;
}
export const glow = (color: THREE.Color, size: number, sharp = 1): THREE.Sprite => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.08 * sharp, 'rgba(255,255,255,.75)'); g.addColorStop(0.35, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(size); return s; };

export const SUN = new THREE.Vector3(-0.86, 0.12, -0.5).normalize();
/** Planets sit beside one straight flight line, so each one sweeps past the camera. Distances are squeezed. */
export function createSolar(r: THREE.WebGLRenderer) {
  const scene = new THREE.Scene(); scene.add(starfield(5200, 400));
  const put = (g: THREE.Object3D, x: number, y: number, z: number) => { g.position.set(x, y, z); scene.add(g); return g; };
  const earth = planet(r, 'earth', 1, SUN, new THREE.Color(0.22, 0.52, 1.3), 1.5); scene.add(earth);
  put(planet(r, 'moon', 0.27, SUN, new THREE.Color(0, 0, 0), 0), 1.35, 0.3, 6.5); put(planet(r, 'mars', 0.75, SUN, new THREE.Color(0.8, 0.35, 0.2), 0.4), -2, -0.45, 23);
  put(planet(r, 'jupiter', 7.4, SUN, new THREE.Color(0.7, 0.45, 0.3), 0.25), 12.5, 1.5, 62); const saturn = put(planet(r, 'saturn', 6, SUN, new THREE.Color(0.7, 0.55, 0.3), 0.25), -16, -3, 128) as THREE.Group; put(planet(r, 'neptune', 4.2, SUN, new THREE.Color(0.2, 0.4, 1.3), 0.7), 10, 4, 205);
  const ring = new THREE.Mesh(new THREE.RingGeometry(7.4, 14.2, 128, 1), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uSun: { value: SUN } }, vertexShader: 'varying vec3 vP, vW; void main(){ vP = position; vW = mat3(modelMatrix) * position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `${NOISE} varying vec3 vP, vW; uniform vec3 uSun; void main(){ float r = (length(vP.xy) - 7.4) / 6.8; float b = .45 + .55 * vnoise(vec3(r * 38., 1., 1.)); b *= .7 + .5 * vnoise(vec3(r * 130., 4., 1.)); float a = smoothstep(0., .05, r) * smoothstep(1., .96, r) * mix(.35, 1., smoothstep(.12, .3, r)); a *= 1. - .93 * smoothstep(.03, .02, abs(r - .66)); a *= 1. - .7 * smoothstep(.008, .004, abs(r - .9)); float along = dot(vW, uSun); float off = length(vW - along * uSun); float shade = along < 0. ? smoothstep(5.7, 6.2, off) : 1.; gl_FragColor = vec4(vec3(.95,.8,.6) * b * (.06 + 1.1 * shade), a * .93); }` }));
  ring.rotation.set(-1.25, 0.32, 0); saturn.add(ring); saturn.rotation.z = 0.2;
  const sun = glow(new THREE.Color(9, 7, 4.5), 26); sun.position.copy(SUN).multiplyScalar(150); scene.add(sun); const halo = glow(new THREE.Color(0.7, 0.35, 0.17), 100); halo.position.copy(sun.position); scene.add(halo);
  return { scene, earth, sun, update(time: number) { earth.children.forEach(o => { const u = ((o as THREE.Mesh).material as THREE.ShaderMaterial).uniforms; if (u.uTime) u.uTime.value = time; }); (earth.userData.ball as THREE.Mesh).rotation.y = -2.25 + time * 0.012; } };
}

type GalaxyKind = 'milkyway' | 'andromeda' | 'whirlpool' | 'sombrero' | 'cartwheel';
// Light and dust seen from above. rgb is light, a is how much dust hides what lies behind.
const GALAXY_SHAPE: Record<GalaxyKind, string> = {
  // Thick central bar; two major arms leave its ends, two weaker ones between them.
  milkyway: `float ph = a - log(max(r, .02) / .24) / tan(.23); float w = (fbm(vec3(p * 5., 2.)) - .47) * 1.5; float major = pow(.5 + .5 * cos(2. * (ph - .45) + w), 5.), minor = pow(.5 + .5 * cos(2. * (ph + 1.12) + w), 7.) * .2; float arms = (major + minor) * smoothstep(.2, .3, r) * smoothstep(1., .55, r);
    vec2 q = mat2(cos(.45), sin(.45), -sin(.45), cos(.45)) * p; float bar = exp(-pow(abs(q.x) / .25, 4.) - pow(q.y / .075, 2.)); col = vec3(.5,.68,1.25) * arms * (.5 + n) + vec3(1.35,.85,.45) * (bar * .95 + exp(-r * r * 260.) * 1.3) + vec3(.5,.42,.5) * exp(-r * 4.6) * .22; col += vec3(1.5,.25,.5) * smoothstep(.63, .75, fbm(vec3(p * 21., 5.))) * major * smoothstep(.22,.32,r) * 1.5; dust = pow(.5 + .5 * cos(2. * (ph - .22) + w), 9.) * smoothstep(.16, .3, r) * smoothstep(.95, .5, r) * (.35 + n);`,
  // Large golden middle, tightly wound arms, a strong ring of star birth.
  andromeda: `float ph = a - log(max(r, .02) / .2) / tan(.135); float w = (fbm(vec3(p * 6., 1.)) - .47) * 1.7; float arms = pow(.5 + .5 * cos(2. * ph + w), 3.) * smoothstep(.14, .3, r) * smoothstep(1., .5, r); float rg = exp(-pow((r - .5) / .055, 2.)); col = vec3(.55,.68,1.1) * (arms * .55 + rg * .75) * (.45 + n) + vec3(1.35,.95,.6) * (exp(-r * 6.5) * 1.5 + exp(-r * r * 260.) * 2.2) + vec3(.45,.4,.5) * exp(-r * 3.) * .45; dust = (exp(-pow((r - .42) / .035, 2.)) * .9 + pow(.5 + .5 * cos(2. * ph + w + 1.2), 8.) * smoothstep(.12, .3, r) * .8) * (.3 + n) * smoothstep(1., .7, r);`,
  // Two clean arms full of pink nurseries, and a small companion at the end of one.
  whirlpool: `float ph = a - log(max(r, .02) / .12) / tan(.37); float w = (fbm(vec3(p * 5., 3.)) - .47) * .9; float arms = pow(.5 + .5 * cos(2. * ph + w), 4.) * smoothstep(.06, .16, r) * smoothstep(.98, .6, r); col = vec3(.45,.72,1.3) * arms * (.6 + n) * 1.15 + vec3(1.3,.95,.6) * (exp(-r * 13.) * 1.6 + exp(-r * r * 500.) * 2.) + vec3(.4,.45,.7) * exp(-r * 3.6) * .4; col += vec3(1.9,.25,.6) * smoothstep(.56, .7, fbm(vec3(p * 17., 7.))) * arms * 1.9; dust = pow(.5 + .5 * cos(2. * (ph + .3) + w), 9.) * smoothstep(.05, .14, r) * smoothstep(.85, .5, r) * (.45 + n); float comp = length(p - vec2(.56,.74)); col += vec3(1.3,.85,.5) * (exp(-comp * 17.) * 1.3 + exp(-comp * comp * 1500.) * 1.5);`,
  // Smooth bright disc with a thick dark rim of dust.
  sombrero: `col = vec3(1.2,.95,.7) * (exp(-r * 4.5) * .9 + .16 * smoothstep(1., .8, r)) + vec3(1.,.85,.7) * exp(-pow((r - .72) / .06, 2.)) * .35; dust = smoothstep(.76, .83, r) * smoothstep(1., .95, r) * (.75 + .5 * n);`,
  // Bright inner ring, spokes, and an outer ring lit by new stars.
  cartwheel: `vec2 o = p - vec2(.05,.02); float ri = length(o); float w = (fbm(vec3(p * 5., 4.)) - .47); float outer = exp(-pow((r - .82 - w * .05) / .055, 2.)); float knots = smoothstep(.42, .68, fbm(vec3(cos(a) * 6., sin(a) * 6., 2.))); float inner = exp(-pow((ri - .2 - w * .04) / .035, 2.)); float sp = pow(.5 + .5 * sin(a * 11. + r * 9. + w * 9.), 5.) * smoothstep(.22, .32, r) * smoothstep(.82, .55, r); col = vec3(.5,.78,1.4) * outer * (.35 + 1.5 * knots) + vec3(1.7,.35,.6) * outer * smoothstep(.6, .72, fbm(vec3(p * 19., 1.))) * 1.6 + vec3(1.35,.75,.4) * (inner * .95 + exp(-ri * ri * 330.) * 2.4 + exp(-ri * 9.) * .5) + vec3(.75,.45,.6) * sp * .34 * (.5 + n) + vec3(.2,.17,.3) * smoothstep(.85, .2, r) * .35; dust = inner * .4 * n;`,
};
const PLANE_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
/** One galaxy, 2 units across: a baked disc for haze and dust, plus thousands of stars placed where it is bright. */
function galaxy(r: THREE.WebGLRenderer, kind: GalaxyKind, stars: number): THREE.Group {
  const shape = `void main(){ vec2 p = (vUv * 2. - 1.); float r = length(p), a = atan(p.y, p.x), n = fbm(vec3(p * 11., 3.)), dust = 0.; vec3 col = vec3(0.); ${GALAXY_SHAPE[kind]} col *= smoothstep(1., .9, r); gl_FragColor = vec4(max(col, 0.), clamp(dust, 0., 1.) * smoothstep(1., .92, r)); }`;
  const map = bake(r, 1024, 1024, shape), probe = bake(r, 256, 256, shape, {}, THREE.UnsignedByteType), px = new Uint8Array(256 * 256 * 4); r.readRenderTargetPixels(probe, 0, 0, 256, 256, px); probe.dispose();
  const g = new THREE.Group(), fade = { value: 1 };
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uMap: { value: map.texture }, uF: fade }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: PLANE_VERT, fragmentShader: 'uniform sampler2D uMap; uniform float uF; varying vec2 vUv; void main(){ vec4 t = texture2D(uMap, vUv); gl_FragColor = vec4(t.rgb * (1. - t.a * .85) * .8 * uF, t.a * .8 * uF); }' }));
  g.add(disc);
  const pos = new Float32Array(stars * 3), col = new Float32Array(stars * 3), size = new Float32Array(stars); let i = 0, tries = 0;
  while (i < stars && tries++ < stars * 60) {
    const u = Math.random(), v = Math.random(), k = ((v * 256 | 0) * 256 + (u * 256 | 0)) * 4, l = (px[k] + px[k + 1] + px[k + 2]) / 765; if (Math.random() > l * 1.5 + 0.004) continue;
    const x = u * 2 - 1, y = v * 2 - 1, rr = Math.hypot(x, y); if (rr > 1) continue; const th = 0.012 + 0.09 * Math.exp(-rr * 7), b = 0.35 + Math.random() ** 4 * 1.8, m = Math.max(40, px[k], px[k + 1], px[k + 2]);
    pos.set([x, y, (Math.random() + Math.random() - 1) * th], i * 3); col.set([px[k] / m * b, px[k + 1] / m * b, px[k + 2] / m * b], i * 3); size[i++] = 0.7 + Math.random() ** 5 * 2.6;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, i * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, i * 3), 3)); geo.setAttribute('aS', new THREE.BufferAttribute(size.subarray(0, i), 1));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uF: fade }, vertexShader: 'attribute vec3 color; attribute float aS; varying vec3 vC; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; float s = aS * 6. / -mv.z; vC *= min(1., s / 1.2); gl_PointSize = clamp(s, 1.2, 7.); }', fragmentShader: 'uniform float uF; varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5); gl_FragColor = vec4(vC * smoothstep(.5, .05, r) * uF, 1.); }' })); g.add(pts);
  const core: Record<GalaxyKind, [number, number]> = { milkyway: [0.4, 0.16], andromeda: [0.6, 0.3], whirlpool: [0.35, 0.25], sombrero: [1.5, 0.45], cartwheel: [0.35, 0.5] };
  const s = glow(new THREE.Color(1.3, 0.92, 0.58).multiplyScalar(core[kind][1]), core[kind][0]); g.add(s); if (kind === 'sombrero') { s.scale.set(1.7, 1.05, 1); s.renderOrder = -1; }
  return g;
}

export function createDeepSpace(r: THREE.WebGLRenderer) {
  const scene = new THREE.Scene(); scene.add(starfield(1600, 400));
  const make = (k: GalaxyKind, n: number, x: number, y: number, z: number, size: number, rot: [number, number, number]) => { const g = galaxy(r, k, n); g.position.set(x, y, z); g.scale.setScalar(size); g.rotation.set(...rot); scene.add(g); return g; };
  const milky = make('milkyway', 42000, 0, 0, 0, 10, [-1.12, 0, 0.4]);
  const others = { andromeda: make('andromeda', 26000, -7, 2, 60, 7, [-1.28, 0.25, 0.5]), whirlpool: make('whirlpool', 26000, 7, -1.5, 100, 6.4, [-0.35, -0.3, 0]), sombrero: make('sombrero', 12000, -5.5, 1, 140, 6, [-1.47, 0.08, 0.12]), cartwheel: make('cartwheel', 26000, 0, 0, 200, 9, [-0.55, 0.35, 0.2]) };
  // Hundreds of tiny far galaxies, as in deep-field pictures.
  const n = 900, dummy = new THREE.Object3D(), far = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv; varying vec3 vC; void main(){ vUv = uv * 2. - 1.; vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vUv; varying vec3 vC; void main(){ float r = length(vUv), a = atan(vUv.y, vUv.x); float s = .5 + .5 * cos(2. * a - 7. * r); gl_FragColor = vec4(vC * (exp(-r * 9.) * 1.6 + exp(-r * 3.4) * s * .5) * smoothstep(1., .6, r), 1.); }' }), n), c = new THREE.Color();
  for (let i = 0; i < n; i++) { const z = -60 + Math.random() * 330, a = Math.random() * 7, d = 22 + Math.random() * 90; dummy.position.set(Math.cos(a) * d, Math.sin(a) * d, z); dummy.rotation.set(Math.random() * 6, Math.random() * 6, 0); dummy.scale.setScalar(0.6 + Math.random() ** 3 * 3.4); dummy.updateMatrix(); far.setMatrixAt(i, dummy.matrix); far.setColorAt(i, Math.random() < 0.5 ? c.setRGB(1.1, 0.8, 0.5) : c.setRGB(0.55, 0.7, 1.2)); }
  far.frustumCulled = false; scene.add(far);
  return { scene, milky, ...others, update(dt: number) { milky.rotateZ(dt * 0.02); others.whirlpool.rotateZ(dt * 0.03); others.cartwheel.rotateZ(dt * 0.02); others.andromeda.rotateZ(dt * 0.02); } };
}

/** Full-screen wormhole. uMode 0: the sphere hanging in space. 1: inside the tunnel. */
export function createWormhole() {
  const scene = new THREE.Scene(), u = { uTime: { value: 0 }, uNear: { value: 0 }, uIn: { value: 0 }, uAspect: { value: 1.8 } };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: QUAD, fragmentShader: `${NOISE} varying vec2 vUv; uniform float uTime, uNear, uIn, uAspect;
    vec3 stars(vec3 d, float s){ vec3 q = d * s, i = floor(q), f = fract(q) - .5; float h = hash1(i); vec3 o = (vec3(hash1(i + 3.), hash1(i + 7.), hash1(i + 11.)) - .5) * .6; float b = smoothstep(.13, .0, length(f - o)) * step(.86, h); return mix(vec3(1.,.75,.5), vec3(.6,.8,1.2), fract(h * 57.)) * b * (1. + 5. * fract(h * 91.)); }
    vec3 here(vec3 d){ float band = exp(-pow(dot(d, normalize(vec3(.3,1.,.2))) * 3.2, 2.)); return stars(d, 26.) + stars(d, 47.) * .6 + vec3(.1,.06,.13) * band * (.25 + 1.5 * fbm(d * 5.)); }
    vec3 there(vec3 d){ float band = exp(-pow(dot(d, normalize(vec3(-.5,.8,.4))) * 2., 2.)); return stars(d, 22.) * 1.3 + mix(vec3(.05,.12,.3), vec3(.95,.45,.2), fbm(d * 3. + 2.)) * band * (.25 + 1.5 * fbm(d * 7.)) + vec3(1.8,1.2,.7) * exp(-6. * length(d - normalize(vec3(.35,.2,1.)))); }
    void main(){ vec2 p = (vUv * 2. - 1.) * vec2(uAspect, 1.); vec3 col;
      if (uIn < .001) { float R = mix(.12, 2.6, uNear * uNear), r = length(p); vec2 c = p / max(r, 1e-4); vec3 d = normalize(vec3(p * .75, 1.));
        if (r > R) { float bend = R * R / r; vec2 q = c * (r - bend * 1.15); d = normalize(vec3(q * .75, 1.)); col = here(d) * (1. + 1.4 * smoothstep(R * 1.5, R, r)); }
        else { float k = r / R; vec2 q = c * (asin(k) * .95 + pow(k, 9.) * 2.2); q = mat2(cos(uTime * .06), sin(uTime * .06), -sin(uTime * .06), cos(uTime * .06)) * q; col = there(normalize(vec3(q, 1.2 - k * .9))) * 1.4; col *= 1. - .25 * pow(k, 6.); }
        col += vec3(.75,.85,1.4) * exp(-abs(r - R) / R * 26.) * .75;
      } else { float t = uTime * 1.7; vec2 bendy = vec2(sin(t * .55), cos(t * .43)) * .34; vec2 q = p - bendy * (1. - exp(-length(p) * .8)); q -= bendy * .25; float r = length(q) + 1e-3, a = atan(q.y, q.x) + .35 / r * .3 + t * .16; float z = .62 / r + t * 3.; vec3 tube = vec3(cos(a) * 2., sin(a) * 2., z * .42);
        float n = fbm(tube + vec3(0., 0., fbm(tube * 1.6) * .8)), streak = pow(vnoise(vec3(cos(a) * 17., sin(a) * 17., z * .32)), 5.); vec3 a1 = mix(vec3(.06,.1,.42), vec3(.95,.42,.18), smoothstep(.36, .66, n)); a1 = mix(a1, vec3(.5,.9,1.6), smoothstep(.6, .78, fbm(tube * 2.3 + 6.)));
        col = a1 * (.25 + 1.5 * n * n * 2.) * smoothstep(0., .5, r) + streak * vec3(1.6,1.9,2.6) * 1.9 * smoothstep(.05, .5, r); float ring = smoothstep(.9, 1., sin(z * 1.6)); col += ring * vec3(.5,.35,.9) * .5 * r; col = pow(col * .5, vec3(1.35)); col += vec3(2.8,2.5,2.2) * exp(-r * (17. - 14. * smoothstep(.75, 1., uIn))); }
      gl_FragColor = vec4(col, 1.); }` }));
  quad.frustumCulled = false; quad.renderOrder = -20; scene.add(quad);
  return { scene, u };
}
