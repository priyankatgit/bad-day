import * as THREE from 'three';
import { NOISE } from '../render/glsl';
import { bake, DIR, windMap } from './bake';
import { CITIES, LAND } from './coast';
import { SATURN_UP } from './route';

/** Red: land. Green: city lights, spread along coasts and roads. */
function earthMask(): THREE.CanvasTexture {
  const W = 4096, H = 2048, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true })!; x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  const px = (lon: number) => (lon + 180) / 360 * W, py = (lat: number) => (90 - lat) / 180 * H, rnd = (() => { let k = 11; return () => (k = (k * 16807) % 2147483647) / 2147483647; })();
  x.fillStyle = '#f00'; x.filter = 'blur(9px)'; for (const l of LAND) { x.beginPath(); for (let i = 0; i < l.length; i += 2) x.lineTo(px(l[i]), py(l[i + 1])); x.closePath(); x.fill(); }
  x.fillStyle = '#000'; for (const [lon, lat, rx, ry] of [[-86, 45, 44, 24], [51, 42, 26, 52], [34, 43, 56, 18], [-86, 59, 80, 52]]) { x.beginPath(); x.ellipse(px(lon), py(lat), rx, ry, 0, 0, 7); x.fill(); }
  x.filter = 'none'; const red = x.getImageData(0, 0, W, H).data, land = (a: number, b: number) => red[((Math.max(0, Math.min(H - 1, b | 0)) * W + ((a | 0) + W) % W)) * 4] > 118; x.globalCompositeOperation = 'lighter';
  const dot = (a: number, b: number, s: number, l: number) => { if (land(a, b)) { x.fillStyle = `rgba(0,255,0,${l})`; x.fillRect(a, b, s, s); } };
  const n = CITIES.length / 2, at = (i: number) => [px(CITIES[i * 2]), py(CITIES[i * 2 + 1])], bell = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  for (let i = 0; i < n; i++) { const [a, b] = at(i); for (let k = 0; k < 420; k++) { const q = rnd() * 6.283, r = rnd() ** 3.2 * 46; dot(a + Math.cos(q) * r * 1.2, b + Math.sin(q) * r, rnd() < 0.25 ? 2 : 1.2, 0.75 * (1 - r / 52) * rnd()); }
    // Roads and small towns towards the neighbours.
    for (let j = 0; j < n; j++) { const [e, f] = at(j), l = Math.hypot(e - a, f - b); if (j === i || l > 190) continue; const bx = bell() * 26, by = bell() * 26; for (let k = 0; k < l * 0.55; k++) { const t = rnd(), s = Math.sin(t * Math.PI); dot(a + (e - a) * t + bx * s + bell() * 2.4, b + (f - b) * t + by * s + bell() * 2.4, 1.1, 0.4 * rnd() ** 2 + 0.05); } } }
  for (let k = 0; k < 26000; k++) { const [a, b] = at(rnd() * n | 0), t = rnd() < 0.3 ? 3 : 1; const u = a + bell() * 150, v = b + bell() * 120; for (let q = 0; q < t; q++) dot(u + bell() * 3, v + bell() * 3, 1.1, rnd() ** 3 * 0.55 + 0.04); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

// Where the gas came from, after the wind has carried it. d1, lon1, lat1 are the older place.
const BLOWN = `${DIR} vec2 from = texture2D(uWind, vUv).xy; float lon1 = lon + from.x * 6.28318, lat1 = clamp(lat + from.y * 3.14159, -1.5708, 1.5708); vec3 d1 = vec3(cos(lat1) * cos(lon1), sin(lat1), -cos(lat1) * sin(lon1));`;
const WIND: Record<string, [string, string, number?]> = {
  jupiter: [`float edge = pow(abs(cos(lat * 10.5)), 2.) * smoothstep(1.35, .7, abs(lat)) + .35; float s = (fbm(vec3(d.xz * 9., lat * 17.)) - .47) * .042 * edge + (fbm(vec3(d.xz * 21. + 4., lat * 38.)) - .47) * .013; vec2 g = vec2((lon - .4) / .25, (lat + .385) / .125); s *= 1. - exp(-dot(g, g) * .5) * .5; s += .075 * exp(-dot(g, g) * 1.15);
    vec2 wk = vec2((lon - 1.05) / .5, (lat + .33) / .1); s += (fbm(vec3(d.xz * 15., lat * 26. + 9.)) - .47) * .075 * exp(-dot(wk, wk)); for (int i = 0; i < 8; i++) { float f = float(i); vec2 o = vec2((lon + 2.6 - f * .62 - .2 * sin(f * 3.)) / .075, (lat + .6 + .012 * sin(f * 5.)) / .042); s += .011 * exp(-dot(o, o)); } for (int i = 0; i < 5; i++) { float f = float(i); vec2 o = vec2((lon + 1.9 - f * .9) / .11, (lat - .33) / .035); s -= .009 * exp(-dot(o, o)); } return s;`, '.42 * sin(lat * 21.) * smoothstep(1.4, .9, abs(lat))'],
  saturn: ['return (fbm(vec3(d.xz * 8., lat * 24.)) - .47) * .012 + (fbm(vec3(d.xz * 20., lat * 60.)) - .47) * .004;', '.3 * sin(lat * 19.)'],
  venus: ['return (fbm(d * 2.4) - .47) * .32 + (fbm(d * 7. + 3.) - .47) * .06;', '1.5 * cos(lat) * cos(lat)'],
  neptune: ['vec2 g = vec2((lon - .3) / .26, (lat + .36) / .11); return (fbm(vec3(d.xz * 5., lat * 13.)) - .47) * .05 + (fbm(vec3(d.xz * 16., lat * 40.)) - .47) * .01 + .08 * exp(-dot(g, g));', '.9 * cos(lat * 5.)'],
  uranus: ['return (fbm(vec3(d.xz * 4., lat * 12.)) - .47) * .02;', '.3 * cos(lat * 4.)'],
  clouds: ['float s = (fbm(d * 2.6) - .47) * .085 + (fbm(d * 7. + 3.) - .47) * .016; for (int i = 0; i < 11; i++) { float f = float(i); vec3 c = normalize(vec3(sin(f * 2.4), (mod(f, 2.) - .5) * (.5 + .5 * fract(f * .37)), cos(f * 2.4))); float q = distance(d, c) / (.09 + .06 * fract(f * .71)); s += sign(c.y) * .034 * exp(-q * q); } return s;', '.16 * sin(abs(lat) * 5. - 1.2)'],
};
const SURFACE: Record<string, string> = {
  earth: `uniform sampler2D uMask; void main(){ ${DIR} vec2 w = vec2(fbm(d * 9.) - .47, fbm(d * 9. + 9.) - .47) * vec2(.028, .05); float m = texture2D(uMask, vUv + w).r + (fbm7(d * 26.) - .5) * .5; float land = smoothstep(.44, .52, m);
    float h = fbm7(d * 6. + 3.), dry = smoothstep(.55, .1, abs(abs(lat) - .38) * 2.6) * smoothstep(.36, .56, fbm(d * 2.6 + 4.)), ice = smoothstep(1.08, 1.25, abs(lat) + h * .2), rough = fbm7(d * 40.);
    vec3 g = mix(vec3(.022,.066,.016), vec3(.085,.1,.03), h); g = mix(g, vec3(.4,.26,.125), dry); g = mix(g, vec3(.19,.15,.11), smoothstep(.54, .7, fbm7(d * 15.))); g *= .55 + .9 * rough; vec3 sea = mix(vec3(.003,.014,.055), vec3(.01,.085,.14), smoothstep(.16, .46, m));
    vec3 c = mix(sea, g, land); c = mix(c, vec3(.75,.8,.86) * (.7 + .5 * rough), ice); gl_FragColor = vec4(c, land); }`,
  // Old seas of dark lava, bright broken highlands, and rays thrown out by a few young craters. a is height.
  moon: `void main(){ ${DIR} float sea = smoothstep(.47, .56, fbm7(d * 1.6 + 3.3) + .04 * sin(lon * 2.)), rough = fbm7(d * 24.); float h = craters(d, 2.6, 7, .55, 2.) * mix(1., .4, sea) + (fbm7(d * 9.) - .5) * mix(.055, .008, sea); float ray = 0.;
    for (int i = 0; i < 6; i++) { float f = float(i); vec3 c = normalize(vec3(sin(f * 2.1 + .6), cos(f * 1.7) * .7, cos(f * 2.9))); float q = distance(d, c); vec3 e = normalize(cross(c, vec3(.3,1.,.2))), g = cross(c, e); float an = atan(dot(d, g), dot(d, e)); ray += pow(vnoise(vec3(an * 6., f * 9., 1.)), 3.) * exp(-q * 5.) * .9 + smoothstep(.05, .02, q) * .5; float x = q / .035; h += ((x < 1. ? (x * x - 1.) * .62 : 0.) + exp(-pow((x - 1.) / .17, 2.)) * .3) * .035 * step(x, 2.); }
    vec3 c = mix(vec3(.33,.315,.29), vec3(.085,.084,.086), sea) * (.55 + .9 * rough) + ray * .16; gl_FragColor = vec4(c, h * 8.); }`,
  mercury: `void main(){ ${DIR} float smoothen = smoothstep(.5, .62, fbm(d * 2. + 8.)), rough = fbm7(d * 26.); float h = craters(d, 2.9, 7, .75, 31.) * mix(1., .55, smoothen) + (fbm7(d * 8.) - .5) * .05; h -= .012 * smoothstep(.03, .0, abs(fbm(d * 1.9 + 5.) - .47)); float ray = pow(vnoise(vec3(atan(d.z, d.x) * 9., 2., 1.)), 4.) * exp(-length(d.xz) * 3.5) * step(0., d.y); vec3 c = mix(vec3(.24,.19,.15), vec3(.13,.115,.105), smoothen) * (.5 + rough) + ray * .3; gl_FragColor = vec4(c, h * 8.); }`,
  // Rust and dark sand, the great canyon, four volcanoes and an ice cap.
  mars: `void main(){ ${DIR} float n = fbm7(d * 2.3 + 2.), rough = fbm7(d * 20.), old = smoothstep(.1, -.35, lat + (n - .5)); float h = craters(d, 3.4, 6, .3, 57.) * (.25 + .75 * old) + (fbm7(d * 7. + 5.) - .5) * .075;
    float line = lat + .13 + (fbm(d * 7.) - .47) * .16 + .12 * sin(lon * 1.8), reach = smoothstep(1.05, .7, abs(lon - .15)); float cut = smoothstep(.055, .018, abs(line)) * reach, side = smoothstep(.12, .0, abs(line)) * smoothstep(.5, .62, fbm7(d * 16.)) * reach; h -= cut * .075 + side * .03;
    for (int i = 0; i < 4; i++) { vec2 o = i == 0 ? vec2(-1.35, .32) : vec2(-.92 + .1 * float(i), -.16 + .17 * float(i)); vec2 q = vec2((lon - o.x) * cos(lat), lat - o.y); float x = length(q) / (i == 0 ? .17 : .09); h += (i == 0 ? .1 : .055) * (exp(-x * x * 1.6) - .5 * smoothstep(.17, .12, x)); }
    vec3 c = mix(vec3(.4,.145,.05), vec3(.13,.055,.035), smoothstep(.47, .63, n + (rough - .5) * .2)); c = mix(c, vec3(.52,.24,.11), smoothstep(.46, .72, fbm7(d * 3.4 + 8.)) * .6); c = mix(c, vec3(.2,.08,.04), cut * .6); c *= .5 + rough; c = mix(c, vec3(.78,.76,.73), smoothstep(1.3, 1.36, abs(lat) + (n - .5) * .24)); gl_FragColor = vec4(c, h * 8.); }`,
  jupiter: `uniform sampler2D uWind; void main(){ ${BLOWN} vec2 g = vec2((lon - .4) / .25, (lat + .385) / .125); float sr = length(g); float y = lat1; float b = sin(y * 21. + .5) * .5 + sin(y * 43. + 1.) * .24 + sin(y * 89.) * .13; float fine = fbm7(vec3(d1.xz * 7., y * 70.)), curl = fbm7(vec3(d1.xz * 13., y * 30. + 5.));
    vec3 cream = vec3(.6,.49,.36), white = vec3(.7,.64,.54), tan1 = vec3(.42,.25,.14), brown = vec3(.25,.1,.045); vec3 c = mix(tan1, cream, smoothstep(-.35, .3, b)); c = mix(c, white, smoothstep(.3, .75, b + (curl - .5) * .5)); float belt = smoothstep(.085, .03, abs(y - .2)) * .95 + smoothstep(.07, .03, abs(y + .23)) * .85 + smoothstep(.03, .01, abs(y - .47)) * .5 + smoothstep(.03, .01, abs(y + .52)) * .45; c = mix(c, brown, clamp(belt * (.45 + 1.1 * curl), 0., 1.)); c = mix(c, vec3(.36,.4,.45), smoothstep(.03, .0, abs(y - .1)) * smoothstep(.48, .62, curl) * .7);
    c *= .48 + 1.05 * fine; c = mix(c, c * vec3(1.12,.86,.66), smoothstep(.46, .66, fbm(vec3(d1.xz * 3., y * 24. + 3.))) * .55); c = mix(c, vec3(.27,.27,.28) * (.55 + .95 * curl), smoothstep(.8, 1.25, abs(lat)) * .85);
    vec3 spot = mix(vec3(.62,.21,.1), vec3(.74,.4,.26), smoothstep(.35, .65, curl)) * (.62 + .75 * fine); spot = mix(spot, vec3(.5,.13,.06), smoothstep(.55, .1, sr) * .5); c = mix(c, vec3(.8,.72,.6) * (.6 + .75 * fine), smoothstep(1.75, 1.25, sr) * .75); c = mix(c, spot, smoothstep(1.1, .9, sr + (curl - .5) * .14)); gl_FragColor = vec4(c, 1.); }`,
  saturn: `uniform sampler2D uWind; void main(){ ${BLOWN} float y = lat1, b = sin(y * 17.) * .4 + sin(y * 37. + 2.) * .3 + sin(y * 71.) * .18, fine = fbm7(vec3(d1.xz * 5., y * 90.)); vec3 c = mix(vec3(.45,.32,.17), vec3(.74,.61,.39), smoothstep(-.6, .7, b)); c = mix(c, vec3(.78,.69,.5), smoothstep(.16, .0, abs(y)) * .7); c *= .76 + .48 * fine; c = mix(c, vec3(.33,.36,.35), smoothstep(1.05, 1.4, lat)); gl_FragColor = vec4(c, 1.); }`,
  venus: `uniform sampler2D uWind; void main(){ ${BLOWN} float bow = abs(lat) * 1.5; vec3 q = vec3(cos(lon1 + bow) * 1.3, lat1 * 4.4, sin(lon1 + bow) * 1.3); float n = fbm7(q * 1.6), f = fbm7(q * 5. + n * 2.); vec3 c = mix(vec3(.36,.2,.07), vec3(.85,.67,.39), smoothstep(.3, .68, n * .65 + f * .35)); c = mix(c, vec3(.88,.78,.56), smoothstep(.56, .74, f) * .6); c = mix(c, vec3(.82,.74,.55), smoothstep(.95, 1.4, abs(lat))); gl_FragColor = vec4(c, 1.); }`,
  uranus: `uniform sampler2D uWind; void main(){ ${BLOWN} float b = fbm7(vec3(d1.xz * .9, lat1 * 8.)), f = fbm7(vec3(d1.xz * 5., lat1 * 34.)); vec3 c = mix(vec3(.2,.47,.54), vec3(.42,.7,.74), smoothstep(-.7, 1.3, lat) * .75 + (b - .5) * .7); c *= .88 + .24 * f; c += vec3(.3,.34,.34) * .55 * smoothstep(.62, .78, f) * smoothstep(.55, .7, b + .1); gl_FragColor = vec4(c, 1.); }`,
  neptune: `uniform sampler2D uWind; void main(){ ${BLOWN} float n = fbm7(vec3(d1.xz * 2., lat1 * 9.)), f = fbm7(vec3(d1.xz * 7., lat1 * 46.)); vec3 c = mix(vec3(.02,.08,.36), vec3(.08,.25,.62), smoothstep(.3, .7, n)) * (.75 + .5 * f); vec2 s = vec2((lon - .3) / .25, (lat + .36) / .1); float q = dot(s, s); c *= 1. - .62 * exp(-q * 1.4); float white = smoothstep(.57, .72, f) * smoothstep(.44, .62, fbm(vec3(d1.xz * 2.2, lat * 7. + 3.))); white += smoothstep(.45, .7, f) * exp(-pow((lat + .49) / .025, 2.)) * smoothstep(.5, .1, abs(lon - .3)); c += vec3(.66,.72,.8) * white * .85; gl_FragColor = vec4(c, 1.); }`,
  io: `void main(){ ${DIR} float n = fbm7(d * 3.), f = fbm7(d * 9.); vec3 c = mix(vec3(.72,.55,.13), vec3(.75,.68,.42), smoothstep(.4, .6, n)); c = mix(c, vec3(.5,.2,.06), smoothstep(.55, .68, f) * .8 + smoothstep(1., 1.3, abs(lat)) * .6); c *= .6 + .8 * f; for (int i = 0; i < 26; i++) { float k = float(i); vec3 o = normalize(vec3(sin(k * 2.4), cos(k * 1.3), cos(k * 3.7))); float q = distance(d, o); c *= 1. - .85 * smoothstep(.06, .025, q); c += vec3(.35,.1,.02) * exp(-pow((q - .11) / .03, 2.)) * step(.7, fract(k * .37)); } gl_FragColor = vec4(c, 0.); }`,
  europa: `void main(){ ${DIR} float f = fbm7(d * 11.); float l1 = abs(fbm(d * 2.3) - .47), l2 = abs(fbm(d * 3.7 + 5.) - .47), l3 = abs(fbm(d * 6.5 + 9.) - .47); float crack = smoothstep(.012, .0, l1) + smoothstep(.009, .0, l2) * .8 + smoothstep(.008, .0, l3) * .5; vec3 c = vec3(.68,.64,.55) * (.65 + .6 * f); c = mix(c, vec3(.34,.17,.09), clamp(crack, 0., 1.) * .75); gl_FragColor = vec4(c, -crack * .01); }`,
};
/** How each world catches the light: brightness, how much its edge darkens, and how strongly its hills throw shade. */
const LIGHT: Record<string, { gain: number; edge: number; relief: number; flow: number }> = {
  earth: { gain: 2.3, edge: 0, relief: 0, flow: 0 }, moon: { gain: 2, edge: 0, relief: 1.15, flow: 0 }, mercury: { gain: 2.9, edge: 0, relief: 1.15, flow: 0 }, venus: { gain: 0.9, edge: 0.35, relief: 0, flow: 0.7 }, mars: { gain: 1.45, edge: 0.15, relief: 1.1, flow: 0 },
  jupiter: { gain: 0.98, edge: 0.75, relief: 0, flow: 1 }, saturn: { gain: 0.95, edge: 0.6, relief: 0, flow: 0.6 }, uranus: { gain: 0.95, edge: 0.6, relief: 0, flow: 0.4 }, neptune: { gain: 1.25, edge: 0.5, relief: 0, flow: 1.2 }, io: { gain: 1.1, edge: 0, relief: 0, flow: 0 }, europa: { gain: 1.1, edge: 0, relief: 0.5, flow: 0 },
};
/** The thin line of colour where day turns to night. On Mars the sunset is blue. */
const DUSK: Partial<Record<World, [number, number, number]>> = { earth: [1.5, 0.5, 0.16], venus: [1.3, 0.72, 0.28], mars: [0.4, 0.55, 0.85] };
/** Worlds without hills fit in a quarter of the memory: the square root keeps the dark tones smooth. */
const PACK = (frag: string) => frag.replace('void main()', 'void surf()') + ' void main(){ surf(); gl_FragColor.rgb = sqrt(max(gl_FragColor.rgb, 0.)); }';
export type World = 'earth' | 'moon' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune' | 'io' | 'europa';

export function planet(r: THREE.WebGLRenderer, kind: World, radius: number, sun: THREE.Vector3, air: THREE.Color, airPower: number): THREE.Group {
  const mask = kind === 'earth' ? earthMask() : null, small = kind === 'io' || kind === 'europa', rocky = LIGHT[kind].relief > 0, W = small ? 1024 : rocky || kind === 'uranus' || kind === 'saturn' || kind === 'neptune' ? 3072 : 4096, wind = WIND[kind] ? windMap(r, ...WIND[kind]) : null;
  const map = bake(r, W, W / 2, PACK(SURFACE[kind]), { ...(mask ? { uMask: { value: mask } } : {}), ...(wind ? { uWind: { value: wind } } : {}) }, rocky ? THREE.HalfFloatType : THREE.UnsignedByteType, true).texture; wind?.dispose(); const dusk = new THREE.Color(...(DUSK[kind] ?? [air.r * 0.35, air.g * 0.35, air.b * 0.35]));
  let clouds: THREE.Texture = map; if (mask) { const w = windMap(r, ...WIND.clouds); clouds = bake(r, 4096, 2048, `uniform sampler2D uWind; void main(){ ${BLOWN} float n = fbm7(d1 * vec3(3.4, 5.4, 3.4) + 5.), f = fbm7(mix(d1, d, .35) * 13.), wisp = fbm7(mix(d1, d, .6) * vec3(38., 60., 38.)); float band = .07 * cos(lat * 6.) - .035 * smoothstep(.75, 1.2, abs(lat)); float k = n * .52 + f * .3 + wisp * .18; float thick = smoothstep(.49 - band, .64 - band * .5, k), puffs = smoothstep(.5, .66, f * .45 + wisp * .55) * smoothstep(.4, .52, n) * .55; gl_FragColor = vec4(max(thick * (.45 + .85 * wisp), puffs)); }`, { uWind: { value: w } }, THREE.UnsignedByteType, true).texture; w.dispose(); }
  const L = LIGHT[kind], m = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uClouds: { value: clouds }, uMask: { value: mask ?? map }, uSun: { value: sun }, uAir: { value: air }, uDusk: { value: dusk }, uP: { value: airPower }, uTime: { value: 0 }, uRing: { value: kind === 'saturn' ? SATURN_UP : new THREE.Vector3() }, uAt: { value: new THREE.Vector3() }, uR: { value: radius }, uDim: { value: 1 }, uMoons: { value: [new THREE.Vector4(), new THREE.Vector4()] } },
    defines: { ...(mask ? { EARTH: 1 } : {}), ...(rocky ? { ROCK: 1 } : {}), ...(L.flow ? { GAS: 1 } : {}), ...(kind === 'saturn' ? { RINGED: 1 } : {}), ...(kind === 'jupiter' ? { MOONS: 1 } : {}) },
    vertexShader: 'varying vec3 vL, vN, vW, vT; void main(){ vL = position; vN = mat3(modelMatrix) * normal; vT = mat3(modelMatrix) * vec3(position.z, 0., -position.x); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uMap, uClouds, uMask; uniform vec3 uSun, uAir, uDusk, uRing, uAt; uniform vec4 uMoons[2]; uniform float uP, uTime, uR, uDim; varying vec3 vL, vN, vW, vT; ${NOISE}
    void main(){ vec3 d = normalize(vL), n = normalize(vN), n0 = n, v = normalize(cameraPosition - vW), s = normalize(uSun); vec2 uv = vec2(atan(-d.z, d.x) / 6.28318 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159 + .5); float lat = (uv.y - .5) * 3.14159, cl = max(cos(lat), .08);
      // Sizes on the map worked out from the ball itself, so there is no seam where the map meets.
      vec3 gx = dFdx(d), gy = dFdy(d); float flat2 = max(dot(d.xz, d.xz), 1e-3); vec2 ux = vec2((d.z * gx.x - d.x * gx.z) / flat2 / 6.28318, gx.y / cl / 3.14159), uy = vec2((d.z * gy.x - d.x * gy.z) / flat2 / 6.28318, gy.y / cl / 3.14159); float mu = max(dot(n, v), 0.); vec3 c;
      #ifdef EARTH
        vec4 t = textureGrad(uMap, uv, ux, uy); t.rgb *= t.rgb; float l = dot(n, s), day = smoothstep(-.1, .28, l) * (.1 + .9 * max(l, 0.)); vec2 go = vec2(uTime * .0006, 0.); float cloud = textureGrad(uClouds, uv + go, ux, uy).r, sh = textureGrad(uClouds, uv + go + vec2(.0016, -.0012), ux, uy).r, up = textureGrad(uClouds, uv + go + vec2(-.0006, .0006), ux, uy).r; c = t.rgb * (1. - sh * .6); c = mix(c, vec3(.86,.88,.92) * (.72 + clamp((cloud - up) * 2.6, -.3, .5)), cloud);
        float sp = pow(max(dot(reflect(-s, n), v), 0.), 70.) * (1. - t.a) * (1. - cloud); vec3 night = textureGrad(uMask, uv, ux, uy).g * vec3(3.4,1.75,.66) * smoothstep(.05, -.14, l) * (1. - cloud * .7); vec3 warm = mix(vec3(1.25,.5,.2), vec3(1.), smoothstep(-.02, .3, l)); c = c * day * warm * ${L.gain.toFixed(2)} + sp * vec3(2.2,1.7,1.1) + night + vec3(.0025,.0045,.011) * (.4 + cloud);
      #else
        #ifdef GAS
          float still = ${kind === 'jupiter' ? 'smoothstep(.17, .3, abs(lat + .385))' : '1.'}; uv.x += ${(L.flow * 0.0011).toFixed(5)} * uTime * sin(lat * 21.) * still; vec3 t = textureGrad(uMap, uv, ux, uy).rgb; t *= t; t *= 1. + (vnoise(vec3(d.xz * 60. + sin(lat * 21.) * uTime * .012, d.y * 260.)) - .5) * ${kind === 'jupiter' || kind === 'saturn' ? '.2' : '.05'} * smoothstep(.1, .5, mu);
        #else
          vec3 t = textureGrad(uMap, uv, ux, uy).rgb; t *= t;
        #endif
        #ifdef ROCK
          float e = 1. / ${W}.; vec2 hs = vec2(textureGrad(uMap, uv + vec2(e, 0.), ux, uy).a - textureGrad(uMap, uv - vec2(e, 0.), ux, uy).a, textureGrad(uMap, uv + vec2(0., e * 2.), ux, uy).a - textureGrad(uMap, uv - vec2(0., e * 2.), ux, uy).a) / 8. / (vec2(6.28318 * cl, 3.14159 * 2.) * 2. * e);
          vec3 east = normalize(vT), north = cross(n, east); float grit = vnoise(d * 260.) * .6 + vnoise(d * 610.) * .4; t *= .66 + .68 * grit; float near = length(cameraPosition - vW) / uR; if (near < 1.) t *= 1. + (fbm(d * 95.) + fbm(d * 340.) * .8 - .85) * 1.1 * smoothstep(1., .3, near); hs += (vec2(vnoise(d * 330. + 3.), vnoise(d * 330. + 9.)) - .5) * .3; float close = smoothstep(.75, .2, near); if (close > 0.) { vec3 q = d * 46.; for (int k = 0; k < 3; k++) { vec3 id = floor(q); for (int i = 0; i < 8; i++) { vec3 o = id + vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1); float pick = hash1(o + 1.7); if (pick > .4) continue; vec3 to = q - (o + (vec3(hash1(o + 5.1), hash1(o + 9.4), hash1(o + 13.8)) - .5) * .6); float rad = .1 + .3 * pick / .4 * hash1(o + 3.3), x = length(to) / rad; if (x > 1.7) continue; float slope = x < 1. ? 1.15 * x : -1.5 * (1.7 - x) * smoothstep(1., 1.1, x); hs += slope * vec2(dot(to, normalize(vec3(d.z, 0., -d.x))), dot(to, cross(d, normalize(vec3(d.z, 0., -d.x))))) / rad * close * .55; } q = q * 2.7 + 11.; } }
          n = normalize(n - ${L.relief.toFixed(2)} * (hs.x * east + hs.y * north));
          float l = dot(n0, s), day = max(dot(n, s), 0.) * smoothstep(-.03, .1, l); c = t * day * ${L.gain.toFixed(2)} + t * vec3(.004,.006,.012);
        #else
          float l = dot(n, s), day = smoothstep(-.1, .3, l) * (.08 + .92 * max(l, 0.)); c = t * day * ${L.gain.toFixed(2)};
        #endif
        c *= mix(1., pow(mu, .6), ${L.edge.toFixed(2)});
        #ifdef RINGED
          float up = dot(s, uRing); vec3 q = vW - uAt; float k = -dot(q, uRing) / up; if (k > 0.) { float rr = length(q + s * k) / uR; float shade = smoothstep(1.24, 1.5, rr) * smoothstep(2.29, 2.26, rr) * (1. - .85 * smoothstep(.045, .03, abs(rr - 1.99))); c *= 1. - .85 * shade * (.7 + .3 * vnoise(vec3(rr * 60., 1., 1.))); }
        #endif
        #ifdef MOONS
          for (int i = 0; i < 2; i++) { vec3 q = uMoons[i].xyz - vW; if (dot(q, s) > 0.) c *= smoothstep(uMoons[i].w * .75, uMoons[i].w * 1.15, length(cross(q, s))); }
        #endif
      #endif
      float f = pow(1. - mu, 3.4), lit = dot(n0, s); vec3 rim = mix(uDusk, uAir, smoothstep(-.12, .3, lit)); c += rim * f * uP * smoothstep(-.3, .3, lit); gl_FragColor = vec4(c * uDim, 1.); }`,
  });
  const g = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(radius, small ? 64 : 200, small ? 40 : 130), m); g.add(ball); g.userData.ball = ball;
  // A shell of air. Seen from behind it burns: light bends through it towards the lens.
  if (airPower > 0.4) { const thick = radius > 3 ? 1.013 : kind === 'mars' ? 1.014 : 1.032; g.add(new THREE.Mesh(new THREE.SphereGeometry(radius * thick, 160, 100), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { uSun: { value: sun }, uAir: { value: air }, uDusk: { value: dusk }, uDim: m.uniforms.uDim, uP: { value: kind === 'earth' ? 1.5 : airPower } }, vertexShader: 'varying vec3 vN, vW; void main(){ vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uSun, uAir, uDusk; uniform float uDim, uP; varying vec3 vN, vW; void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW), s = normalize(uSun); float e = max(dot(-n, v), 0.) / ${Math.sqrt(1 - 1 / thick ** 2).toFixed(4)}; float l = dot(n, s), behind = pow(max(dot(-v, s), 0.), 6.); vec3 warm = mix(uDusk, uAir, smoothstep(-.08, .35, l)); gl_FragColor = vec4(warm * pow(clamp(e, 0., 1.), 2.6) * smoothstep(-.45, .2, l) * uP * uDim * (1. + 5. * behind), 1.); }` }))); }
  return g;
}
