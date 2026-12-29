import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { FILM, GLOW, type Post } from './post';
import type { Chip } from './sharp';

/**
 * The steady picture. Every picture is drawn a hair's breadth beside the last, and what was seen before is kept and gathered.
 * After a few pictures each point of the screen holds many looks at the world: edges, rails and bolts far smaller than a point come out as fine as on film,
 * and a picture drawn with few points fills a screen of many.
 */
const halton = (i: number, base: number) => { let f = 1, r = 0; for (let n = i + 1; n > 0; n = Math.floor(n / base)) { f /= base; r += f * (n % base); } return r; };
/** How far picture number i is shifted, in points of what is drawn. */
export const nudge = (i: number): [number, number] => [halton(i, 2) - 0.5, halton(i, 3) - 0.5];
/** How many different shifts, for a picture that is drawn `scale` times as fine as the screen. */
export const nudges = (scale: number): number => Math.min(48, Math.max(8, Math.round(8 / (scale * scale))));

/** What one picture was seen with. The lens stands in the middle of its scene, and everything is laid round it. */
export interface Sight { /** What the lens does, and how it is turned. */ p: THREE.Matrix4; w: THREE.Matrix4; /** Where it really is, in the world's own measure, and how the whole scene is turned. */ eye: THREE.Vector3; turn: THREE.Quaternion; /** Where the thing stands that flies with the lens. */ body: THREE.Matrix4; /** How the stars are turned, where they turn on their own over ground that stands still. */ sky?: THREE.Quaternion }
/** From what the lens sees now to where the same thing was on the screen a picture ago: for all that stands still, for the ship, and for stars that turn on their own. */
export function follow(was: Sight, now: Sight): { world: THREE.Matrix4; body: THREE.Matrix4; sky: THREE.Matrix4 } {
  const M = () => new THREE.Matrix4(), move = (v: THREE.Vector3, k = 1) => M().makeTranslation(v.x * k, v.y * k, v.z * k), into = was.p.clone().multiply(was.w.clone().invert()), Fw = M().makeRotationFromQuaternion(was.turn), Fn = M().makeRotationFromQuaternion(now.turn).invert();
  const none = new THREE.Quaternion(); return { sky: into.clone().multiply(M().makeRotationFromQuaternion(was.sky ?? none)).multiply(M().makeRotationFromQuaternion(now.sky ?? none).invert()).multiply(now.w), world: into.clone().multiply(Fw).multiply(move(now.eye.clone().sub(was.eye))).multiply(Fn).multiply(now.w), body: into.clone().multiply(was.body).multiply(now.body.clone().invert()).multiply(now.w) };
}
/** A world, or anything else far away. */
export interface Ball { /** What its ground is fastened to: this may turn, and grow. */ o: THREE.Object3D; /** Its middle, as the scene has it. */ at: THREE.Vector3; /** How large it is drawn. */ r: number; /** How many times as far its air, its rings or its moons reach. */ reach?: number; /** Its slice of depth. In it lies its true shape, pressed flat. */ slice?: Record<string, THREE.IUniform<number>> }
/** A world with nothing round it but its air. */
export const AIRY = 1.06;
/** How many worlds are followed at once, each on its own way: a moon, its planet, and one more. */
export const BALLS = 3;
/** The same for one world, which may come nearer, turn, or grow in the telescope. a and b: how it stood then, and how it stands now. */
export const trail = (was: Sight, now: Sight, a: THREE.Matrix4, b: THREE.Matrix4): THREE.Matrix4 => was.p.clone().multiply(was.w.clone().invert()).multiply(a).multiply(b.clone().invert()).multiply(now.w);
/** The worlds that fill the most of the picture. One that is behind you does not count, however large it is. into: from the scene to the lens. half: from the middle of the picture to its corner, as an angle. */
export function largest(all: readonly Ball[], into: THREE.Matrix4, half: number): Ball[] {
  const v = new THREE.Vector3(), seen: { b: Ball; wide: number }[] = []; for (const b of all) { const d = v.copy(b.at).applyMatrix4(into).length(); if (!(d > 0) || !(b.r > 0)) continue; const wide = Math.asin(Math.min(1, b.r / d)); if (Math.acos(Math.min(1, Math.max(-1, -v.z / d))) < half + wide) seen.push({ b, wide }); }
  return seen.sort((a, b) => b.wide - a.wide).slice(0, BALLS).map(s => s.b);
}
/** How far away something stands that has this depth, -1 to 1. a and b: the two numbers of the lens that make depth. */
export const beyond = (a: number, b: number, depth: number): number => b / Math.min(a + depth, -1e-8);
/** How many points for each unit of the page. fine: of the finished picture, start and least: of what is drawn. */
export function density(w: number, h: number, dots: number, chip: Chip): { fine: number; start: number; least: number } {
  const most = { phone: 2.6e6, weak: 2.4e6, strong: 5.2e6, card: 9e6 }[chip], fine = Math.min(dots, chip === 'phone' ? 2.5 : 2, Math.sqrt(most / (w * h))); return { fine, start: fine * { phone: 0.64, weak: 0.7, strong: 1, card: 1 }[chip], least: fine * { phone: 0.42, weak: 0.52, strong: 0.6, /* Never fewer points than a full HD screen has. */ card: Math.min(0.85, Math.max(0.6, Math.sqrt(2.6e6 / (w * h * fine * fine)))) }[chip] };
}

