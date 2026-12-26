import * as THREE from 'three';
import { fighters } from './aliens';
import { bakeLater } from './bake';

/** A black hole drawn by bending every ray of light around it. The hole is 1 unit in radius, its disc lies flat. */
export function createBlackHole(r: THREE.WebGLRenderer, env: THREE.Texture) {
  const scene = new THREE.Scene(), gas = bakeLater(r, 1024, 512, 'void main(){ float a = vUv.x * 6.28318; vec2 c = vec2(cos(a), sin(a)); float x = vUv.y; float n = fbm(vec3(c * 1.6, x * 26.)) * .6 + fbm(vec3(c * 5., x * 60.)) * .4; float f = fbm(vec3(c * 14., x * 34. + 9.)); gl_FragColor = vec4(smoothstep(.3, .7, n), f, 0., 1.); }').texture;
  const u = { uGas: { value: gas }, uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() }, uTan: { value: new THREE.Vector2(1, 1) } };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 vP; uniform sampler2D uGas; uniform float uTime; uniform vec3 uCam; uniform mat3 uTurn; uniform vec2 uTan;
    float h1(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    vec3 stars(vec3 d, float s){ vec3 q = d * s, i = floor(q), f = fract(q) - .5; float h = h1(i); vec3 o = (vec3(h1(i + 3.), h1(i + 7.), h1(i + 11.)) - .5) * .6; return mix(vec3(1.,.75,.5), vec3(.6,.8,1.2), fract(h * 57.)) * smoothstep(.12, .0, length(f - o)) * step(.9, h) * (.5 + 4. * fract(h * 91.)); }
    void main(){
      vec3 v = normalize(uTurn * vec3(vP * uTan, -1.)), p = uCam, col = vec3(0.); float left = 1., go = -dot(p, v), far2 = dot(p, p) - go * go; bool lost = false;
      if (dot(p, p) > 196.) { if (go < 0. || far2 > 196.) { if (go > 0.) { vec3 n = p + v * go; v = normalize(v - normalize(n) * 2. / length(n)); } left = -1.; } else p += v * (go - sqrt(196. - far2)); }
      if (left > 0.) { vec3 m = cross(p, v); float h2 = dot(m, m);
        for (int i = 0; i < 88; i++) {
          float R = length(p); if (R < 1.) { lost = true; break; } if (R > 14.2 && dot(p, v) > 0.) break;
          float ds = R < 3.2 ? .012 + .055 * R : .13 * R - .225; v += -1.5 * h2 * p / (R * R * R * R * R) * ds; vec3 q = p + v * ds;
          if (p.y * q.y < 0.) { vec3 c = mix(p, q, p.y / (p.y - q.y)); float rr = length(c.xz);
            if (rr > 2.5 && rr < 10.5) { float x = (rr - 2.5) / 8., a = atan(c.z, c.x) / 6.28318 - uTime * .32 / pow(rr, 1.5); vec4 g = texture2D(uGas, vec2(a, x)); float body = smoothstep(0., .05, x) * smoothstep(1., .35, x) * (.18 + 1.1 * g.r) * (.6 + .8 * g.g);
              vec3 dir = normalize(vec3(-c.z, 0., c.x)); float beam = 1. / (1. + .62 / sqrt(rr) * dot(dir, normalize(v))); float hot = pow(2.5 / rr, 1.5) * beam; vec3 tint = mix(vec3(1.,.26,.05), vec3(1.,.8,.55), clamp(hot * 1.25, 0., 1.)); float al = clamp(body, 0., 1.); col += left * tint * al * (.12 + 2.6 * hot * hot * beam); left *= 1. - al * .88; } }
          p = q; if (left < .03) break; } }
      left = abs(left);
      if (!lost) { vec3 d = normalize(v); float band = exp(-pow(dot(d, normalize(vec3(.35,1.,.25))) * 4., 2.)); col += left * (stars(d, 30.) + stars(d, 61.) * .5 + vec3(.012,.009,.018) * band); }
      gl_FragColor = vec4(col, 1.); }` }));
  quad.frustumCulled = false; quad.renderOrder = -20; scene.add(quad);
  const sun = new THREE.DirectionalLight(0xffa860, 3); sun.position.set(0, 0.6, -1); scene.add(sun, new THREE.AmbientLight(0x20283c, 0.5));
  const N = 26, small = fighters(env, N), seat = Array.from({ length: N }, () => ({ x: Math.random() * 8 - 4, y: Math.random() * 2.2 - 0.7, z: Math.random() * 9, s: 0.05 + Math.random() * 0.06 })), at = new THREE.Vector3(), to = new THREE.Vector3(), f = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(); scene.add(small.group);
  return { scene, /** come 0 to 1: dark ships slide in from behind the camera. */
    update(cam: THREE.PerspectiveCamera, t: number, come: number) {
      cam.updateMatrixWorld(); u.uTime.value = t + 40; u.uCam.value.copy(cam.position); u.uTurn.value.setFromMatrix4(cam.matrixWorld); const k = Math.tan(cam.fov * Math.PI / 360); u.uTan.value.set(k * cam.aspect, k); cam.matrixWorld.extractBasis(s, up, f); f.negate(); small.group.visible = come > 0;
      if (come > 0) { seat.forEach((o, i) => { const d = come * 13 - o.z; at.copy(cam.position).addScaledVector(f, d).addScaledVector(s, o.x).addScaledVector(up, o.y + Math.sin(t + i) * 0.04); to.copy(f).addScaledVector(s, Math.sin(t * 0.6 + i) * 0.06).normalize(); small.place(i, at, to, d < 0.4 ? 0.0001 : o.s, Math.sin(t * 0.7 + i) * 0.3, 2.2); }); small.done(); }
    } };
}
