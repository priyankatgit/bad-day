import * as THREE from 'three';
import { cone, merge, paint } from '../render/geo';
import { NOISE } from '../render/glsl';
import { fabric, solid } from './cloth';
import type { Clay } from './sculpt.worker';
import { EYE_SPOT } from './sculpt';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Wet hide: fine bumps, pale scars, dark folds, slime that catches the light. */
function hide(env: THREE.Texture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x3c3a3b, roughness: 0.6, metalness: 0.05, envMap: env, envMapIntensity: 0.22 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE} varying vec3 vO; float gH; vec2 scales(vec3 p){ vec3 i = floor(p - .5); vec2 d = vec2(9.); for (int k = 0; k < 8; k++) { vec3 c = i + vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1), o = c + .5 + (vec3(hash1(c + 1.3), hash1(c + 4.1), hash1(c + 8.7)) - .5) * .7; float l = length(p - o); d = l < d.x ? vec2(l, d.x) : vec2(d.x, min(d.y, l)); } return d; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float big = vnoise(vO * 7.), mid = vnoise(vO * 31. + 4.), pore = vnoise(vO * 88.), scale = vnoise(vO * 190.), crack = smoothstep(.1, .0, abs(vnoise(vO * 21. + mid * .6) - .5)) * smoothstep(.35, .6, big), close = smoothstep(3., .9, length(vViewPosition)); gH = mid * .6 + pore * .4 + scale * .16 * close - crack * .55; if (close > 0.) { vec2 sc = scales(vO * vec3(62., 74., 62.)); float plate = smoothstep(.0, .22, sc.y - sc.x) * smoothstep(.3, .6, big * .6 + mid * .5); gH += (plate - .5) * .5 * close; float folds = 1. - abs(vnoise(vO * vec3(24., 58., 24.) + big * 3.) * 2. - 1.); gH -= pow(folds, 5.) * .5 * close; }
        diffuseColor.rgb *= mix(vec3(.42,.38,.46), vec3(1.25,1.02,.86), big) * (.45 + .8 * mid) * (1. - .6 * crack); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17,.045,.04), smoothstep(.6, .82, vnoise(vO * 13. + 9.)) * .45);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.27, .86, smoothstep(.18, .5, vnoise(vO * 17. + 2.) * .7 + pore * .3));')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), k = .0085; vec3 g = sign(det) * (dFdx(gH) * r1 + dFdy(gH) * r2) * k; normal = normalize(abs(det) * normal - g); }`)
      // Light creeping round the edges, so they stand out from the dark: cold on one side, ember on the other.
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); totalEmissiveRadiance += fr * mix(vec3(.05,.2,.32), vec3(.36,.12,.035), smoothstep(-.6, .6, normal.x)) * (.5 + .6 * gH); }');
  };
  m.customProgramCacheKey = () => 'hide'; return m;
}
export interface Harvester { root: THREE.Group; /** The commander's right eye. */ gaze: THREE.Object3D | null; act(t: number, open: number): void }
/** The aliens from the ship. One set of clay, many soldiers, one commander. */
export function createHarvesters(clay: Clay, env: THREE.Texture) {
  const skin = hide(env), body = solid(clay.body), heads = [solid(clay.head), solid(clay.chief)], hard = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x9a8468, roughness: 0.55, metalness: 0, envMap: env, envMapIntensity: 0.12 }), iron = fabric(env, 0x3d3a38, 0.58, 0.82, 0, undefined, ['.04,.16,.26', '.3,.1,.03']);
  // Needle teeth set along the curve of the lips, upper and lower ones crossing.
  const lip = (k: number, y: number) => { const a = Math.min(1, k / 0.62), b = Math.max(0, (k - 0.62) / 0.38); return V((0.088 + (0.056 - 0.088) * a) * (1 - b * 0.9), y - 0.006 * a, -0.065 - 0.142 * a - 0.054 * b); }, mouth: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const k = i / 9.4, up = lip(k, -0.05), low = lip(k + 0.05, -0.138), long = i === 6 || i === 8 ? 0.03 : 0; up.x *= s; low.x *= s; mouth.push(paint(cone(up, V(s * 0.1, -1, -0.12 + Math.sin(i * 7) * 0.1), 0.0062, 0.036 + Math.abs(Math.sin(i * 2.7)) * 0.016 + long), 0xb5a78a), paint(cone(low, V(s * 0.06, 1, -0.1 + Math.sin(i * 5) * 0.12), 0.0058, 0.03 + Math.abs(Math.sin(i * 3.9)) * 0.018 + (i === 7 ? 0.024 : 0)), 0xa3957a)); }
  const teeth = merge(mouth), spikes = merge(Array.from({ length: 8 }, (_, i) => paint(cone(V(0, 1.86 - i * 0.105, 0.2 + (i < 4 ? i * 0.022 : 0.066 - (i - 4) * 0.012)), V(0, 0.75 - i * 0.08, 1), 0.03, 0.17 - Math.abs(i - 2) * 0.017), 0x15110f)));
  const armour = solid(clay.shell);
  const lens = new THREE.SphereGeometry(0.021, 12, 10), bigLens = new THREE.SphereGeometry(0.03, 32, 24);
  /** Rows standing still in the dark: each place is x, z, turn and size. */
  const ranks = (places: [number, number, number, number][]) => {
    const g = new THREE.Group(), o = new THREE.Object3D(), all = new THREE.InstancedMesh(solid(clay.far), skin, places.length), eyes = new THREE.InstancedMesh(merge([-1, 1].map(s => new THREE.SphereGeometry(0.014, 6, 5).translate(s * EYE_SPOT[0], 1.79 + EYE_SPOT[1], -0.38 + EYE_SPOT[2]))), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.32, 0.05) }), places.length);
    places.forEach(([x, z, turn, size], i) => { o.position.set(x, 0, z); o.rotation.y = turn; o.scale.setScalar(size); o.updateMatrix(); all.setMatrixAt(i, o.matrix); eyes.setMatrixAt(i, o.matrix); }); g.add(all, eyes); return g;
  };
  return { ranks, make(chief: boolean, phase: number): Harvester {
    const root = new THREE.Group(), neck = new THREE.Group(), spine = new THREE.Group(); root.add(spine); spine.add(new THREE.Mesh(body, skin), new THREE.Mesh(spikes, hard), new THREE.Mesh(armour, iron)); neck.position.set(0, 1.79, -0.38); neck.rotation.x = 0.12; spine.add(neck); neck.add(new THREE.Mesh(heads[chief ? 1 : 0], skin), new THREE.Mesh(teeth, hard));
    const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.42, 0.06) }); if (!chief) for (const s of [-1, 1]) { const e = new THREE.Mesh(lens, eye); e.position.set(s * EYE_SPOT[0], EYE_SPOT[1], EYE_SPOT[2] + 0.006); neck.add(e); }
    const u = { uOpen: { value: 0 } }; let gaze: THREE.Object3D | null = null;
    if (chief) {
      const iris = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: 'varying vec3 vL, vN, vV; void main(){ vL = normalize(position); vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
        fragmentShader: `${NOISE} uniform float uOpen; varying vec3 vL, vN, vV; void main(){ vec2 p = vL.xy * 1.15; float r = length(p), a = atan(p.y, p.x), arc = sqrt(max(0., 1. - p.x * p.x * .7)); float edge = max(p.y - uOpen * (.4 + .34 * p.x) * arc, -p.y - uOpen * .52 * arc);
          float fib = vnoise(vec3(a * 11., r * 5., 1.)) * .6 + vnoise(vec3(a * 27., r * 9., 4.)) * .4, slit = length(p * vec2(6.4 - 2.6 * uOpen, 1.3)); vec3 c = mix(vec3(3.4,1.5,.16), vec3(.9,.09,.01), smoothstep(.12, .6, r)) * (.3 + 1.4 * fib); c = mix(c, vec3(.05,.012,.01) + vec3(.2,.03,.02) * vnoise(vec3(p * 14., 2.)), smoothstep(.6, .74, r)); c *= smoothstep(.6, .78, slit);
          c = mix(c * smoothstep(.02, -.2, edge), vec3(.007,.006,.006), smoothstep(-.014, .014, edge)); float sp = pow(max(dot(reflect(-vV, vN), normalize(vec3(.4,.7,.6))), 0.), 90.); c += vec3(1.1,1.3,1.6) * sp * (1. - smoothstep(-.02, .02, edge)); gl_FragColor = vec4(c, 1.); }` });
      for (const s of [-1, 1]) { const e = new THREE.Mesh(bigLens, iris); e.position.set(s * EYE_SPOT[0], EYE_SPOT[1], EYE_SPOT[2] + 0.004); e.scale.x = s; neck.add(e); gaze = e; }
    }
    return { root, gaze, act(t, open) { const k = t * 1.5 + phase, twitch = Math.max(0, Math.sin(t * 0.83 + phase * 3.1) - 0.93) * 9; spine.position.y = Math.sin(k) * 0.008; spine.rotation.x = Math.sin(k) * 0.012; if (chief) { neck.rotation.set(0.42 - open * 0.42, Math.sin(t * 0.5) * 0.04 * (1 - open), 0); u.uOpen.value = 0.16 + open * 0.84; } else neck.rotation.set(0.1 + Math.sin(k * 0.7) * 0.05, Math.sin(t * 0.37 + phase) * 0.35 + twitch * 0.3, twitch * 0.25); eye.color.setRGB(1.7, 0.42, 0.06).multiplyScalar(Math.sin(t * 0.7 + phase * 5) > 0.985 ? 0.05 : 1); } };
  } };
}
