import * as THREE from 'three';
import { cone, limb, merge, paint } from '../render/geo';
import { NOISE } from '../render/glsl';
import { EYE_SPOT, type Skin } from './sculpt';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const solid = (s: Skin) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.normal, 3)); g.setIndex(new THREE.BufferAttribute(s.index, 1)); return g; };

/** Wet hide: fine bumps, pale scars, dark folds, slime that catches the light. */
function hide(env: THREE.Texture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x4a3d3c, roughness: 0.42, metalness: 0.05, envMap: env, envMapIntensity: 0.5 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE} varying vec3 vO; float gH;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float big = vnoise(vO * 7.), mid = vnoise(vO * 31. + 4.), pore = vnoise(vO * 88.); gH = mid * .6 + pore * .4;
        diffuseColor.rgb *= mix(vec3(.42,.38,.46), vec3(1.25,1.02,.86), big) * (.45 + .8 * mid); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24,.03,.035), smoothstep(.62, .8, vnoise(vO * 13. + 9.)) * .55);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.2, .72, smoothstep(.3, .65, vnoise(vO * 17. + 2.)));')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), k = .0075; vec3 g = sign(det) * (dFdx(gH) * r1 + dFdy(gH) * r2) * k; normal = normalize(abs(det) * normal - g); }`);
  };
  m.customProgramCacheKey = () => 'hide'; return m;
}
export interface Harvester { root: THREE.Group; act(t: number, open: number): void }
/** The aliens from the ship. One set of clay, many soldiers, one commander. */
export function createHarvesters(clay: { body: Skin; head: Skin; chief: Skin }, env: THREE.Texture) {
  const skin = hide(env), body = solid(clay.body), heads = [solid(clay.head), solid(clay.chief)], hard = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.1, envMap: env, envMapIntensity: 0.5 }), iron = new THREE.MeshStandardMaterial({ color: 0x16171c, roughness: 0.38, metalness: 0.9, envMap: env, envMapIntensity: 0.9 });
  const mouth: THREE.BufferGeometry[] = []; for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const k = i / 6; mouth.push(paint(cone(V(s * (0.074 - k * 0.05), -0.012 - 0.006 * k, -0.15 - k * 0.17), V(s * 0.12, -1, -0.15), 0.0075, 0.034 + (i % 3 === 1 ? 0.024 : 0) + (i > 4 ? 0.016 : 0)), 0xb8a98a)); mouth.push(paint(cone(V(s * (0.068 - k * 0.045), -0.128 - k * 0.022, -0.12 - k * 0.165), V(s * 0.05, 1, -0.12), 0.0068, 0.03 + (i % 2) * 0.016), 0xa89878)); }
  const teeth = merge(mouth), spikes = merge(Array.from({ length: 8 }, (_, i) => paint(cone(V(0, 1.86 - i * 0.105, 0.2 + (i < 4 ? i * 0.022 : 0.066 - (i - 4) * 0.012)), V(0, 0.75 - i * 0.08, 1), 0.03, 0.17 - Math.abs(i - 2) * 0.017), 0x15110f)));
  const plate = (l: THREE.BufferGeometry[]) => merge(l.map(p => { p.deleteAttribute('uv'); return p; })), armour = plate([...[-1, 1].flatMap(s => [new THREE.SphereGeometry(0.175, 20, 12, 0, 6.3, 0, 1.25).scale(1, 0.8, 1.05).rotateZ(-s * 0.5).translate(s * 0.4, 1.68, 0), limb([[s * 0.45, 1.79, 0.03], [s * 0.56, 1.92, 0.1], [s * 0.6, 2.06, 0.05]], 0.035, 0.004, 6), limb([[s * 0.52, 1.2, 0.04], [s * 0.44, 1.0, -0.22]], 0.083, 0.062, 8)]), limb([[-0.3, 1.36, -0.2], [0, 1.22, -0.27], [0.3, 1.36, -0.2]], 0.035, 0.035, 6), limb([[-0.27, 1.02, -0.06], [0, 0.98, -0.12], [0.27, 1.02, -0.06]], 0.05, 0.05, 6)]);
  const lens = new THREE.SphereGeometry(0.021, 12, 10), bigLens = new THREE.SphereGeometry(0.056, 36, 24);
  return (chief: boolean, phase: number): Harvester => {
    const root = new THREE.Group(), neck = new THREE.Group(), spine = new THREE.Group(); root.add(spine); spine.add(new THREE.Mesh(body, skin), new THREE.Mesh(spikes, hard), new THREE.Mesh(armour, iron)); neck.position.set(0, 1.79, -0.38); neck.rotation.x = 0.12; spine.add(neck); neck.add(new THREE.Mesh(heads[chief ? 1 : 0], skin), new THREE.Mesh(teeth, hard));
    const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.42, 0.06) }); for (const s of [-1, 1]) { const e = new THREE.Mesh(lens, eye); e.position.set(s * EYE_SPOT[0], EYE_SPOT[1], EYE_SPOT[2] + 0.006); neck.add(e); }
    const u = { uOpen: { value: 0 }, uTime: { value: 0 } };
    if (chief) {
      const e = new THREE.Mesh(bigLens, new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vL, vN, vV; void main(){ vL = normalize(position); vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
        fragmentShader: `${NOISE} uniform float uOpen, uTime; varying vec3 vL, vN, vV; void main(){ vec2 p = vL.xy * 1.25; float r = length(p), a = atan(p.y, p.x); float lid = uOpen * .82 * sqrt(max(0., 1. - p.x * p.x * .72)); float edge = abs(p.y) - lid;
          float fib = vnoise(vec3(a * 11., r * 5., 1.)) * .6 + vnoise(vec3(a * 27., r * 9., 4.)) * .4; float slit = length(p * vec2(5.2 - 2.4 * uOpen, 1.45)); vec3 iris = mix(vec3(2.1,.75,.08), vec3(.55,.05,.01), smoothstep(.1, .72, r)) * (.25 + 1.4 * fib); iris = mix(iris, vec3(.06,.02,.02) + vec3(.25,.05,.04) * vnoise(vec3(p * 14., 2.)), smoothstep(.66, .78, r)); iris *= smoothstep(.62, .78, slit);
          vec3 lids = vec3(.032,.022,.022) * (.5 + vnoise(vec3(p * 24., 7.))); vec3 c = mix(iris * smoothstep(0., -.16, edge), lids, smoothstep(-.012, .012, edge)); float sp = pow(max(dot(reflect(-vV, vN), normalize(vec3(.4,.7,.6))), 0.), 70.); c += vec3(1.1,1.3,1.6) * sp * (1. - smoothstep(-.02, .02, edge) * .8); gl_FragColor = vec4(c, 1.); }` }));
      e.position.set(0, 0.128, -0.222); neck.add(e);
    }
    return { root, act(t, open) { const k = t * 1.5 + phase, twitch = Math.max(0, Math.sin(t * 0.83 + phase * 3.1) - 0.93) * 9; spine.position.y = Math.sin(k) * 0.008; spine.rotation.x = Math.sin(k) * 0.012; if (chief) { neck.rotation.set(0.42 - open * 0.42, Math.sin(t * 0.5) * 0.04 * (1 - open), 0); u.uOpen.value = open; u.uTime.value = t; } else neck.rotation.set(0.1 + Math.sin(k * 0.7) * 0.05, Math.sin(t * 0.37 + phase) * 0.35 + twitch * 0.3, twitch * 0.25); eye.color.setRGB(1.7, 0.42, 0.06).multiplyScalar(Math.sin(t * 0.7 + phase * 5) > 0.985 ? 0.05 : 1); } };
  };
}
