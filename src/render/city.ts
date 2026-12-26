import * as THREE from 'three';
import { NOISE } from './glsl';

export interface Building { i: number; x: number; z: number; w: number; d: number; top: number }
const seeded = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
/** Where the moon is painted. The sky is baked into a cube, which mirrors it, so it is seen, and shines, from MOON_AT. */
export const MOON_DIR = 'normalize(vec3(-.42,.4,-1.))', MOON_AT = 'normalize(vec3(.42,.4,-1.))';

const euler = new THREE.Euler(), quat = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3(), pose = new THREE.Matrix4(), part = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
/** What stands on a roof: the building it belongs to, where, how big, and what it is (0 upper floors, 1 plain box, 2 mast). */
interface Extra { b: Building; x: number; z: number; up: number; w: number; h: number; d: number; kind: number }

const VERT = 'attribute vec2 aB; varying vec3 vP, vN, vL, vSz; varying vec2 vB; void main(){ mat3 m = mat3(instanceMatrix); vSz = vec3(length(m[0]), length(m[1]), length(m[2])); vL = (position + .5) * vSz; vec4 w = instanceMatrix * vec4(position, 1.); vP = w.xyz; vN = normal; vB = aB; gl_Position = projectionMatrix * viewMatrix * w; }';
const FRAG = `${NOISE} varying vec3 vP, vN, vL, vSz; varying vec2 vB; uniform float uTime, uBolt, uWhite; uniform vec3 uFog, uBoltDir; uniform sampler2D uNoise;
  // A lit room behind the glass: a box we look into, with a ceiling lamp, a back wall and things standing against it.
  vec3 room(vec2 f, vec3 d, float h){ vec3 p = vec3(f, 0.), t3 = (step(vec3(0.), d) - p) / (d + sign(d) * 1e-4 + 1e-6); float t = min(min(t3.x, t3.y), t3.z); vec3 q = p + d * t; vec3 c = vec3(.36,.33,.31);
    if (t >= t3.y) c = d.y < 0. ? vec3(.62) + 3.2 * step(abs(q.x - .5), .3) * step(abs(fract(q.z * 2.) - .5), .13) : vec3(.13);
    else if (t >= t3.z) { c = vec3(.5,.46,.42) * (.6 + .6 * h); c *= 1. - .8 * step(.45 + .42 * hash2(vec2(floor(q.x * 5.), h * 97.)), q.y); }
    return c * (1.1 - .5 * q.z); }
  void main(){
    float side = step(.5, abs(vN.x)), flatTop = step(.5, abs(vN.y)), seed = vB.x, dist = length(vP - cameraPosition); vec3 V = (vP - cameraPosition) / dist;
    vec2 uv = vec2(mix(vL.x, vL.z, side), vSz.y - vL.y); float wide = mix(vSz.x, vSz.z, side), kind = fract(seed * 7.31), rough = texture2D(uNoise, uv * .035 + seed).g, streak = texture2D(uNoise, vec2(uv.x * .12, uv.y * .011) + seed * 3.).b;
    vec3 wall = mix(vec3(.05,.052,.064), vec3(.078,.055,.048), step(.6, fract(seed * 3.7))) * (.42 + .75 * rough + .28 * (streak - .5));
    // The sky, the moon, the neon signs and the street far below all colour the walls.
    vec3 s1 = vP - vec3(-42., 13., -26.), s2 = vP - vec3(40., 12., -22.); vec3 light = vec3(.2,.21,.36) + vec3(1.25,.62,.5) * smoothstep(46., -34., vP.y) + vec3(.7,.62,.6) * max(0., dot(vN, ${MOON_AT})) + vec3(1.7,.14,.75) / (1. + dot(s1, s1) * .007) + vec3(.1,.75,1.2) / (1. + dot(s2, s2) * .007) + uBolt * vec3(1.6,1.9,2.8) * (.25 + .75 * max(0., dot(vN, uBoltDir)));
    vec3 col;
    if (flatTop > .5) { vec2 e = min(vL.xz, vSz.xz - vL.xz); float rim = min(e.x, e.y); col = wall * light * (rim < .5 ? 1.5 : .45 * smoothstep(.4, 1.8, rim) + .1); }
    else if (vB.y > 1.5) { col = vec3(.012) + vec3(5.,.22,.12) * step(uv.y, 1.1) * (.15 + smoothstep(.55, 1., sin(uTime * 2.1 + seed * 40.))); }
    else if (vB.y > .5) { col = wall * light * (.55 + .45 * smoothstep(.3, .5, abs(fract(uv.y * 2.4) - .5))) * smoothstep(.0, .3, uv.y + .15); }
    else {
      vec2 cell = kind < .4 ? vec2(1.7,3.7) : kind < .72 ? vec2(2.8,3.2) : vec2(4.4,3.4); vec4 r = kind < .4 ? vec4(.05,.15,.95,.93) : kind < .72 ? vec4(.22,.2,.78,.76) : vec4(.09,.36,.91,.82);
      float n = max(1., floor((wide - 1.4) / cell.x)); vec2 q = vec2((uv.x - .7) / (wide - 1.4) * n, (uv.y - 2.4) / cell.y), fw = max(fwidth(q), 1e-4), id = floor(q), f = fract(q); float far = smoothstep(.4, 1.1, max(fw.x, fw.y));
      vec2 w2 = smoothstep(r.xy - fw * .7, r.xy + fw * .7, f) * (1. - smoothstep(r.zw - fw * .7, r.zw + fw * .7, f)); float win = w2.x * w2.y; if (kind >= .72) win *= 1. - (1. - smoothstep(.008, .012 + fw.x, abs(abs(f.x - .5) - .14))) * (1. - far); win = mix(win, (r.z - r.x) * (r.w - r.y), far) * step(0., q.x) * step(q.x, n) * step(0., q.y);
      vec2 key = id + floor(seed * 913.) + side * 57. + step(0., vN.x + vN.z) * 23.; float h = hash2(key), h2 = hash2(key + 7.7), block = hash2(vec2(floor(id.x / 6.) + seed * 40. + side * 9., id.y + seed * 77.));
      float on = kind < .4 ? max(step(.68, block) * step(.1, h), step(.965, h)) : step(.74, h), power = kind < .4 ? (.12 + .8 * fract(block * 31.)) * (.75 + .5 * h2) : .06 + 1.5 * h2 * h2 * h2;
      vec3 tint = mix(vec3(1.,.6,.28), vec3(1.,.8,.58), fract(h * 41.)); tint = kind < .4 ? mix(vec3(1.,.86,.68), vec3(.66,.86,1.), step(.45, fract(seed * 17.))) : tint; float tv = step(.955, fract(h * 13.)); tint = mix(tint, vec3(.25,.5,1.3) * (.7 + .3 * sin(uTime * 9. + h * 60.) * sin(uTime * 5.3 + h * 20.)), tv);
      // Walls: floors, pillars and window sills catch the light.
      col = wall * light * (.72 + .22 * smoothstep(.14, .02, f.y) + .1 * smoothstep(.09, .0, min(f.x, 1. - f.x)) + .55 * smoothstep(.05, .0, abs(f.y - r.w - .035)) * step(r.x - .04, f.x) * step(f.x, r.z + .04) - .3 * smoothstep(r.y - .12, r.y, f.y) * step(f.y, r.y));
      // Glass: every pane sits a little crooked, so each mirrors its own piece of sky.
      vec3 N = normalize(vN + (vec3(h, h2, fract(h * 7.)) - .5) * .045), R = reflect(V, N); float fr = .07 + .7 * pow(1. - abs(dot(V, N)), 4.); vec3 sky = mix(vec3(.3,.11,.16), vec3(.03,.03,.07), smoothstep(-.05, .4, R.y)) * step(-.3, R.y) + vec3(2.2,1.8,1.5) * smoothstep(.994, .998, dot(R, ${MOON_AT})) + uBolt * vec3(.7,.8,1.2) * .5; vec3 glass = vec3(.004,.005,.009) + sky * fr;
      if (on > .5) { float span = kind < .4 ? 3. : 1.; vec3 d = vec3((side > .5 ? V.z : V.x) / (cell.x * span), -V.y / cell.y, max(.02, -dot(V, vN)) / 5.); vec3 seen = far > .98 ? vec3(.5) : room(vec2(fract(q.x / span), f.y), d, hash2(vec2(floor(id.x / span), id.y) + seed)); if (kind >= .4 && h2 > .62) seen = mix(seen, vec3(.5) * (.8 + .2 * sin(f.x * 70.)), step(fract(h * 5.) * .8 + .15, abs(f.x - .5) * 2.)); glass += mix(seen, vec3(.5), far) * tint * power * 1.7; }
      col = mix(col, glass, win);
    }
    float fog = 1. - exp(-pow(dist * .0052, 1.35)); fog = max(fog, smoothstep(-6., -80., vP.y)); vec3 haze = uFog * (1. + uBolt) + vec3(.078,.034,.044) * smoothstep(40., -50., vP.y);
    gl_FragColor = vec4(mix(col, haze + vec3(1.1,1.15,1.3) * uWhite, fog * (.93 - .35 * uWhite)), 1.);
  }`;

