import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { rgb } from './air';
import { RAY } from './clouds';
import type { World } from './worlds';

/** The inside of a giant planet, under its clouds: haze and billows without an end, daylight that stays behind above, lightning, and the lamps of the ship. It is drawn into the same small picture as the clouds. */
export function createGloom(w: World, puff: THREE.IUniform, turn: THREE.IUniform, tan: THREE.IUniform, shift: THREE.IUniform, frame: THREE.IUniform, expo: THREE.IUniform, small: boolean) {
  const c = w.cloud!, u = { uPuff: puff, uTurn: turn, uTan: tan, uShift: shift, uFrame: frame, uExpo: expo, uSun: { value: new THREE.Vector3() }, uK: { value: 0 }, uDay: { value: 1 }, uAt: { value: new THREE.Vector3() }, uLit: { value: rgb(c.lit) }, uShadeCol: { value: rgb(c.shade) }, uBolt: { value: new THREE.Vector4() }, uLamp: { value: 0 }, /** What is left of white light down there. */ uTint: { value: new THREE.Vector3(...(w.id === 'uranus' || w.id === 'neptune' ? [0.35, 0.95, 0.9] : [1.05, 0.52, 0.24]) as [number, number, number]) } }; let was = 0; /** Every world has its own piece of cloud. */ const home = 2000 + w.radius * 37 % 11000;
  const m = new THREE.ShaderMaterial({ uniforms: u, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, vertexShader: RAY.replace('varying', 'uniform vec2 uShift; out').replace('position.xy * uTan', '(position.xy + uShift) * uTan'), fragmentShader: `precision highp sampler3D; in vec3 vD; layout(location = 0) out vec4 oCol; layout(location = 1) out vec4 oFar; uniform sampler3D uPuff; uniform float uK, uDay, uFrame, uExpo, uLamp; uniform vec3 uAt, uSun, uLit, uShadeCol, uTint; uniform vec4 uBolt;
    const float S0 = 2600.; const int N = ${small ? '22' : '30'};
    // Great rooms between floors and walls of cloud. Straight up the daylight falls in through the gaps.
    float want(float y){ return .47 + .2 * sin(y / 2350. * 6.2832 + .9); }
    float body(vec3 q, float edge){ vec3 s = q / S0; float big = texture(uPuff, s * .19 + .37).r, a = texture(uPuff, s + vec3(0., big * .35, 0.)).r, d = a - (1. - want(q.y)) + (big - .47) * 1.5; if (d <= -.12) return 0.; if (edge > 0.) { float f = texture(uPuff, s * 4.7).r, f2 = texture(uPuff, s * 15.1).r; d -= ((1. - f) * .26 + (1. - f2) * .1) * edge; } return clamp(d * 2.6, 0., 1.); }
    float shaft(vec2 p){ return smoothstep(.4, .74, texture(uPuff, vec3(p / 3600., .3)).r); }
    void main(){ vec3 d = normalize(vD); float dith = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))) + uFrame * .61803399), ds = ${small ? '24.' : '15.'}, t = 5. + ds * dith, left = 1.; vec3 sum = vec3(0.); float deep = 1. - uDay;
      // Red light goes deepest: gold turns to amber, amber to rust, and rust to black.
      vec3 day = uLit * pow(uDay, .8) * .62 * mix(vec3(1.), uTint, smoothstep(.1, .85, deep)), dark = uShadeCol * (.02 + .5 * uDay * uDay) + uLit * vec3(.0045, .0035, .004); float hazy = mix(.00008, .0005, deep * deep), sunny = pow(max(dot(d, normalize(uSun + vec3(0., .9, 0.))), 0.), 5.);
      for (int i = 0; i < N; i++) { vec3 q = uAt + d * t; float high = d.y * t, k = body(q, 1. - smoothstep(4000., 11000., t) * .7), fall = exp(clamp(high / 2600., -1.8, .7)), open = shaft(q.xz + uSun.xz * high * .3);
        vec3 S; float ext = hazy * ds; vec3 mist = day * fall * (.1 + 1.25 * open * open) * (1. + 1.2 * sunny) + dark * .5; S = mist; if (k > .012 && left > .08) { float in1 = body(q + vec3(uSun.x * 60., 150., uSun.z * 60.), 0.) * .12 + (t < 5200. ? body(q + vec3(uSun.x * 200., 520., uSun.z * 200.), 0.) * .18 : .05); float tau = in1 * 26., beer = max(exp(-tau), exp(-tau * .22) * .3), powder = 1. - exp(-(k * 3.2 + tau) * 1.6) * .7; float e2 = k * ds / S0 * 30.; S = mix(mist, day * fall * beer * powder * 3.1 * (.55 + .6 * open) + dark, e2 / (e2 + ext)); ext += e2; }
        if (uBolt.w > 0.) { vec3 r = (d * t - uBolt.xyz) / 1100.; float e = dot(r, r); S += vec3(.72, .8, 1.3) * uBolt.w * (exp(-e * 3.) * 11. + 2.4 / (1. + e * 1.4)) * (.12 + 1.3 * k); }
        S += vec3(1., .74, .46) * uLamp * (exp(-t / 26.) * .55 + exp(-t / 120.) * .05); float a = 1. - exp(-ext); sum += left * a * S; left *= 1. - a; if (left < .02) break; t += ds; ds *= ${small ? '1.26' : '1.19'}; }
      sum += left * (day * exp(clamp(d.y * 1.6, -1.8, .7)) * (.35 + .9 * sunny) + dark * .5); oCol = vec4(sum * uExpo, uK); oFar = vec4(vec3(1500.), step(.35, uK)); }` });
  const quad = new FullScreenQuad(m);
  /** Never seen. It hangs in the scene so that its shader is made ready with all the others, and the first moment of sinking does not stop. */ const early = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); early.visible = false;
  return { u, early, /** k: how much of the picture it is. day: how much daylight is left. flash: lightning now, 0 to 1. */
    set(k: number, day: number, at: { x: number; y: number; z: number }, sun: THREE.Vector3, flash: number, flashes: boolean) { u.uK.value = k; u.uDay.value = day; u.uAt.value.set(at.x + home, at.y, at.z + home * 0.7); u.uSun.value.copy(sun); u.uLamp.value = (1 - day) * k; if (flash > was + 0.3) { const a = Math.random() * 6.283, l = 1200 + Math.random() * 3200; u.uBolt.value.set(Math.cos(a) * l, (Math.random() - 0.4) * 1400, Math.sin(a) * l, 0); } was = flash; u.uBolt.value.w = flash > 0.02 ? flash * (0.4 + 0.6 * Math.random()) * (flashes ? 1 : 0.22) : 0; },
    /** Nothing of the clouds above is seen any more. */ get whole() { return u.uK.value > 0.995; }, draw(r: THREE.WebGLRenderer) { if (u.uK.value > 0.003) quad.render(r); }, dispose() { early.geometry.dispose(); m.dispose(); quad.dispose(); } };
}
export type Gloom = ReturnType<typeof createGloom>;
