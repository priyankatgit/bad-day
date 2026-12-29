import * as THREE from 'three';
import { NOISE } from '../render/glsl';

const VIEW = 'varying vec3 vL, vN, vV; void main(){ vL = normalize(position); vN = normalize(normalMatrix * normal); vec4 m = modelViewMatrix * vec4(position, 1.); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }';
/** Hundreds of hair-thin arches, bundled where the magnetic field is strong. aI: how far along the arch, how bright, and which one. */
export function arches(r: number): THREE.BufferGeometry {
  const rnd = (() => { let k = 7; return () => (k = (k * 16807) % 2147483647) / 2147483647; })(), p: number[] = [], a: number[] = [], c = new THREE.Vector3(), e = new THREE.Vector3(), f = new THREE.Vector3(), o = new THREE.Vector3(), last = new THREE.Vector3();
  for (let b = 0; b < 26; b++) {
    c.set(rnd() - 0.5, (rnd() - 0.5) * 0.9, rnd() - 0.5).normalize(); e.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(c).normalize(); f.crossVectors(c, e); const big = r * (0.035 + rnd() ** 2 * 0.13), lean = (rnd() - 0.5) * 0.9, n = 46 + (rnd() * 40 | 0);
    for (let i = 0; i < n; i++) { const w = big * (0.35 + rnd() ** 1.4 * 0.9), h = w * (0.9 + rnd() * 0.5), off = (rnd() + rnd() - 1) * big * 0.75, sx = (rnd() - 0.5) * big * 0.18, glowing = 0.25 + rnd() ** 3 * 1.6, seed = rnd() * 40; for (let k = 0; k <= 34; k++) { const q = k / 34 * Math.PI; o.copy(c).multiplyScalar(r * 0.994 + Math.sin(q) * h).addScaledVector(e, Math.cos(q) * w + sx + Math.sin(q) * lean * h * 0.3).addScaledVector(f, off * (1 + Math.sin(q) * 0.5) + Math.sin(q) * lean * h); if (k) { p.push(last.x, last.y, last.z, o.x, o.y, o.z); a.push((k - 1) / 34, glowing, seed, k / 34, glowing, seed); } last.copy(o); } }
  }
  const lines = new THREE.BufferGeometry(); lines.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); lines.setAttribute('aI', new THREE.Float32BufferAttribute(a, 3));
  return lines;
}
/** The Sun close up: boiling grains, dark spots, and arches of fire along its magnetic field. */
export function sunBall(r: number) {
  const g = new THREE.Group(), u = { uTime: { value: 0 }, uGain: { value: 1 } };
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 160, 100), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VIEW, fragmentShader: `${NOISE} uniform float uTime, uGain; varying vec3 vL, vN, vV;
    void main(){ vec3 d = normalize(vL); float mu = max(dot(normalize(vN), normalize(vV)), 0.); vec3 w = vec3(fbm(d * 6. + uTime * .02), fbm(d * 6. + 4.), fbm(d * 6. + 8. - uTime * .02)) - .47; float net = abs(fbm(d * 15. + w * 5.) - .47), cell = vnoise(d * 74. + w * 9. + uTime * .05), grain = vnoise(d * 190. + w * 14. - uTime * .16) * .6 + vnoise(d * 430. + uTime * .22) * .4;
      float busy = smoothstep(.5, .72, fbm(d * vec3(2.6, 4.6, 2.6) + 3.)), hot = .24 + .3 * grain + .22 * cell + .42 * smoothstep(.07, .0, net) * (.35 + busy) + busy * .28; float fil = smoothstep(.022, .0, abs(fbm(d * 5.5 + w * 1.6 + 9.) - .46)) * smoothstep(.4, .55, fbm(d * 3. + 1.)); float spot = smoothstep(.745, .775, fbm(d * vec3(4.6, 6., 4.6) + 3.) + busy * .06);
      vec3 c = mix(vec3(.16,.012,.001), vec3(.95,.2,.018), smoothstep(.2, .55, hot)); c = mix(c, vec3(1.9,.78,.16), smoothstep(.5, .82, hot)); c = mix(c, vec3(3.2,2.1,1.), smoothstep(.84, 1.2, hot)); c *= 1. - .72 * fil; c *= 1. - .93 * spot; c *= .22 + .85 * pow(mu, .7); c += vec3(1.5,.32,.04) * pow(1. - mu, 6.); gl_FragColor = vec4(c * uGain, 1.); }` })));
  const corona = new THREE.Mesh(new THREE.PlaneGeometry(r * 5, r * 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `${NOISE} uniform float uTime, uGain; varying vec2 vP;
    void main(){ float q = length(vP) / ${r.toFixed(1)}; if (q < .9) discard; vec2 a = vP / max(length(vP), .01); float e = max(q - 1., 0.), n = fbm(vec3(a * 2.4, q * .5 - uTime * .012)), s = vnoise(vec3(a * 21., q * .8 - uTime * .03)) * .6 + vnoise(vec3(a * 47., q * 1.4 - uTime * .05)) * .4, jag = vnoise(vec3(a * 60., uTime * .12)); vec3 c = vec3(1.6,.38,.05) * exp(-e * (26. + 40. * jag)) * 1.1 + vec3(1.,.42,.15) * exp(-e * 3.8) * pow(n * 1.7, 4.) * (.2 + 1.1 * s) * .6; gl_FragColor = vec4(c * smoothstep(2.5, 1.7, q) * uGain, 1.); }` })); g.add(corona);
  const lines = arches(r);
  g.add(new THREE.LineSegments(lines, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute vec3 aI; varying vec3 vI; void main(){ vI = aI; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `${NOISE} uniform float uTime; varying vec3 vI; void main(){ float run = vnoise(vec3(vI.x * 9. - uTime * .8, vI.z, 2.)); float b = vI.y * (.35 + 1.1 * run) * (.45 + .55 * pow(abs(cos(vI.x * 3.14159)), .8)); gl_FragColor = vec4(mix(vec3(1.1,.22,.03), vec3(1.9,.95,.35), b * .6) * b * .5, 1.); }` })));
  return { g, u, face(cam: THREE.Vector3) { corona.lookAt(cam); } };
}
