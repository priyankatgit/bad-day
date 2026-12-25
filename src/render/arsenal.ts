import * as THREE from 'three';
import type { GunId } from '../data/guns';
import type { Weapon } from '../sim/weapon';
import { Bolts } from './bolts';
import { limb, merge } from './geo';
import { NOISE } from './glsl';
import { box, hand, tube } from './gunParts';

type Mat = THREE.Material;
export interface Piece { group: THREE.Group; muzzle: THREE.Vector3; port: THREE.Vector3; update(w: Weapon, t: number, since: number, dt: number): void }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp = (x: number) => Math.max(0, Math.min(1, x));

/** Their metal: dark, grown rather than made, with light moving under the skin. */
function alien(env: THREE.Texture, glow: THREE.Color, base = 0x1c1a24) {
  const power = { value: 1 }, time = { value: 0 }, mat = new THREE.MeshStandardMaterial({ color: base, roughness: 0.34, metalness: 0.75, envMap: env, envMapIntensity: 1.6 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uGlow: { value: glow }, uPower: power, uT: time });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vO; uniform vec3 uGlow; uniform float uPower, uT;`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat plate = fbm(vO * 34.); diffuseColor.rgb *= .5 + 1.1 * plate;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.2, .62, plate);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat vein = smoothstep(.03, 0., abs(fbm(vO * vec3(26., 26., 9.) + 3.) - .47)); totalEmissiveRadiance += uGlow * vein * (.35 + .65 * smoothstep(.35, .7, vnoise(vec3(vO.z * 14. - uT * 2.6, vO.x * 6., 1.)))) * uPower; totalEmissiveRadiance += uGlow * .05 * pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 3.);');
  }; mat.customProgramCacheKey = () => 'alien-metal';
  return { mat, power, time };
}
/** A picture made with a pen, for painted signs on metal. */
function paint(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): THREE.Texture { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const ring = (r: number, thick: number, z: number, sides = 26) => new THREE.TorusGeometry(r, thick, 7, sides).translate(0, 0, z);

export function createArsenal(m: { steel: Mat; black: Mat; glove: Mat; neon(r: number, g: number, b: number): THREE.MeshBasicMaterial; env: THREE.Texture }): Record<Exclude<GunId, 'shotgun' | 'minigun' | 'sniper'>, Piece> {
  const piece = () => { const group = new THREE.Group(); return { group, put: (parts: THREE.BufferGeometry[], mat: Mat, to: THREE.Object3D = group) => { const x = new THREE.Mesh(merge(parts.map(p => { p.deleteAttribute('uv'); return p; })), mat); to.add(x); return x; } }; };
  const std = (color: number, roughness: number, metalness: number) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: m.env, envMapIntensity: 1.4 });

  const rocket = ((): Piece => {
    const { group, put } = piece(), green = std(0x6b7748, 0.55, 0.3);
    put([tube(0.072, 0.92, 0, 0.02, -0.2, 0.072, 26), tube(0.074, 0.12, 0, 0.02, 0.32, 0.1, 26)], green);
    put([tube(0.088, 0.09, 0, 0.02, -0.68, 0.1, 26), tube(0.08, 0.035, 0, 0.02, -0.42, 0.08, 26), tube(0.08, 0.035, 0, 0.02, -0.16, 0.08, 26), box(0.036, 0.1, 0.05, 0, -0.1, 0.02, -0.3), box(0.036, 0.09, 0.045, 0, -0.09, -0.32), box(0.05, 0.03, 0.2, 0, -0.055, -0.02)], m.black);
    put([box(0.032, 0.05, 0.11, -0.075, 0.115, -0.5), box(0.012, 0.03, 0.05, -0.066, 0.085, -0.5), tube(0.008, 0.5, 0.05, 0.085, -0.12, 0.008, 8)], m.steel);
    put([new THREE.PlaneGeometry(0.02, 0.032).translate(-0.075, 0.117, -0.443)], m.neon(1.5, 0.16, 0.05));
    // The warning belt and the name, painted on.
    const stripes = paint(256, 64, x => { x.fillStyle = '#d8a417'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#14120f'; for (let i = -2; i < 10; i++) { x.beginPath(); x.moveTo(i * 32, 64); x.lineTo(i * 32 + 16, 64); x.lineTo(i * 32 + 48, 0); x.lineTo(i * 32 + 32, 0); x.fill(); } x.globalAlpha = 0.35; for (let i = 0; i < 240; i++) { x.fillStyle = i % 2 ? '#4a4438' : '#15130f'; x.fillRect(Math.random() * 256, Math.random() * 64, Math.random() * 9, 1.5); } });
    const belt = new THREE.CylinderGeometry(0.0735, 0.0735, 0.15, 26, 1, true); belt.rotateX(-Math.PI / 2); belt.translate(0, 0.02, -0.3); group.add(new THREE.Mesh(belt, new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.55, metalness: 0.3, envMap: m.env })));
    const words = paint(512, 80, x => { x.font = '700 62px "Arial Narrow", Impact, sans-serif'; x.fillStyle = '#e8dfc8'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText("YOU'RE FIRED", 256, 42); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 160; i++) x.fillRect(Math.random() * 512, Math.random() * 80, Math.random() * 12, 1.4); });
    const label = new THREE.CylinderGeometry(0.0732, 0.0732, 0.34, 8, 1, true, 0, 0.75); { const p = label.attributes.position, u = label.attributes.uv; for (let i = 0; i < p.count; i++) { const along = p.getY(i) / 0.34 + 0.5, a = u.getX(i) * 0.75 - 0.375; p.setXYZ(i, -Math.cos(a - 0.28) * 0.0735, 0.02 - Math.sin(a - 0.28) * 0.0735, 0.06 + (along - 0.5) * 0.36); u.setXY(i, along, 0.5 - a / 0.75); } label.computeVertexNormals(); }
    group.add(new THREE.Mesh(label, new THREE.MeshStandardMaterial({ map: words, transparent: true, roughness: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, emissive: 0x4a4438 })));
    const nose = new THREE.Group(); group.add(nose); put([(() => { const c = new THREE.ConeGeometry(0.056, 0.15, 20); c.rotateX(-Math.PI / 2); c.translate(0, 0.02, -0.74); return c; })(), tube(0.056, 0.1, 0, 0.02, -0.62, 0.056, 20)], std(0xa81d16, 0.35, 0.3), nose); put([tube(0.012, 0.03, 0, 0.02, -0.82, 0.006, 10)], m.neon(4, 1, 0.2), nose);
    put([hand(0.004, -0.13, 0.05, 1), hand(-0.004, -0.13, -0.3, -1)], m.glove);
    return { group, muzzle: V(0, 0.02, -0.85), port: V(0, 0.02, 0.45), update(w, _t, since) { const back = w.reloadLeft > 0 ? 0 : clamp((since - 0.3) / 0.28); nose.visible = back > 0.01; nose.position.z = (1 - back) * 0.3; } };
  })();

  const lightning = ((): Piece => {
    const { group, put } = piece(), skin = alien(m.env, new THREE.Color(0.35, 1.5, 4.2)), core = m.neon(1.6, 3.4, 7), coil = m.neon(0.5, 1.6, 4);
    put([box(0.085, 0.1, 0.34, 0, 0, 0.05), tube(0.05, 0.3, 0, 0.01, -0.22, 0.036, 14), box(0.04, 0.11, 0.055, 0, -0.085, 0.14, -0.35), limb([[0, 0.05, 0.2], [0, 0.11, 0.08], [0, 0.1, -0.1], [0, 0.045, -0.2]], 0.018, 0.012, 7)], skin.mat);
    for (const s of [-1, 1]) put([limb([[s * 0.03, 0.01, -0.3], [s * 0.115, 0.03, -0.42], [s * 0.12, 0.035, -0.58], [s * 0.05, 0.02, -0.74]], 0.026, 0.007, 9)], skin.mat);
    put([limb([[0, -0.02, -0.3], [0, -0.1, -0.42], [0, -0.1, -0.56], [0, -0.035, -0.7]], 0.022, 0.006, 9)], skin.mat);
    put([0, 1, 2, 3].map(i => ring(0.058 - i * 0.004, 0.008, -0.1 - i * 0.055).translate(0, 0.01, 0)), coil); put([new THREE.SphereGeometry(0.03, 14, 10).translate(0, 0.01, -0.42)], core);
    put([hand(0.004, -0.1, 0.14, 1), hand(-0.005, -0.075, -0.2, -1)], m.glove);
    const bolts = new Bolts(group, 60), tips = [V(-0.05, 0.02, -0.74), V(0.05, 0.02, -0.74), V(0, -0.035, -0.7)], ball = V(0, 0.01, -0.42), blue = new THREE.Color(1.4, 3.2, 7);
    return { group, muzzle: V(0, 0.01, -0.76), port: V(0.05, 0, 0), update(_w, t, since) {
      const live = since < 0.14 ? 1 : 0; skin.time.value = t; skin.power.value = 0.8 + live * 0.9; core.color.setRGB(1.6, 3.4, 7).multiplyScalar(0.7 + Math.random() * 0.5 + live * 0.5); coil.color.setRGB(0.5, 1.6, 4).multiplyScalar(0.6 + 0.4 * Math.sin(t * 9) + live * 1.6); bolts.clear();
      for (let i = 0; i < 3; i++) if (live || Math.random() < 0.55) bolts.add(tips[i], live || Math.random() < 0.5 ? ball : tips[(i + 1) % 3], 0.0028 + live * 0.002, 0.13, blue, 6); bolts.done();
    } };
  })();

  const plasma = ((): Piece => {
    const { group, put } = piece(), skin = alien(m.env, new THREE.Color(0.35, 3.4, 0.7), 0x20211f), hot = m.neon(0.5, 4, 0.8), u = { uT: { value: 0 }, uP: { value: 1 } };
    put([box(0.09, 0.085, 0.36, 0, -0.01, 0.03), tube(0.05, 0.1, 0, 0.01, -0.2, 0.062, 16), tube(0.045, 0.24, 0, 0.01, -0.36, 0.045, 16), box(0.042, 0.11, 0.055, 0, -0.09, 0.14, -0.35), tube(0.07, 0.05, 0, 0.01, -0.5, 0.058, 16), box(0.02, 0.06, 0.03, 0, 0.055, -0.13), box(0.02, 0.06, 0.03, 0, 0.055, 0.15), ...[0, 1, 2, 3, 4].map(i => ring(0.05, 0.009, -0.27 - i * 0.042).translate(0, 0.01, 0))], skin.mat);
    put([ring(0.05, 0.008, -0.53).translate(0, 0.01, 0), ...[0, 1, 2].map(i => box(0.004, 0.012, 0.05, -0.047, 0.012, -0.02 + i * 0.07))], hot);
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.16, 8, 18).rotateX(Math.PI / 2).translate(0, 0.1, 0.01), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 o, n, e; void main(){ o = position; vec4 mv = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -mv.xyz; gl_Position = projectionMatrix * mv; }', fragmentShader: `${NOISE} varying vec3 o, n, e; uniform float uT, uP; void main(){ vec3 N = normalize(n), E = normalize(e); float f = 1. - max(dot(N, E), 0.); vec3 q = o * 34. + vec3(0., -uT * 1.1, uT * .7); float a = fbm(q + fbm(q * .7 + uT * .4) * 2.4), hot = smoothstep(.42, .7, a); vec3 c = mix(vec3(.004,.05,.012), vec3(.25,2.3,.4), hot) + vec3(1.6,3.2,1.1) * pow(hot, 6.); c *= .5 + uP; c += vec3(.5,.7,.6) * pow(f, 3.) * .5 + vec3(1.4) * pow(max(dot(reflect(-E, N), normalize(vec3(-.4, .8, .45))), 0.), 40.); gl_FragColor = vec4(c, 1.); }` })); group.add(tank);
    put([hand(0.004, -0.1, 0.14, 1), hand(-0.005, -0.07, -0.34, -1)], m.glove);
    return { group, muzzle: V(0, 0.01, -0.58), port: V(0.05, 0, 0), update(_w, t, since) { const k = Math.exp(-since * 7); u.uT.value = t + k * 0.6; u.uP.value = 0.6 + k * 0.6; skin.time.value = t; skin.power.value = 0.7 + k * 0.9; hot.color.setRGB(0.5, 4, 0.8).multiplyScalar(0.7 + k * 1.6); } };
  })();

  const railgun = ((): Piece => {
    const { group, put } = piece(), blue = new THREE.Color(0.5, 1.9, 5), lamps = Array.from({ length: 7 }, () => m.neon(0.1, 0.3, 0.8)), beam = new THREE.MeshBasicMaterial({ color: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    put([box(0.026, 0.03, 1.02, -0.028, 0.035, -0.6), box(0.026, 0.03, 1.02, 0.028, 0.035, -0.6), box(0.026, 0.024, 0.9, -0.028, -0.02, -0.54), box(0.026, 0.024, 0.9, 0.028, -0.02, -0.54)], m.steel);
    put([box(0.09, 0.11, 0.36, 0, 0, 0.06), box(0.06, 0.1, 0.2, 0, -0.03, 0.33), box(0.04, 0.12, 0.055, 0, -0.1, 0.13, -0.32), ...Array.from({ length: 7 }, (_, i) => box(0.1, 0.085, 0.034, 0, 0.008, -0.2 - i * 0.12)), box(0.04, 0.045, 0.2, 0, 0.085, 0.02)], m.black);
    lamps.forEach((l, i) => put([box(0.006, 0.05, 0.036, -0.0505, 0.008, -0.2 - i * 0.12), box(0.05, 0.004, 0.036, 0, 0.0515, -0.2 - i * 0.12)], l));
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.98).translate(0, 0.008, -0.6), beam); group.add(core); put([new THREE.PlaneGeometry(0.022, 0.018).translate(0, 0.088, 0.122)], m.neon(0.2, 0.8, 1.6)); const seam = m.neon(0.2, 0.7, 1.8); put([-1, 1].flatMap(s => [box(0.003, 0.006, 0.3, s * 0.046, 0.03, 0.06), box(0.003, 0.03, 0.006, s * 0.046, 0.012, 0.18), box(0.003, 0.03, 0.006, s * 0.046, 0.012, -0.06)]), seam); put([0, 1, 2, 3, 4].map(i => box(0.062, 0.006, 0.016, 0, 0.058, 0.13 + i * 0.03)), m.steel); put([limb([[-0.05, 0.02, 0.16], [-0.085, 0.0, 0.02], [-0.075, 0.01, -0.12], [-0.045, 0.02, -0.2]], 0.011, 0.011, 7), limb([[-0.05, -0.01, 0.2], [-0.1, -0.03, 0.04], [-0.08, -0.02, -0.12], [-0.045, 0.0, -0.22]], 0.009, 0.009, 7)], m.black);
    put([hand(0.004, -0.11, 0.13, 1), hand(-0.005, -0.075, -0.34, -1)], m.glove);
    const bolts = new Bolts(group, 40), a = V(0, 0, 0), b = V(0, 0, 0);
    return { group, muzzle: V(0, 0.01, -1.14), port: V(0.05, 0, 0.05), update(w, t, since) {
      const c = w.spin, after = Math.exp(-since * 3.2); lamps.forEach((l, i) => l.color.copy(blue).multiplyScalar(0.06 + clamp(c * 8 - i) * 1.3 + after * (0.5 + 0.5 * Math.sin(t * 40 + i * 2)) * 1.2)); beam.color.setRGB(0.5, 1.6, 4).multiplyScalar(c * c * (1.6 + Math.random() * 0.8) + after * 0.8); bolts.clear();
      if (c > 0.25) for (let i = 0; i < 4 * c; i++) { const z = -0.15 - Math.random() * 0.9; bolts.add(a.set(-0.03, 0.03, z), b.set(0.03, -0.015, z - 0.08), 0.002, 0.2, blue, 4); } bolts.done(); group.position.set((Math.random() - 0.5) * 0.004 * c, (Math.random() - 0.5) * 0.004 * c, 0);
    } };
  })();

  const blackhole = ((): Piece => {
    const { group, put } = piece(), skin = alien(m.env, new THREE.Color(3.2, 0.9, 0.2), 0x19151f), glow = m.neon(3.2, 1.1, 0.3), u = { uT: { value: 0 }, uK: { value: 1 } };
    put([box(0.1, 0.11, 0.32, 0, 0, 0.08), tube(0.06, 0.2, 0, 0.01, -0.16, 0.085, 18), box(0.042, 0.12, 0.055, 0, -0.1, 0.16, -0.35), limb([[0.05, 0.0, 0.2], [0.1, 0.01, 0.02], [0.07, 0.01, -0.18]], 0.016, 0.012, 7), limb([[-0.05, 0.0, 0.2], [-0.1, 0.01, 0.02], [-0.07, 0.01, -0.18]], 0.016, 0.012, 7),
      ...[0, 1, 2, 3, 4].map(i => { const a = i / 5 * Math.PI * 2 + 0.3, p = (r: number, z: number): [number, number, number] => [Math.cos(a) * r, 0.01 + Math.sin(a) * r, z]; return limb([p(0.08, -0.22), p(0.16, -0.32), p(0.17, -0.46), p(0.11, -0.58)], 0.017, 0.005, 8); })], skin.mat);
    put([ring(0.086, 0.007, -0.255).translate(0, 0.01, 0)], glow);
    const orb = new THREE.Group(); orb.position.set(-0.01, 0.085, -0.4); group.add(orb);
    orb.add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 22, 16), new THREE.ShaderMaterial({ vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -mv.xyz; gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying vec3 n, e; void main(){ float f = 1. - max(dot(normalize(n), normalize(e)), 0.); gl_FragColor = vec4(vec3(5.,2.4,.8) * smoothstep(.55, .95, f), 1.); }' })));
    const disc = new THREE.Mesh(new THREE.RingGeometry(0.056, 0.15, 48, 3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `${NOISE} varying vec2 p; uniform float uT, uK; void main(){ float r = length(p) / .15, a = atan(p.y, p.x) - uT * 1.4 / pow(r, 1.5); float n = fbm(vec3(cos(a) * 2.4, sin(a) * 2.4, r * 12.)); vec3 c = mix(vec3(3.,.7,.1), vec3(5.,3.2,1.6), smoothstep(.75, .45, r)); gl_FragColor = vec4(c * smoothstep(.3, .62, n) * smoothstep(1., .75, r) * uK, 1.); }` })); disc.rotation.x = -1.15; orb.add(disc);
    put([hand(0.004, -0.11, 0.16, 1), hand(-0.005, -0.085, -0.12, -1)], m.glove);
    return { group, muzzle: V(0, 0.01, -0.62), port: V(0.05, 0, 0.05), update(w, t, since) { const k = w.reloadLeft > 0 ? 0 : clamp((since - 0.5) / 1.6), s = k * k * (3 - 2 * k); u.uT.value = t; u.uK.value = 0.6 + s * 0.6; orb.scale.setScalar(Math.max(0.001, s * (1 + 0.04 * Math.sin(t * 7)))); disc.rotation.y = Math.sin(t * 0.9) * 0.25; skin.time.value = t; skin.power.value = 0.35 + s * 1.1; glow.color.setRGB(3.2, 1.1, 0.3).multiplyScalar(0.3 + s); } };
  })();
  return { rocket, lightning, plasma, railgun, blackhole };
}