/** How many parts of somebody who walks are followed at once, and how near to the skin of one a point still belongs to it, in metres. */
export const LIMBS = 13; const NEAR = 0.05;
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const GATHER = /* glsl */ `precision highp sampler2D; varying vec2 vUv; uniform sampler2D tNow, tDepth, tOld; uniform vec2 uIn, uOut, uJit; uniform mat4 uWorld, uBody, uSky, uNear[${BALLS}]; uniform float uTurns, uFrom; uniform mat4 uLimb[${LIMBS}]; uniform vec4 uLimbA[${LIMBS}], uLimbB[${LIMBS}]; uniform int uLimbs; uniform vec4 uRay, uBodyA, uBodyB, uBall[${BALLS}], uSlice[${BALLS}]; uniform float uReach[${BALLS}]; uniform vec2 uDeep; uniform float uKeep, uSplit, uRoom;
  /* Bright sparks weigh less, or one of them would light a whole point for a moment. */
  vec3 K(vec3 c){ c = clamp(c, 0., 900.); return c / (1. + max(c.r, max(c.g, c.b))); } vec3 U(vec3 c){ return c / max(1. - max(c.r, max(c.g, c.b)), 1e-3); }
  vec3 Y(vec3 c){ return vec3(dot(c, vec3(.25,.5,.25)), dot(c, vec3(.5,0.,-.5)), dot(c, vec3(-.25,.5,-.25))); } vec3 X(vec3 c){ return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
  vec2 back(mat4 m, vec4 v){ vec4 q = m * v; return q.w > 0. ? q.xy / q.w * .5 + .5 : vec2(-1.); }
  /* How far away what stands at this depth is. Some lenses keep the far half for mountains and beyond. */
  float away(float z){ float n = z * 2. - 1.; if (uSplit > 0. && n > 0.) return 1600. * exp2(n * uSplit); return uDeep.y / min(uDeep.x + n, -1e-8); }
  /* How far a point is from the skin of a round part between a and b. */
  float off2(vec3 p, vec4 a, vec3 b){ vec3 ab = b - a.xyz, pa = p - a.xyz; return length(pa - ab * clamp(dot(pa, ab) / max(dot(ab, ab), 1e-6), 0., 1.)) - a.w; }
  bool inside(vec2 u){ return all(lessThan(abs(u - .5), vec2(.5))); }
  vec4 old(vec2 u){ vec4 c = texture2D(tOld, u); return c.r + c.g + c.b < 1e5 ? c : vec4(0.); }
  /* Read this way the kept picture stays sharp however often it is moved. */
  vec3 fine(vec2 u){ vec2 p = u * uOut, c = floor(p - .5) + .5, f = p - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2, a = (c - 1.) / uOut, b = (c + w2 / w) / uOut, d = (c + 2.) / uOut;
    vec4 s = vec4(K(old(vec2(b.x, a.y)).rgb), 1.) * w.x * w0.y + vec4(K(old(vec2(a.x, b.y)).rgb), 1.) * w0.x * w.y + vec4(K(old(b).rgb), 1.) * w.x * w.y + vec4(K(old(vec2(d.x, b.y)).rgb), 1.) * w3.x * w.y + vec4(K(old(vec2(b.x, d.y)).rgb), 1.) * w.x * w3.y; return clamp(s.rgb / s.a, 0., .999); }
  void main(){
    vec2 p = vUv * uIn, big = uOut / uIn; ivec2 i = ivec2(floor(p + uJit)), last = ivec2(uIn) - 1; vec2 off = vec2(i) + .5 - uJit - p; vec3 sum = vec3(0.), m1 = vec3(0.), m2 = vec3(0.), lo = vec3(9.), hi = vec3(-9.); float sumw = 0., best = 0., z = 1., calm = 1.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec2 o = ivec2(x, y), at = clamp(i + o, ivec2(0), last); vec4 t4 = texelFetch(tNow, at, 0); calm = min(calm, t4.a); vec3 c = K(t4.rgb); c = c.r == c.r && c.g == c.g && c.b == c.b ? c : vec3(0.); vec3 k = Y(c); vec2 d = (off + vec2(o)) * big; float w = exp(-1.35 * dot(d, d)); sum += k * w; sumw += w; best = max(best, w); m1 += k; m2 += k * k; lo = min(lo, k); hi = max(hi, k); if ((x == 0) == (y == 0)) z = min(z, texelFetch(tDepth, at, 0).r); }
    /* In a room with windows, the room has the near half of the depth for itself. */ if (uRoom > .5 && z < .5) z *= 2.;
    vec3 now = sum / max(sumw, 1e-5), mean = m1 / 9., wide = sqrt(max(m2 / 9. - mean * mean, 0.)); vec2 n = vUv * 2. - 1.;
    /* Where was this a picture ago? The ship and the suit fly with the lens: near them everything goes their way. A planet is a ball. All else stands still. */
    vec3 ray = vec3((n + uRay.zw) / uRay.xy, -1.); vec4 here = vec4(ray * away(z), 1.); vec2 u, u2 = back(uWorld, vec4(ray, 0.)); bool sure = false;
    if (uTurns > .5 && z > .9999) { u = back(uSky, vec4(ray, 0.)); sure = true; } else {
    if (uBodyA.w > 0. && off2(here.xyz, uBodyA, uBodyB.xyz) < 0.) { if (uLimbs == 0) { u = back(uBody, here); sure = true; }
      else { float near1 = ${NEAR}; for (int i = 0; i < ${LIMBS}; i++) { if (i >= uLimbs) break; float d = off2(here.xyz, uLimbA[i], uLimbB[i].xyz); if (d < near1) { near1 = d; u = back(uLimb[i], here); sure = true; } } } }
    if (sure) {} else if (here.z > -uFrom) { u = back(uWorld, here); sure = true; }
    else { /* The slice of depth tells which world this is, and the place in the slice how far away this very point is. */
      float n = z * 2. - 1.; bool sliced = false; for (int i = 0; i < ${BALLS}; i++) { vec4 s = uSlice[i]; if (s.y > 0.) { sliced = true; if (abs(n - s.x) <= s.y * 1.05) { u = back(uNear[i], vec4(ray * (s.z + s.w * (n - s.x) / s.y), 1.)); sure = true; } } }
      if (!sure) { /* The first world on this line. Where there is none, the one it passes closest to: that is its air, or its ring. */
      vec3 d = normalize(ray); float t = 1e9, miss = 1e9, reach = 0.; u = back(uWorld, here); for (int i = 0; i < ${BALLS}; i++) { vec4 b = uBall[i]; float m = dot(d, b.xyz), q = m * m - dot(b.xyz, b.xyz) + b.w * b.w; if (b.w <= 0. || m <= 0.) continue; bool hit = q > 0.; float at = hit ? m - sqrt(q) : m, by = sqrt(max(b.w * b.w - q, 0.)) / b.w; if (hit ? !sure || at < t : !sure && by < miss) { sure = sure || hit; t = at; miss = by; reach = uReach[i]; u = back(uNear[i], vec4(d * at, 1.)); } }
      /* Nothing there but stars: they go with the sky. Only through air and rings is it worth a look. */ if (z > .999995 && (sure || miss > reach)) { u = u2; sure = true; } else if (sliced) sure = false; } } }
    /* Beside a planet, and through clouds: the one that looks more like what is here now. */
    if (!sure && length((u - u2) * uOut) > .4) { float e1 = distance(Y(K(old(u).rgb)), mean) + (inside(u) ? 0. : 9.), e2 = distance(Y(K(old(u2).rgb)), mean) + (inside(u2) ? .02 : 9.); if (e2 < e1) u = u2; }
    float seen = inside(u) ? old(u).a * uKeep : 0.; vec3 kept = Y(fine(u)); float far = length((u - vUv) * uOut), loose = mix(1.9, 1.15, smoothstep(.5, 24., far)) * mix(.4, 1., calm = clamp(calm, 0., 1.)); vec3 l = max(mean - wide * loose - .003, lo - wide * .06), h = min(mean + wide * loose + .003, hi + wide * .06), mid = (l + h) * .5, half_ = (h - l) * .5 + 1e-5, v = kept - mid, t = abs(v / half_); float over = max(t.x, max(t.y, t.z)); if (over > 1.) kept = mid + v / over;
    /* What was hidden until now starts to gather anew. */
    seen = min(min(seen, mix(40., 5., smoothstep(1.2, 5., over))), mix(.8, 40., calm)); float add = clamp(best, .02, 1.), k = seen < .5 ? 1. : max(add / (seen + add), .035 * add); now.x = max(now.x, 0.); vec3 o = X(mix(kept, now, k)); gl_FragColor = vec4(U(clamp(o, 0., .9985)), min(seen + add, 40.));
  }`;