/** Three hundred towers with lit rooms, stepped tops, tanks, vents and masts. stand(b, k): k 0 stands, 1 is a burning stump. */
export function skyline(u: Record<string, THREE.IUniform>): { group: THREE.Group; list: Building[]; stand(b: Building, k: number): void } {
  const rnd = seeded(7), list: Building[] = [];
  while (list.length < 330) {
    const a = rnd() * Math.PI * 2, r = 48 + Math.pow(rnd(), 1.4) * 330, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if ((Math.abs(x) < 26 + Math.max(0, -z - 130) * 0.25 && z < 0) || r < 64) continue;
    const w = 12 + rnd() * 20, d = 12 + rnd() * 20, top = r < 85 ? -14 + rnd() * 34 : -10 + rnd() * rnd() * 120;
    list.push({ i: 0, x, z, w, d, top });
  }
  // Nearest first, so hidden walls behind them cost nothing.
  list.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).forEach((b, i) => { b.i = i; });
  // The hero's own house and the one the bridge leads to. Their roofs are built by hand.
  const own = list.length; list.push({ i: own, x: 0, z: -165, w: 44, d: 40, top: -0.4 }, { i: own + 1, x: 0, z: 0, w: 40.6, d: 40.6, top: -0.45 });
  const extras: Extra[] = [], of: number[][] = list.map(() => []), more = seeded(31), add = (e: Extra) => { of[e.b.i].push(extras.length); extras.push(e); };
  for (const b of list) {
    if (b.i >= own) continue; let up = 0, w = b.w, d = b.d; if (b.top > 14 && more() < 0.62) { w *= 0.55 + more() * 0.25; d *= 0.55 + more() * 0.25; const h = 5 + more() * 14; add({ b, x: 0, z: 0, up: h / 2, w, h, d, kind: 0 }); up = h; }
    const n = 2 + Math.floor(more() * 4); for (let i = 0; i < n; i++) { const bw = 1.4 + more() * 3.4, bd = 1.4 + more() * 3.4, h = 1 + more() * 2.6; add({ b, x: (more() - 0.5) * (w - bw - 2), z: (more() - 0.5) * (d - bd - 2), up: up + h / 2, w: bw, h, d: bd, kind: 1 }); }
    if (more() < 0.45) { const h = 6 + more() * 15; add({ b, x: (more() - 0.5) * w * 0.5, z: (more() - 0.5) * d * 0.5, up: up + h / 2, w: 0.22, h, d: 0.22, kind: 2 }); }
  }
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG }), group = new THREE.Group(), many = (n: number, tag: (i: number) => [number, number]) => { const g = new THREE.BoxGeometry(1, 1, 1); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => tag(i)).flat()), 2)); const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; group.add(m); return m; };
  const seedOf = (b: Building) => (b.i * 0.61803) % 1, towers = many(list.length, i => [seedOf(list[i]), 0]), tops = many(extras.length, i => [seedOf(extras[i].b), extras[i].kind]);
  const stand = (b: Building, k: number) => {
    const top = b.top - (b.top + 26) * 0.72 * k * k, h = top + 130, s = b.i % 2 ? 1 : -1; pose.compose(at.set(b.x + s * k * 2, top - h / 2, b.z), quat.setFromEuler(euler.set(k * 0.05, 0, s * k * 0.07)), one);
    towers.setMatrixAt(b.i, part.copy(pose).scale(size.set(b.w, h, b.d))); towers.instanceMatrix.needsUpdate = true;
    for (const i of of[b.i]) { const e = extras[i]; tops.setMatrixAt(i, part.makeTranslation(e.x, h / 2 + e.up, e.z).premultiply(pose).scale(size.set(e.w, e.h, e.d))); } tops.instanceMatrix.needsUpdate = true;
  };
  for (const b of list) stand(b, 0);
  return { group, list, stand };
}

