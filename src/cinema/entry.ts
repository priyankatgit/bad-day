import * as THREE from 'three';
import { NOISE } from '../render/glsl';
import { QUAD } from './bake';

/** Falling through the sky: burning air round the edges, then cloud rushing past, then a hole opening on the city. Drawn over the world. */
export function createEntry() {
  const u = { uHeat: { value: 0 }, uCloud: { value: 0 }, uOpen: { value: 0 }, uBolt: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1.8 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, transparent: true, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: QUAD, fragmentShader: `${NOISE} varying vec2 vUv; uniform float uHeat, uCloud, uOpen, uBolt, uTime, uAspect;
    void main(){ vec2 p = (vUv * 2. - 1.) * vec2(uAspect, 1.); vec3 col = vec3(0.); float a = 0.;
      if (uCloud > .001) for (int i = 3; i >= 0; i--) { float k = fract(float(i) / 4. + uTime * .62), lay = floor(float(i) / 4. + uTime * .62) * 4. + float(i), s = mix(1.7, .13, k); vec2 q = p * s + vec2(hash1(vec3(lay, 1., 2.)), hash1(vec3(lay, 5., 2.))) * 40.; float near = smoothstep(0., .22, k) * smoothstep(1., .72, k) * min(1., uCloud * 1.6); if (near < .004) continue; float big = fbm(vec3(q * .9, lay)), hole = near * smoothstep(uOpen * 3.4 - .5, uOpen * 3.4 + .25, length(p) + (big - .47) * 1.6);
          // Where no cloud can show, the fine part is not worked out.
          if (hole < .004 || big * .62 + .42 < .66 - .42 * uCloud) continue;
          float thick = fbm(vec3(q * 2.3 + big, lay + 7.)), d = smoothstep(.66 - .42 * uCloud, .8 - .3 * uCloud, big * .62 + thick * .42) * hole;
          // Moonlight on top, the glow of the city from below.
          if (d < .004) continue; float lit = clamp((big - vnoise(vec3((q + vec2(-.12, .2)) * .9, lay)) * .94) * 1.6 + .5, 0., 1.); vec3 c = mix(vec3(.012,.013,.03), vec3(.11,.125,.2), lit * thick * 1.5) + vec3(.34,.1,.2) * exp(-dot(p, p) * 1.6) * (1. - lit) * thick * (.35 + uOpen); c += vec3(.75,.85,1.3) * uBolt * thick * thick * exp(-dot(p - vec2(.7,.25), p - vec2(.7,.25)) * 1.3) * (1.4 - k); col = mix(col, c, d); a = mix(a, 1., d); }
      if (uHeat > .001) { float r = length(p) + 1e-3, t = atan(p.y, p.x); vec3 w = vec3(cos(t) * 2.6, sin(t) * 2.6, .8 / r + uTime * 5.); float flame = fbm(w * vec3(1.6, 1.6, .7)), lick = pow(1. - abs(fbm(w * vec3(3.6, 3.6, .55) + flame * 1.4) * 2.13 - 1.), 5.), rim = smoothstep(.42 - .3 * uHeat, 1.9, r + (flame - .47) * 1.1); rim *= rim; vec3 f = vec3(.42,.085,.014) * rim * (.15 + 1.6 * flame) + vec3(1.5,.6,.17) * rim * lick * .55;
        float spark = 0.; for (int i = 0; i < 2; i++) { float n = 70. + 60. * float(i), cx = (t / 6.28318 + .5) * n, zz = .6 / r + uTime * (4. + 2. * float(i)); float h = hash1(vec3(mod(floor(cx), n), floor(zz), float(i))); spark += step(.93, h) * smoothstep(.1, .0, abs(fract(cx) - .5)) * smoothstep(.5, .0, fract(zz)) * smoothstep(.2, .8, r); } f += vec3(2.4,1.2,.45) * spark; col += f * uHeat; a = max(a, clamp(rim * uHeat * .5, 0., 1.)); }
      gl_FragColor = vec4(col, a); }` });
  const make = () => { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = 999; q.visible = false; return q; };
  return { u, sky: make(), city: make() };
}