const SMALL = 'varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; void main(){ gl_FragColor = vec4((texture2D(t, vUv + uPx * vec2(-.25,-.25)).rgb + texture2D(t, vUv + uPx * vec2(.25,-.25)).rgb + texture2D(t, vUv + uPx * vec2(-.25,.25)).rgb + texture2D(t, vUv + uPx * vec2(.25,.25)).rgb) * .25, 1.); }';

/** For snow, dust and sparks, which go their own way: where they are drawn they lower the picture's fourth channel, and there the newest look counts most. */
export function alive<T extends THREE.Material>(m: T): T { const add = m.blending === THREE.AdditiveBlending; m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; return m; }

/** What flies along with the lens. Everything closer than r to the line from a to b belongs to it. */
export interface Limb { o: THREE.Object3D; a: THREE.Vector3; b: THREE.Vector3; r: number }
export interface Body extends Limb { /** The parts of somebody who walks: each swings on its own, and each is followed on its own way. */ limbs?: readonly Limb[] }
/** Which part a point belongs to: the one whose skin is nearest. -1 when it is further than a hand's breadth from all of them, so that the ground beside a boot stays ground. In the picture itself the graphics chip does the same. */
export function limbAt(limbs: readonly Limb[], p: THREE.Vector3): number { let best = NEAR, k = -1; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); limbs.forEach((l, i) => { a.copy(l.a).applyMatrix4(l.o.matrixWorld); b.copy(l.b).applyMatrix4(l.o.matrixWorld).sub(a); c.copy(p).sub(a); const d = c.addScaledVector(b, -Math.min(1, Math.max(0, c.dot(b) / Math.max(1e-6, b.lengthSq())))).length() - l.r; if (d < best) { best = d; k = i; } }); return k; }
export interface Steady extends Post { /** What the lens needs to know of the place it is in. eye: where it is, turn: how the scene is turned, balls: the worlds that can be seen, body: what flies along with the lens, split: how much depth is kept for what is far. */ at: { eye: { x: number; y: number; z: number }; turn: THREE.Quaternion | null; balls: readonly Ball[]; body: Body | null; split: number; /** The lens is in a room that keeps the near half of the depth for itself, so that nothing from outside shows through a gap in its walls. */ room?: boolean; /** From this depth on, -1 to 1, depth only says what covers what, and not how far away it is. */ from?: number; /** How the stars are turned over a ground that stands still. */ sky?: THREE.Quaternion | null }; /** Forgets what was gathered: the next picture is a new one. */ cut(): void; /** Learns every step of the picture in the background, before the first one is needed. */ learn(): Promise<void> }
export function createSteadyPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Steady {
  const type = THREE.HalfFloatType, raw = new THREE.WebGLRenderTarget(4, 4, { type, depthTexture: new THREE.DepthTexture(4, 4) }), flat = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false, ...o }), past = [flat(), flat()], half = flat(), kept = [0, 1].map(() => flat({ type: THREE.UnsignedByteType })), glow = GLOW(), V2 = () => new THREE.Vector2(), M4 = () => new THREE.Matrix4();
  const quad = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending }));
  const g = { tNow: { value: raw.texture }, tDepth: { value: raw.depthTexture }, tOld: { value: past[0].texture }, uIn: { value: V2() }, uOut: { value: V2() }, uJit: { value: V2() }, uWorld: { value: M4() }, uNear: { value: Array.from({ length: BALLS }, M4) }, uBody: { value: M4() }, uSky: { value: M4() }, uTurns: { value: 0 }, uRoom: { value: 0 }, uRay: { value: new THREE.Vector4() }, uDeep: { value: V2() }, uBall: { value: Array.from({ length: BALLS }, () => new THREE.Vector4()) }, uSlice: { value: Array.from({ length: BALLS }, () => new THREE.Vector4()) }, uReach: { value: new Array<number>(BALLS).fill(AIRY) }, uFrom: { value: 160 }, uBodyA: { value: new THREE.Vector4() }, uBodyB: { value: new THREE.Vector4() }, uLimb: { value: Array.from({ length: LIMBS }, M4) }, uLimbA: { value: Array.from({ length: LIMBS }, () => new THREE.Vector4()) }, uLimbB: { value: Array.from({ length: LIMBS }, () => new THREE.Vector4()) }, uLimbs: { value: 0 }, uSplit: { value: 0 }, uKeep: { value: 0 } }, gather = quad(GATHER, g), s = { t: { value: past[0].texture }, uPx: { value: V2() } }, shrink = quad(SMALL, s);
  const f = FILM(true), film = new FullScreenQuad(f.material), blank = (): Sight => ({ p: M4(), w: M4(), eye: new THREE.Vector3(), turn: new THREE.Quaternion(), body: M4(), sky: new THREE.Quaternion() }), back = M4(), mid = new THREE.Vector3(); let was = blank(), now = blank(), bodyWas: THREE.Object3D | null = null, skyWas = false, first = 0; /** How each world stood a picture ago, and each part of the one who walks. */ let trails = new Map<THREE.Object3D, THREE.Matrix4>(); let sc = scene, cam = camera as THREE.PerspectiveCamera, scWas: THREE.Scene | null = null, camWas: THREE.Camera | null = null, turn = 0, n = 0, fresh = true, wide = 1;
  f.uniforms.tGlow.value = glow.renderTargetsHorizontal[0].texture;
  const post: Steady = {
    fx: f.fx, lens: f.lens, shock: f.shock, melt: 0, zoom: 1, slow: 0, at: { eye: { x: 0, y: 0, z: 0 }, turn: null, balls: [], body: null, split: 0 }, get height() { return raw.height; }, cut() { fresh = true; },
    async learn() {
      const geo = new THREE.PlaneGeometry(2, 2), old = renderer.getRenderTarget(), set = (to: THREE.WebGLRenderTarget | null, all: THREE.Material[]) => { const s = new THREE.Scene(); for (const m of all) s.add(new THREE.Mesh(geo, m)); renderer.setRenderTarget(to); return renderer.compileAsync(s, new THREE.Camera()); };
      const all = [set(half, [gather.material as THREE.Material, shrink.material as THREE.Material, glow.materialHighPassFilter, ...glow.separableBlurMaterials, glow.compositeMaterial, glow.blendMaterial]), set(null, [f.material])]; renderer.setRenderTarget(old); await Promise.all(all); geo.dispose();
    }, view(a, b) { sc = a; cam = b as THREE.PerspectiveCamera; },
    keep() { this.render(0); const old = renderer.getRenderTarget(); first = 1 - first; renderer.setRenderTarget(kept[first]); film.render(renderer); renderer.setRenderTarget(old); f.uniforms.tKeep.value = kept[first].texture; },
    render(dt) {
      const e = cam.projectionMatrix.elements, x = e[8], y = e[9], [jx, jy] = nudge(n++ % nudges(raw.width / past[0].width)); e[8] -= 2 * jx / raw.width; e[9] -= 2 * jy / raw.height; renderer.setRenderTarget(raw); renderer.clear(); renderer.render(sc, cam); e[8] = x; e[9] = y;
      const { eye, balls, body, from } = this.at, limbs = body?.limbs ?? []; now.p.copy(cam.projectionMatrix); now.w.copy(cam.matrixWorld); now.eye.set(eye.x, eye.y, eye.z); if (this.at.turn) now.turn.copy(this.at.turn); else now.turn.identity(); if (body) now.body.copy(body.o.matrixWorld); else now.body.identity(); if (this.at.sky) now.sky!.copy(this.at.sky); else now.sky!.identity();
      // In another scene, only what stays on the same spot of the screen can be kept.
      const other = sc !== scWas || cam !== camWas; g.uTurns.value = this.at.sky && skyWas ? 1 : 0; skyWas = !!this.at.sky; if (other) { back.copy(now.p); for (const u of [g.uWorld, g.uBody, g.uSky]) u.value.copy(back); } else { const m = follow(was, now); g.uWorld.value.copy(m.world); g.uSky.value.copy(m.sky); g.uBody.value.copy(body && body.o === bodyWas ? m.body : m.world); }
      g.uRay.value.set(e[0], e[5], e[8], e[9]); g.uDeep.value.set(e[10], e[14]); g.uFrom.value = from !== undefined ? beyond(e[10], e[14], from) : this.at.split > 0 ? 1600 : 160; back.copy(now.w).invert(); const big = largest(balls, back, Math.atan(Math.hypot((1 + Math.abs(e[8])) / e[0], (1 + Math.abs(e[9])) / e[5]))); for (let i = 0; i < BALLS; i++) { const b = big[i], a = b && trails.get(b.o), to = g.uNear.value[i], c = b?.slice; g.uSlice.value[i].set(c?.uSlot.value ?? 0, c?.uThin.value ?? 0, c?.uMid.value ?? 0, c?.uSpan.value ?? 0); if (!b) { g.uBall.value[i].set(0, 0, 0, 0); continue; } mid.copy(b.at).applyMatrix4(back); g.uBall.value[i].set(mid.x, mid.y, mid.z, b.r); g.uReach.value[i] = b.reach ?? AIRY; if (other) to.copy(now.p); else to.copy(a ? trail(was, now, a, b.o.matrixWorld) : g.uWorld.value); } { const next = new Map<THREE.Object3D, THREE.Matrix4>(); limbs.forEach((l, i) => { const a = trails.get(l.o), to = g.uLimb.value[i]; to.copy(other ? now.p : a ? trail(was, now, a, l.o.matrixWorld) : g.uWorld.value); for (const [q, v] of [[l.a, g.uLimbA.value[i]], [l.b, g.uLimbB.value[i]]] as const) { mid.copy(q).applyMatrix4(l.o.matrixWorld).applyMatrix4(back); v.set(mid.x, mid.y, mid.z, l.r); } }); g.uLimbs.value = limbs.length;
        for (const b of [...balls, ...limbs]) if (!next.has(b.o)) next.set(b.o, (trails.get(b.o) ?? M4()).copy(b.o.matrixWorld)); trails = next; } g.uBodyA.value.w = 0; if (body) for (const [q, v] of [[body.a, g.uBodyA.value], [body.b, g.uBodyB.value]] as const) { mid.copy(q).applyMatrix4(now.body).applyMatrix4(back); v.set(mid.x, mid.y, mid.z, body.r); } g.uSplit.value = this.at.split; g.uRoom.value = this.at.room ? 1 : 0; bodyWas = body?.o ?? null; [was, now] = [now, was]; scWas = sc; camWas = cam; g.tOld.value = past[turn].texture; g.uJit.value.set(jx, jy); g.uKeep.value = fresh ? 0 : 1; fresh = false; turn = 1 - turn; renderer.setRenderTarget(past[turn]); gather.render(renderer);
      s.t.value = past[turn].texture; renderer.setRenderTarget(half); shrink.render(renderer); glow.render(renderer, half, half, dt, false); f.uniforms.tDiffuse.value = past[turn].texture; f.set(dt, this.melt, this.zoom); renderer.setRenderTarget(null); film.render(renderer);
    },
    resize(w, h, scale, fine = 1) {
      const W = Math.round(w * fine), H = Math.round(h * fine), a = Math.round(w * scale), b = Math.round(h * scale); f.uniforms.uAspect.value = w / h; renderer.setPixelRatio(1); const c = renderer.domElement; if (c.width !== W || c.height !== H) { renderer.setSize(W, H, false); for (const t of [...past, ...kept]) t.setSize(W, H); fresh = true; }
      raw.setSize(a, b); wide = Math.min(1, Math.sqrt(1.1e6 / (w * h))); half.setSize(Math.round(w * wide * 0.5), Math.round(h * wide * 0.5)); glow.setSize(half.width, half.height); g.uIn.value.set(a, b); g.uOut.value.set(W, H); s.uPx.value.set(1 / half.width, 1 / half.height); (f.uniforms.uPx.value as THREE.Vector2).set(1 / W, 1 / H);
    },
  };
  if (import.meta.env.DEV) Object.assign(post, { parts: { gather, shrink, glow, film, raw, past, half } });
  return post;
}
