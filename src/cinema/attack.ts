import * as THREE from 'three';
import type { Building, World } from '../render/scene';
import { createActor, type Actor } from '../render/creatureView';
import { fighters, mothership } from './aliens';
import { createHero } from './hero';
import type { Clay } from './sculpt.worker';
import { bake } from './bake';
import { glow } from './space';
import { STRIKE_SIDE, STRIKES } from './timeline';

const clamp = (x: number) => Math.max(0, Math.min(1, x)), ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };

/** Four boiling clouds on one sheet. Red: light from above. Green: how hot each fold is. Alpha: how thick. */
const puffMap = (r: THREE.WebGLRenderer) => bake(r, 1024, 1024, `float lump(vec2 p, float s){ float w = fbm7(vec3(p * 1.3, s)); float b = 1. - abs(fbm7(vec3(p * 2.1 + w * 1.5, s + 5.)) * 2.13 - 1.); return smoothstep(1., .2, length(p) + (w - .47) * .9) * (.45 + .55 * b * b); }
  void main(){ vec2 q = vUv * 2., id = floor(q), p = (fract(q) - .5) * 2.1; float s = id.x * 11. + id.y * 23. + 3., h = lump(p, s), lit = clamp(.42 + (h - lump(p + vec2(.03, .07), s)) * 5., 0., 1.), w = fbm7(vec3(p * 1.3, s)), fold = 1. - abs(fbm7(vec3(p * 2.8 + w * 2.2, s + 9.)) * 2.13 - 1.); gl_FragColor = vec4(lit, fold * fold, h, smoothstep(.04, .5, h) * smoothstep(1.04, .8, length(p))); }`, {}, THREE.UnsignedByteType).texture;
/** Fire that turns into smoke as it ages. */
function createFire(scene: THREE.Object3D, n: number, map: THREE.Texture) {
  const pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3), info = new THREE.BufferAttribute(new Float32Array(n * 4), 4), geo = new THREE.BufferGeometry(); geo.setAttribute('position', pos); geo.setAttribute('aI', info);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uMap: { value: map }, uH: { value: 700 } },
    vertexShader: 'attribute vec4 aI; uniform float uH; varying vec4 vI; void main(){ vI = aI; vec4 mv = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aI.x >= 1. ? 0. : min(520., aI.y * uH / max(.5, -mv.z)); }',
    fragmentShader: `uniform sampler2D uMap; varying vec4 vI; void main(){ vec2 p = gl_PointCoord - .5; p.y = -p.y; float turn = sin(vI.z * 7.) * .5 + vI.x * .5, c = cos(turn), s = sin(turn); vec2 q = clamp(mat2(c, -s, s, c) * p + .5, .01, .99); vec4 t = texture2D(uMap, (q + vec2(step(3.5, vI.z), step(.5, fract(vI.z * 3.)))) * .5);
      float age = vI.x, a = t.a * smoothstep(1., .4, age) * smoothstep(0., .03, age); a = smoothstep(age * .35, age * .35 + .6, a); if (a < .01) discard; float heat = (1. - smoothstep(.02, .5 * vI.w, age)) * (.22 + 1.05 * t.g) * (.55 + .6 * t.b); vec3 fire = mix(vec3(.32,.025,.0), mix(vec3(1.25,.3,.035), vec3(3.,1.45,.42), smoothstep(.62, 1., heat)), smoothstep(.1, .6, heat));
      vec3 smoke = vec3(.05,.045,.056) * (.25 + 1.5 * t.r) + vec3(.3,.085,.02) * smoothstep(.8, .15, age) * t.g * .8; vec3 col = mix(smoke, fire, smoothstep(.1, .34, heat)); gl_FragColor = vec4(col * a, a * mix(.9, .45, smoothstep(.2, .7, heat))); }` });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  const s = Array.from({ length: n }, () => ({ v: new THREE.Vector3(), life: 0, full: 1, size: 1, rise: 0 })); let next = 0; for (let i = 0; i < n; i++) info.setX(i, 1);
  return {
    mat,
    add(p: THREE.Vector3, v: THREE.Vector3, size: number, life: number, hot: number, rise: number) { const i = next++ % n, q = s[i]; q.v.copy(v); q.life = q.full = life; q.size = size; q.rise = rise; pos.setXYZ(i, p.x, p.y, p.z); info.setXYZW(i, 0, size, Math.random() * 7, hot); },
    update(dt: number) { for (let i = 0; i < n; i++) { const q = s[i]; if (q.life <= 0) continue; q.life -= dt; const a = 1 - Math.max(0, q.life) / q.full; q.v.multiplyScalar(Math.exp(-dt * 2.2)); q.v.y += q.rise * dt; pos.setXYZ(i, pos.getX(i) + q.v.x * dt, pos.getY(i) + q.v.y * dt, pos.getZ(i) + q.v.z * dt); info.setX(i, q.life <= 0 ? 1 : a); info.setY(i, q.size * (0.55 + Math.sqrt(a) * 1.5)); } pos.needsUpdate = info.needsUpdate = true; },
  };
}
/** Chunks and tracers: straight flying boxes, stretched along their path. */
function createStreaks(scene: THREE.Object3D, n: number, mat: THREE.Material, gravity: number, stretch: number) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n), hide = new THREE.Matrix4().makeScale(0, 0, 0); mesh.frustumCulled = false; scene.add(mesh); for (let i = 0; i < n; i++) mesh.setMatrixAt(i, hide);
  const s = Array.from({ length: n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, w: 1 })), m = new THREE.Matrix4(), q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1), d = new THREE.Vector3(), k = new THREE.Vector3(); let next = 0;
  return {
    add(p: THREE.Vector3, v: THREE.Vector3, w: number, life: number) { const b = s[next++ % n]; b.p.copy(p); b.v.copy(v); b.w = w; b.life = life; },
    update(dt: number) { s.forEach((b, i) => { if (b.life <= 0) return; b.life -= dt; if (b.life <= 0) { mesh.setMatrixAt(i, hide); return; } b.v.y -= gravity * dt; b.p.addScaledVector(b.v, dt); const sp = b.v.length(); q.setFromUnitVectors(z, d.copy(b.v).divideScalar(sp || 1)); mesh.setMatrixAt(i, m.compose(b.p, q, k.set(b.w, b.w, b.w + sp * stretch))); }); mesh.instanceMatrix.needsUpdate = true; },
  };
}