function board(lines: string[], color: string, w: number, h: number, font: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d')!; x.fillStyle = '#040308'; x.fillRect(0, 0, c.width, c.height); x.lineJoin = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${font}px Impact, "Arial Black", sans-serif`;
  for (let i = 0; i < 46; i++) { x.fillStyle = `rgba(255,255,255,${(Math.random() * 0.022).toFixed(3)})`; x.fillRect(Math.random() * 1024, Math.random() * c.height, 2 + Math.random() * 5, 40 + Math.random() * 260); }
  const tube = (draw: () => void) => { x.strokeStyle = color; x.shadowColor = color; for (const [width, blur, alpha] of [[16, 60, 0.3], [9, 24, 0.9], [6, 8, 1]]) { x.lineWidth = width; x.shadowBlur = blur; x.globalAlpha = alpha; draw(); } x.shadowBlur = 0; x.strokeStyle = '#fff'; x.globalAlpha = 0.72; x.lineWidth = 2.4; draw(); x.globalAlpha = 1; };
  tube(() => x.strokeRect(26, 26, c.width - 52, c.height - 52)); lines.forEach((l, i) => { const y = c.height * (i + 1) / (lines.length + 1); x.globalAlpha = 0.1; x.fillStyle = color; x.fillText(l, 512, y, 900); x.globalAlpha = 1; tube(() => x.strokeText(l, 512, y, 900)); });
  return c;
}
/** A billboard drawn the way neon is made: bent glass tubes on a dark board, held up by steel. */
export function sign(lines: string[], color: string, w: number, h: number, font = 150): THREE.Group {
  const t = new THREE.CanvasTexture(board(lines, color, w, h, font)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0x1c1b22, roughness: 0.6, metalness: 0.7 }), bar = (bw: number, bh: number, bd: number, bx: number, by: number, bz: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), steel); m.position.set(bx, by, bz); g.add(m); };
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.9, 1.9, 1.9), fog: false }))); bar(w + 0.7, h + 0.7, 0.5, 0, 0, -0.3); for (const s of [-0.32, 0.32]) bar(0.45, 26, 0.45, w * s, -h / 2 - 10, -0.8); g.userData.write = (to: string[]) => { t.image = board(to, color, w, h, font); t.needsUpdate = true; }; return g;
}

/** Old steel and concrete on the roof: stains, scratches and seams, so no surface is one flat colour. */
export function worn(noise: THREE.Texture, color: number, roughness: number, metalness: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness }); m.onBeforeCompile = s => {
    s.uniforms.uNoise = { value: noise }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vON = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vON; uniform sampler2D uNoise;').replace('#include <color_fragment>', `#include <color_fragment>
      vec3 an = abs(vON); vec2 pu = an.y > .6 ? vO.xz : an.x > an.z ? vO.zy : vO.xy; float big = texture2D(uNoise, pu * .13).g, run = texture2D(uNoise, pu * vec2(.7, .05) + .4).b, fine = texture2D(uNoise, pu * .9).b, chip = smoothstep(.6, .72, texture2D(uNoise, pu * .37 + .2).a) * smoothstep(.45, .6, fine); diffuseColor.rgb *= (.35 + .9 * big) * (.55 + .8 * run); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12,.055,.03) * (.4 + fine), chip * .8);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (.55 + .9 * fine) + chip * .3, .12, 1.);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - chip;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float gH = big * .02 + fine * .008 - chip * .006; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(gH) * r1 + dFdy(gH) * r2)); }');
  }; m.customProgramCacheKey = () => 'worn'; return m;
}