/** Night city under attack, and the one person who stays. Uses the game's own city, so play can start without a cut. */
export function createAttack(world: World, env: THREE.Texture, clay: Promise<Clay>, renderer: THREE.WebGLRenderer) {
  const root = new THREE.Group(); world.scene.add(root); root.visible = false;
  const big = [mothership(env, new THREE.Color(0.05, 0.022, 0.045))], seats: [number, number, number, number][] = [[4, 118, -215, 3.4], [-190, 165, -330, 3], [210, 150, -300, 2.8], [60, 190, -480, 3.6]]; for (let i = 1; i < seats.length; i++) big.push(big[0].clone()); big.forEach(b => root.add(b));
  const small = fighters(env, 46); root.add(small.group); const fire = createFire(root, 420, puffMap(renderer)), chunks = createStreaks(root, 220, new THREE.MeshStandardMaterial({ color: 0x1b1a22, roughness: 0.8, emissive: 0x1a0601 }), 16, 0.02), embers = createStreaks(root, 260, new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 2.4, 0.5) }), 9, 0.05), flak = createStreaks(root, 120, new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 2.2, 0.5) }), 3, 0.035);
  // Towers in front of the roof, spread across the view, near ones first in the crowd of targets.
  const front = world.buildings.filter(b => b.z < -45 && b.z > -230 && b.top > 4 && Math.abs(b.x) < -b.z * 1.05 + 12), picks: Building[] = [];
  for (let i = 0; i < STRIKES.length; i++) { const want = STRIKE_SIDE[i], b = front.filter(o => !picks.includes(o)).sort((a, c) => score(a, want) - score(c, want))[0]; if (b) picks.push(b); }
  function score(b: Building, want: number) { return Math.abs(Math.atan2(b.x, -b.z) - want) * 90 + Math.abs(-b.z - 110) * 0.25 - b.top * 0.45; }
  const beams = picks.map(() => { const g = new THREE.Group(), tube = (r: number, c: THREE.Color) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); g.add(m); }; tube(0.7, new THREE.Color(3, 4.5, 6)); tube(1.9, new THREE.Color(0.15, 0.7, 1.5)); g.visible = false; root.add(g); return g; });
  const burn = picks.map(() => { const s = glow(new THREE.Color(0.75, 0.2, 0.04), 40); s.visible = false; root.add(s); return s; }), light = new THREE.PointLight(0xff8a3a, 0, 260, 1.1); root.add(light);
  const hero = createHero(env, clay); hero.root.visible = false; root.add(hero.root);
  const army: { a: Actor; x: number; z: number; v: number }[] = []; for (let i = 0; i < 12; i++) { const a = createActor((['splitter', 'stalker', 'splitter', 'screamer'] as const)[i % 4]); a.root.visible = false; a.root.rotation.y = Math.PI; root.add(a.root); army.push({ a, x: (i % 3 - 1) * 2.1 + Math.sin(i * 7) * 0.6, z: -62 - i * 4.2, v: 5.4 + (i % 4) * 0.5 }); }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), r = (n: number) => (Math.random() * 2 - 1) * n, struck = new Set<number>(); let shake = 0, heat = 0;
  const explode = (p: THREE.Vector3, s: number) => {
    for (let i = 0; i < 22; i++) fire.add(a.copy(p).add(d.set(r(3), r(3), r(3)).multiplyScalar(s)), b.set(r(17), r(12) + 7, r(17)).multiplyScalar(s), (6 + Math.random() * 9) * s, 1.3 + Math.random() * 1.7, 0.7 + Math.random() * 0.5, 2.4);
    for (let i = 0; i < 26; i++) chunks.add(p, b.set(r(26), 8 + Math.random() * 26, r(26)).multiplyScalar(s), (0.4 + Math.random() * 1.5) * s, 3.4); for (let i = 0; i < 34; i++) embers.add(p, b.set(r(34), 4 + Math.random() * 32, r(34)).multiplyScalar(s), (0.05 + Math.random() * 0.09) * s, 1 + Math.random() * 1.6);
  };
  const underside = (k: number) => a.set(big[k].position.x, big[k].position.y - 7, big[k].position.z + 8);
  return {
    root, hero, fireHeight(h: number, fov: number) { fire.mat.uniforms.uH.value = h / (2 * Math.tan(fov * Math.PI / 360)); },
    get shake() { return shake; },
    /** t: seconds since the white sky began to fade; below 0 nothing has arrived. heroT: seconds into the hero shot, or -1. */
    update(t: number, dt: number, heroT: number) {
      root.visible = true; shake *= Math.exp(-dt * 3.2); heat *= Math.exp(-dt * 4);
      const came = ease((t + 0.6) / 5.5), on = t > -0.2; big.forEach((m, i) => { m.visible = on; const s = seats[i]; m.position.set(s[0], s[1] + (1 - came) * (120 + i * 30) + Math.sin(t * 0.35 + i) * 1.2, s[2] - (1 - came) * 60); m.scale.setScalar(s[3]); m.rotation.set(-0.12 * (1 - came), Math.PI + [0.1, -0.5, 0.45, 0][i], 0); });
      small.group.visible = on; if (on) { for (let i = 0; i < 46; i++) { const w = i * 2.399, sp = 0.34 + (i % 7) * 0.05, ang = w + t * sp * (i % 2 ? 1 : -1), rad = 55 + (i * 37) % 130, dive = Math.max(0, 1 - t / 3) * 130; a.set(Math.cos(ang) * rad, 34 + (i * 13) % 52 + Math.sin(t * 0.9 + w) * 11 + dive, -115 + Math.sin(ang) * rad * 0.7); b.set(-Math.sin(ang) * (i % 2 ? 1 : -1), Math.cos(t * 0.9 + w) * 0.25 - dive * 0.004, Math.cos(ang) * 0.7 * (i % 2 ? 1 : -1)).normalize(); small.place(i, a, b, 1.5, (i % 2 ? 1 : -1) * 0.75, 9); } small.done(); }
      picks.forEach((p, i) => {
        const s = t - STRIKES[i]; beams[i].visible = s > -0.1 && s < 0.55; const top = p.top - (p.top + 26) * 0.72 * clamp(s / 2.6) ** 2;
        if (beams[i].visible) { underside(i % 3 === 0 ? 0 : i % 3); b.set(p.x, p.top - 3, p.z); beams[i].position.copy(a); beams[i].lookAt(b); const w = s < 0 ? 0.12 : Math.max(0, 1 - s / 0.55) * (0.85 + 0.15 * Math.sin(s * 160)); beams[i].scale.set(w, w, a.distanceTo(b)); }
        if (s > 0 && !struck.has(i)) { struck.add(i); explode(d.set(p.x, p.top - 4, p.z + p.d * 0.4).clone(), 1.15); shake = Math.min(1, shake + 0.55); heat = 1; light.position.set(p.x, p.top + 6, p.z + 12); }
        if (s > 0 && s < 3) { world.collapse(p, clamp(s / 2.6)); if (Math.random() < dt * 26) fire.add(a.set(p.x + r(p.w / 2), top + r(5), p.z + r(p.d / 2) + 5), b.set(r(5), 3, r(5) + 3), 9 + Math.random() * 8, 2.4, 0.5 + Math.random() * 0.6, 1.4); }
        burn[i].visible = s > 0.1; if (s > 0.1) { burn[i].position.set(p.x, top + 4, p.z + p.d * 0.6); (burn[i].material as THREE.SpriteMaterial).opacity = Math.min(1, s) * (0.55 + 0.2 * Math.sin(t * 11 + i) + 0.12 * Math.sin(t * 23 + i * 2)); if (Math.random() < dt * 3.2) fire.add(a.set(p.x + r(5), top + 2, p.z + r(5) + 4), b.set(r(2) + 2, 7, r(2)), 9, 3.6, 0.35, 2.2); }
      });
      light.intensity = heat * 900; if (t > 1.2 && heroT < 5 && Math.random() < dt * 15) { const s = Math.random() < 0.5 ? -1 : 1; flak.add(a.set(s * (34 + Math.random() * 70), -4, -50 - Math.random() * 130), b.set(-s * (6 + Math.random() * 26), 88 + Math.random() * 40, -30 + r(26)), 0.22, 1.9); }
      fire.update(dt); chunks.update(dt); embers.update(dt); flak.update(dt);
      const h = heroT >= 0; hero.root.visible = h; for (const m of army) { m.a.root.visible = h; if (h) { m.a.root.position.set(m.x, 0, Math.min(-22, m.z + heroT * m.v)); m.a.act(dt, { speed: m.v, yell: Math.max(0, Math.sin(heroT * 2 + m.x * 5)) }); } }
    },
    /** Puts the city back and frees everything the film used. */
    finish() { picks.forEach((p, i) => { if (struck.has(i) || i % 2 === 0) world.collapse(p, 1); }); world.scene.remove(root); root.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); }); },
  };
}
