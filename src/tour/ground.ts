import * as THREE from 'three';
import { AIR, rgb, type AirUniforms } from './air';
import { height } from './heights';
import { MOST as FARTHEST, SPLIT } from './lens';
import { LOOKS } from './looks';
import { drawn, inside, snap, type GroundMap, type MapAsk } from './maps';
import { soil, stones, tileTexture } from './tile';
import type { World } from './worlds';

let tiles: { soil: THREE.Texture; stones: THREE.Texture } | null = null;
export const groundTiles = () => (tiles ??= { soil: tileTexture(soil, 512, 7), stones: tileTexture(stones, 512, 9) });

/** One ring of squares. Each ring is twice as coarse as the one inside it, and its edge bends to fit the next. */
function ring(n: number, hole: boolean): THREE.BufferGeometry {
  const h = n / 2, p = new Float32Array((n + 1) ** 2 * 3), index: number[] = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.set([i - h, 0, j - h], (j * (n + 1) + i) * 3); const cut = h / 2 - 2;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i - h, z = j - h; if (hole && x >= -cut && x < cut && z >= -cut && z < cut) continue; const a = j * (n + 1) + i, b = a + n + 1; if ((i + j) & 1) index.push(a, b, a + 1, a + 1, b, b + 1); else index.push(a, b, b + 1, a, b + 1, a + 1); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(index); return g;
}
/** Beyond the maps: how high and low the land swings over hundreds of kilometres, and how much of its near shape it keeps. Worlds with a sea get their continents from it. */
const FAR: Partial<Record<World['id'], [number, number]>> = { earth: [9000, 0.12], trappist: [7000, 0.12], titan: [900, 0.4], pluto: [2400, 0.5], mirror: [2600, 0.3], io: [900, 0.5], venus: [2600, 0.6], cancri: [60, 1], moon: [1600, 0.9], mercury: [1600, 0.9] };
const MOST = 20;
/** The wide map ends in no line: along a broad, uneven, round belt it melts into the ground that is only told, never mapped. Both shaders must agree about it. */
const MELT = 'float melt(vec3 at, vec2 p){ vec2 u = p * at.z + at.xy - .5; float r = length(u); return r > .62 ? 0. : smoothstep(.47, .2, r + (textureLod(uSoil, u * 1.3 + .37, 3.).b - .68) * .55); }';
/** The average height of a map: the ground beyond it has to stand as high, or it takes other colours. */
export const mean = (h: ArrayLike<number>): number => { let s = 0, n = 0; for (let i = 0; i < h.length; i += 37) { s += h[i]; n++; } return n ? s / n : 0; };
const VERT = `${AIR} attribute vec3 aRing; uniform sampler2D uMapA, uMapB, uMapC; uniform vec3 uAtA, uAtB, uAtC; varying vec3 vT, vAdd, vSun; uniform float uFar, uMost, uSea, uTime, uWide, uOwn, uMid, uMean, uLone; uniform vec3 uTexel; uniform vec2 uCamAt; uniform sampler2D uSoil; varying vec3 vP; varying vec2 vQ; varying float vH;
  vec4 look(sampler2D m, vec3 at, vec2 p){ return textureLod(m, p * at.z + at.xy, 0.); }
  // Where the squares are wider than the points of the map, a corner takes the middle height of the ground round it: crests stay lines and do not become teeth. k: on its way to the next, coarser ring.
  float wideOf(float c, float t){ return c > t * 1.5 ? c * .25 : 0.; } vec4 look4(sampler2D m, vec3 at, vec2 p, float t, float k){ float o = mix(wideOf(aRing.x, t), wideOf(aRing.x * 2., t), k); if (o <= 0.) return look(m, at, p); return (look(m, at, p + vec2(o, o)) + look(m, at, p + vec2(-o, o)) + look(m, at, p + vec2(o, -o)) + look(m, at, p - vec2(o, o))) * .25; }
  float edge(vec3 at, vec2 p){ vec2 u = abs(p * at.z + at.xy - .5); return smoothstep(.485, .4, max(u.x, u.y)); }
  ${MELT}
  void main(){ vec2 g = position.xz; float k = smoothstep(.72, .9, max(abs(g.x), abs(g.y)) / HALF); g -= mod(g, 2.) * k; vec2 p = g * aRing.x + aRing.yz; vec4 a = look4(uMapA, uAtA, p, uTexel.x, k); float wa = melt(uAtA, p), h = a.x + a.y; if (wa < 1.) { vec2 f = p + uCamAt; float big = (textureLod(uSoil, f / 1.13e6 + .21, 1.).b - uMid) * uWide + (textureLod(uSoil, f / 2.1e5, 1.).b - uMid) * uWide * .22; h = mix(uMean + (h - uMean) * uOwn * mix(1., smoothstep(2.6e5, 9e4, length(p)), uLone) + big, h, wa); } float wb = edge(uAtB, p), wc = edge(uAtC, p); if (wb > 0.) { vec4 b = look4(uMapB, uAtB, p, uTexel.y, k); h = mix(h, b.x + b.y, wb); } if (wc > 0.) { vec4 c = look4(uMapC, uAtC, p, uTexel.z, k); h = mix(h, c.x + c.y, wc); }
    vH = h; float y = max(h, uSea);
    #ifdef WAVES
      if (h < uSea + .6) { vec2 w = p + uCamAt; float d = length(p), near = smoothstep(900., 60., d), swell = sin(w.x * .21 + uTime * 1.1 + sin(w.y * .06) * 1.6) * .16 + sin(w.x * .09 - w.y * .05 + uTime * .7) * .22; y = max(h, uSea + swell * near); }
    #endif
    float d = length(p), phi = min(d / uR, 1.5), sn = sin(phi * .5); vec2 dir = d > 1e-3 ? p / d : vec2(0.); vec3 w = vec3(dir.x * (uR + y) * sin(phi), y * cos(phi) - 2. * uR * sn * sn - uAlt, dir.y * (uR + y) * sin(phi)); if (d < 2000.) w.xz = p; vP = w; vQ = p; vec4 v = viewMatrix * vec4(w + cameraPosition, 1.); gl_Position = projectionMatrix * v; float W = gl_Position.w; if (W > uFar) gl_Position.z = W * min(.99999, log2(W / uFar) / uMost);
    // The haze in front of each point, worked out at the corners: it changes slowly.
    float far = length(w); vAdd = air(w / max(far, 1e-3), far, 6, vT); vec3 up = normalize(vec3(w.x, w.y + uR + uAlt, w.z)); vSun = sunAt(y, dot(up, uSun)); }`;
const FRAG = (w: World) => `#define PI 3.14159265
  ${AIR} uniform sampler2D uMapA, uMapB, uMapC, uLitA, uLitB, uLitC, uSoil, uStones, uShade, uMirror; uniform vec3 uAtA, uAtB, uAtC, uA, uB, uSteep, uLow, uRock, uFill, uGrass, uGlow, uSeaCol, uTexel; uniform vec2 uCamAt, uScreen; uniform mat4 uShadeAt; uniform float uSea, uTime, uExpo, uRough, uGloss, uRipple, uDeep, uStony, uCover, uShadeOn, uLampOn; uniform vec4 uBlast, uLamp, uVeil; uniform vec3 uVeilCol; uniform float uWide, uOwn, uMid, uMean, uLone, uLift; varying vec3 vP, vT, vAdd, vSun; varying vec2 vQ; varying float vH;
  float edge(vec3 at, vec2 p){ vec2 u = abs(p * at.z + at.xy - .5); return smoothstep(.485, .4, max(u.x, u.y)); }
  ${MELT}
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  const mat2 TURN = mat2(.8, .6, -.6, .8);
  // Shadows of the ship, the stones and you.
  float shadeOf(vec3 p){ if (uShadeOn < .5) return 1.; vec4 s = uShadeAt * vec4(p, 1.); vec3 u = s.xyz * .5 + .5; float rim = max(abs(u.x - .5), abs(u.y - .5)); if (rim > .49 || u.z > 1.) return 1.; vec2 n = vec2(textureSize(uShade, 0)), f = u.xy * n - .5, b = (floor(f) + .5) / n, r = fract(f); vec2 o = 1. / n; vec4 z = vec4(textureLod(uShade, b, 0.).r, textureLod(uShade, b + vec2(o.x, 0.), 0.).r, textureLod(uShade, b + vec2(0., o.y), 0.).r, textureLod(uShade, b + o, 0.).r), t = step(vec4(u.z - .00006), z); /* It ends softly, never at a straight line. */ return mix(1., mix(mix(t.x, t.y, r.x), mix(t.z, t.w, r.x), r.y), smoothstep(.49, .4, rim) * smoothstep(1., .92, u.z)); }
  // A tile is never laid twice the same way side by side: its place jumps from patch to patch, so no pattern shows from above.
  vec4 wild(vec2 p, vec2 a, vec2 b, float k){ k *= 13.; float i = floor(k), f = k - i; vec4 u = textureGrad(uSoil, p + sin(vec2(3., 7.) * i), a, b), v = textureGrad(uSoil, p + sin(vec2(3., 7.) * (i + 1.)), a, b); return mix(u, v, smoothstep(.2, .8, f - .1 * dot(u.rgb - v.rgb, vec3(1.)))); }
  vec3 lava(vec2 q){ vec2 w = (texture2D(uSoil, q / 71. + uTime * .0011).rg - .5) * 5.; float a = texture2D(uSoil, (q + w) / 38. + vec2(uTime * .0021, 0.)).b, b = texture2D(uSoil, (q * TURN + w * 2.) / 9.7 - vec2(0., uTime * .004)).b, big = texture2D(uSoil, q / 640.).b; float heat = smoothstep(.62, .28, a * .62 + b * .38 + (big - .5) * .35); vec3 c = mix(vec3(.028,.02,.018), vec3(1.5,.16,.012), smoothstep(.12, .5, heat)); c = mix(c, vec3(4.6,1.35,.17), smoothstep(.45, .8, heat)); return mix(c, vec3(8.,4.6,1.6), smoothstep(.82, 1., heat)); }
  // Clouds as they lie over the world, seen from high above: great swirls first, then their wisps. 0 is clear sky, 1 is thick.
  /* A coarse, round bend. Straight from point to point it would smear whole strips of cloud into curtains. */
  float bent(vec2 u){ vec2 n = vec2(textureSize(uSoil, 4)), p = u * n + .5, f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return textureLod(uSoil, (floor(p) + f - .5) / n, 4.).b; }
  float deck(vec2 w){
    #ifdef WAVES
      { vec2 d = w - vec2(330000., -760000.); float r = length(d) / 210000., a = 3.4 * exp(-r * 1.7) * (1. - exp(-r * 9.)); w = vec2(330000., -760000.) + mat2(cos(a), sin(a), -sin(a), cos(a)) * d * (1. + .35 * exp(-r * 2.)); }
    #endif
    vec2 o = vec2(bent(w / 1.31e6), bent(w / 1.31e6 + .5)) - .7; w += o * vec2(1.5e5, .8e5);
    float m = 1. - (texture2D(uSoil, w / 8.3e5, 2.).b * .34 + texture2D(uSoil, TURN * w / 3.1e5, 1.).b * .28 + texture2D(uSoil, w / 1.07e5).b * .2 + texture2D(uSoil, TURN * w / 3.3e4).b * .12 + texture2D(uSoil, w / 8900.).b * .06), t = .3 + .26 * (.5 - uVeil.x); return smoothstep(t - .05, t + .17, m); }
  void main(){
    vec2 p = vQ, q = p + uCamAt; // From high up a dot covers more than the fine maps can show without trembling: they step back, and the coarse one is read smoothed.
    float foot = max(length(dFdx(p)), length(dFdy(p))), far = length(vP), wb = edge(uAtB, p) * smoothstep(5., 1.6, foot / uTexel.y), wc = edge(uAtC, p) * smoothstep(5., 1.6, foot / uTexel.z); vec4 ma = texture2D(uMapA, p * uAtA.z + uAtA.xy); vec2 g = ma.ba, li = texture2D(uLitA, p * uAtA.z + uAtA.xy).rg; float h = ma.x + ma.y, hb = h, hc = h; if (wb > 0.) { vec4 mb = textureLod(uMapB, p * uAtB.z + uAtB.xy, 0.); g = mix(g, mb.ba, wb); hb = mb.x + mb.y; li = mix(li, textureLod(uLitB, p * uAtB.z + uAtB.xy, 0.).rg, wb); } if (wc > 0.) { vec4 mc = textureLod(uMapC, p * uAtC.z + uAtC.xy, 0.); g = mix(g, mc.ba, wc); hc = mc.x + mc.y; li = mix(li, textureLod(uLitC, p * uAtC.z + uAtC.xy, 0.).rg, wc); }
    float wa = melt(uAtA, p); if (wa < 1.) { float own = uOwn * mix(1., smoothstep(2.6e5, 9e4, length(p)), uLone); vec4 f1 = texture2D(uSoil, q / 1.13e6 + .21), f2 = texture2D(uSoil, q / 2.1e5); g = mix(g * own + (f1.rg - .5) * 7. * uWide / 1.13e6 + (f2.rg - .5) * 7. * uWide * .22 / 2.1e5, g, wa); li = mix(mix(vec2(1.), li, own), li, wa); h = mix(uMean + (h - uMean) * own + (f1.b - uMid) * uWide + (f2.b - uMid) * uWide * .22 + (texture2D(uSoil, q / 3.7e4).b - .7) * uWide * .05, h, wa); } h = mix(mix(h, hb, wb), hc, wc); li.x = mix(li.x, 1., uLift);
    float T0 = mix(mix(uTexel.x, uTexel.y, wb), uTexel.z, wc), s = length(g), open = li.y, rough = uRough, gloss = uGloss, deep = uDeep, hot = 0.; vec3 V = -vP / far;
    // The same two tiles at every size: what is too fine for the maps is drawn from them.
    vec2 q1 = TURN * q, dx = dFdx(q), dy = dFdy(q); vec4 t3 = wild(q / 3100., dx / 3100., dy / 3100., texture2D(uSoil, q / 41000.).b), t2 = wild(q1 / 430., TURN * dx / 430., TURN * dy / 430., t3.b), t1 = wild(q / 61., dx / 61., dy / 61., t2.b), t0 = texture2D(uSoil, q1 / 9.3);
    // On steep rock the tiles are laid from the side, or they would run down it like wax.
    { vec2 hx = vec2(dFdx(vH), dFdy(vH)); if (s > .5) { float k = smoothstep(.5, 1.1, s), e = smoothstep(.35, .65, abs(g.x) / (abs(g.x) + abs(g.y) + 1e-4)); vec2 a = mix(vec2(q.x, vH), vec2(q.y, vH), step(.5, e)), ax = mix(vec2(dx.x, hx.x), vec2(dx.y, hx.x), step(.5, e)), ay = mix(vec2(dy.x, hx.y), vec2(dy.y, hx.y), step(.5, e)); t2 = mix(t2, textureGrad(uSoil, a / 430., ax / 430., ay / 430.), k); t1 = mix(t1, textureGrad(uSoil, a / 61., ax / 61., ay / 61.), k); t0 = mix(t0, textureGrad(uSoil, a / 9.3, ax / 9.3, ay / 9.3), k); } }
    float n1 = t1.b * .6 + t0.b * .4, n2 = t2.b, n3 = t3.b; vec2 b = (t2.rg - .5) * TURN * smoothstep(.35, 1., T0 * 9. / 430.) + (t1.rg - .5) * smoothstep(.35, 1., T0 * 9. / 61.) + (t0.rg - .5) * TURN * .8 + (t3.rg - .5) * smoothstep(.35, 1., T0 * 9. / 3100.);
    vec3 grit = vec3(.5); float stone = 0.; if (far < 140.) { vec4 f = textureGrad(uSoil, q / 1.7, dx / 1.7, dy / 1.7); float k = smoothstep(140., 50., far); b += (f.rg - .5) * .8 * k; n1 = mix(n1, f.b, .35 * k); vec4 e = textureGrad(uStones, q1 / 1.9, TURN * dx / 1.9, TURN * dy / 1.9); float few = smoothstep(.66 - .3 * uStony, .82, n2 * .4 + n1 * .6) * uStony * smoothstep(60., 14., far); stone = smoothstep(.42, .5, e.b) * few; b += (e.rg - .5) * TURN * 4.5 * smoothstep(.36, .42, e.b) * few; }
    if (uRipple > 0.) { float a = q.x * .42 + q.y * .9 + (t2.b - .5) * 34. + (t1.b - .5) * 2.6, k = uRipple * smoothstep(.5, .2, s); b *= 1. - .4 * k; b += vec2(.42, .9) * k * (cos(a * 21.) * .3 * smoothstep(45., 8., far) + cos(a * 3.1) * .16 * smoothstep(500., 120., far)); }
    vec3 c = uA; ${LOOKS[w.id] ?? ''} c = mix(c, uRock * (.7 + .6 * n1), stone); if (far > 20000.) c *= mix(1., .55 + .9 * texture2D(uSoil, q / 4.3e5 + .4).b, smoothstep(20000., 90000., far));
    // Where the engines blew the dust away.
    if (uBlast.w > 0.) { float r = length(q - uBlast.xy), k = smoothstep(uBlast.z, uBlast.z * .25, r + (n1 - .5) * uBlast.z * .5) * uBlast.w; c *= 1. - .34 * k; b *= 1. - .5 * k; }
    vec3 N = normalize(vec3(-g.x - b.x * .75 * rough, 1., -g.y - b.y * .75 * rough)); vec3 up = normalize(vec3(vP.x, vP.y + uR + uAlt, vP.z)); N = normalize(N + up - vec3(0.,1.,0.)); float nv = max(dot(N, V), .02); if (dot(N, V) < 0.) N = normalize(N + V * .1);
    float nl = dot(N, uSun), ms = dot(up, uSun), shade = li.x * (far < 160. ? shadeOf(vP) : 1.); if (uCover > 0.) shade *= 1. - .82 * uCover * smoothstep(.45, .62, texture2D(uSoil, (q + uSun.xz / max(uSun.y, .08) * 2500.) / 9000. + uTime * .0002).b + texture2D(uSoil, q / 2100.).b * .18 - .06);
    vec3 sun = uSunCol * vSun * shade; vec3 hv = normalize(uSun + V); vec3 col;
    ${w.skin.moon ? `// Bare dust throws light straight back: no darkening towards the edge, and a bright patch round your own shadow.
    float l = max(nl, 0.), back = pow(max(dot(V, uSun), 0.), 24.); col = c * sun * (1.55 * l / (l + nv + .12)) * (1. + .7 * back);` : `float l = max(nl, 0.); l = mix(l, l * (1. - .3 * rough) + .3 * rough * l * (1. - nv), .8); col = c * sun * l;`}
    if (deep > 0.) { float wrapd = max((nl + .55) / 1.55, 0.); col = mix(col, c * sun * (wrapd * wrapd * .85 + l * .35) * mix(vec3(1.), vec3(.72,.9,1.08), .8 - .6 * l), deep * .7); }
    vec3 day = uFill * smoothstep(-.2, .06, ms); col += c * (day * (.55 + .45 * N.y) * (.25 + .75 * open) + sun * .05 * max(uSun.y, .0) * (.4 + .6 * open)) * (stone > .1 ? 1. : 1.);
    if (gloss > 0.) { float r = mix(.6, .16, gloss), nh = max(dot(N, hv), 0.), a2 = r * r * r * r, D = a2 / (PI * pow(nh * nh * (a2 - 1.) + 1., 2.)), f = .04 + .96 * pow(1. - max(dot(V, hv), 0.), 5.); col += sun * max(nl, 0.) * min(D, 40.) * f * gloss * .9 / max(4. * nv * max(nl, .1), .15) * .5; col += day * pow(1. - nv, 4.) * gloss * .5;
      // Single crystals that catch the Sun.
      if (deep > .3 && far < 60.) { vec2 cell = floor(q * 34.); float z = hash(cell); vec3 m = normalize(vec3(hash(cell + 3.) - .5, .7, hash(cell + 7.) - .5)); col += sun * step(.86, z) * pow(max(dot(m, hv), 0.), 220.) * 26. * smoothstep(60., 6., far) * gloss; } }
    if (uLampOn > 0.) { vec3 L = uLamp.xyz - vP; float d2 = dot(L, L); col += c * vec3(1.,.93,.82) * uLampOn * max(dot(N, normalize(L)), 0.) * uLamp.w / (d2 + 6.); }
    ${w.skin.glow ? `{ float near = h - uSea; vec3 glow = uGlow * (hot * hot * 1.6 * smoothstep(.5, .3, t0.b) + .5 * exp(-max(near, 0.) / 9.) * max(.35 - N.y * .2 + .25 * s, 0.) * (far < 6000. ? 1. : .5)); col += glow; if (h < uSea) col = lava(q) * mix(1., .35, smoothstep(-.2, 0., near)); }` : ''}
    ${w.skin.sea && w.skin.sea.kind !== 'lava' ? `float under = uSea - h; if (under > -.02) { vec2 r = vec2(0.);
      ${w.skin.sea.kind === 'mirror' ? 'r = ((texture2D(uSoil, q / 5.3 + uTime * .006).rg - .5) + (texture2D(uSoil, q1 / 1.3 - uTime * .011).rg - .5)) * .012 * smoothstep(300., 10., far);' : `float still = ${w.skin.sea.kind === 'methane' ? '.12' : '1.'}; r = ((wild(q / 23. + uTime * vec2(.012, .004), dx / 23., dy / 23., t2.b).rg - .5) * .5 + (texture2D(uSoil, q1 / 7.1 - uTime * vec2(.02, -.013)).rg - .5) * .45 * smoothstep(900., 150., far) + (texture2D(uSoil, q / 1.9 + uTime * vec2(.05, .03)).rg - .5) * .3 * smoothstep(160., 20., far) + (wild(q1 / 310. + uTime * .002, TURN * dx / 310., TURN * dy / 310., t3.b).rg - .5) * .3) * still;`}
      vec3 W = normalize(vec3(-r.x, 1., -r.y) + up - vec3(0.,1.,0.)), R = reflect(-V, W); R.y = abs(R.y) + .004; R = normalize(R); float wv = max(dot(W, V), .0), fr = .02 + .98 * pow(1. - wv, 5.); vec3 sky;
      ${w.skin.sea.kind === 'mirror' ? 'vec2 uv = gl_FragCoord.xy / uScreen + vec2(r.x, r.y) * 2.; sky = texture2D(uMirror, vec2(uv.x, 1. - uv.y)).rgb / uExpo; /* Water shows the world upside down. */ fr = max(fr, .35 + .65 * pow(1. - wv, 1.5));' : 'sky = skyAt(R);'}
      float nh = max(dot(W, normalize(uSun + V)), 0.); // Far off, thousands of waves share one dot: the glitter becomes a wide shine.
      float wide = smoothstep(1500., 40000., far), sharpness = mix(420., 46., wide); vec3 glint = uSunCol * vSun * li.x * pow(nh, sharpness) * mix(34., 3.2, wide) * (far > 900. ? .55 : 1.); vec3 body = ${w.skin.sea.kind === 'water' ? 'mix(uSeaCol, vec3(.004,.02,.058), smoothstep(4000., 50000., far))' : 'uSeaCol'} * (sun * .3 + day * 2.) + c * .25 * (sun * max(uSun.y, .1) + day) * exp(-under * 1.4); vec3 water = mix(body, sky, fr) + glint * fr * 6.;
      ${w.skin.sea.kind === 'water' ? 'float wave = sin(under * 2.1 - uTime * .55 + (t1.b - .5) * 5.) * .5 + .5, foam = smoothstep(.55, .95, wave) * smoothstep(2.6, .1, under) * smoothstep(.38, .62, texture2D(uSoil, q / 3.3 + r * .4 + uTime * .01).b) + smoothstep(.09, .0, under) * .6; water = mix(water, (sun * max(uSun.y, .12) * 1.5 + day * 1.4) * .75, clamp(foam, 0., 1.) * .85);' : ''}
      col = mix(col, water, smoothstep(-.02, ${w.skin.sea.kind === 'mirror' ? '.03' : '.12'}, under)); }` : ''}
    // Beyond the clouds that have depth, the rest of them lie flat on the picture, with their light and dark sides and their shadows.
    if (uVeil.x > 0. && uAlt > uVeil.z * .5) { float k = smoothstep(uVeil.y * .7, uVeil.y * 1.5, far); if (k > 0.) { vec2 way = normalize(uSun.xz + 1e-6); float d = deck(q), d2 = deck(q + way * 9000.), l = max(ms, 0.); vec3 sunny = uSunCol * sunAt(uVeil.z + 3000., ms); col *= 1. - .5 * k * d2 * smoothstep(0., .1, ms); vec3 top = uVeilCol * (sunny * l * clamp(.72 + (d - d2) * 1.5, .3, 1.5) + sunny * .035 + day * (.8 + .35 * d)); float a = 1. - exp(-d * (1.1 + 2.6 * d)); col = mix(col, top, a * k * .96); } }
    gl_FragColor = vec4(clamp((col * clamp(vT, 0., 1.) + max(vAdd, 0.)) * uExpo, 0., 24.), 1.); }`;

/** The ground of one world, from the edge of space down to the pebbles. The eye stands still at the middle of everything: the world moves. */
export function createGround(w: World, air: AirUniforms, small: boolean) {
  const n = small ? 64 : 128, ask = small ? 512 : 1024, { soil: s, stones: st } = groundTiles(), blank = new THREE.DataTexture(new Uint8Array([255, 200, 0, 0]), 1, 1); blank.needsUpdate = true; const k = w.skin, sea = k.sea, /** Where a sea has its own shore far away, that is tuned by hand. */ level = !sea || w.id === 'titan';
  const at = () => ({ value: new THREE.Vector3(0.5, 0.5, 1e-9) }), v = (c: [number, number, number]) => ({ value: rgb(c) });
  const u = { ...air, uMapA: { value: blank as THREE.Texture }, uMapB: { value: blank as THREE.Texture }, uMapC: { value: blank as THREE.Texture }, uLitA: { value: blank as THREE.Texture }, uLitB: { value: blank as THREE.Texture }, uLitC: { value: blank as THREE.Texture }, uAtA: at(), uAtB: { value: new THREE.Vector3(9, 9, 0) }, uAtC: { value: new THREE.Vector3(9, 9, 0) }, uTexel: { value: new THREE.Vector3(156, 16, 2) }, uSoil: { value: s }, uStones: { value: st }, uShade: { value: null as THREE.Texture | null }, uShadeAt: { value: new THREE.Matrix4() }, uShadeOn: { value: 0 }, uMirror: { value: null as THREE.Texture | null }, uScreen: { value: new THREE.Vector2(1, 1) },
    uA: v(k.a), uB: v(k.b), uSteep: v(k.steep), uLow: v(k.low), uRock: v(k.rock), uFill: v(w.light.fill), uGrass: v(k.grass ?? [0, 0, 0]), uGlow: v(k.glow ?? [0, 0, 0]), uSeaCol: v(sea?.color ?? [0, 0, 0]), uSea: { value: sea?.level ?? -1e6 }, uTime: { value: 0 }, uRough: { value: k.rough }, uGloss: { value: k.gloss }, uRipple: { value: k.ripple }, uDeep: { value: k.deep }, uStony: { value: k.stones }, uCover: { value: w.cloud && w.id !== 'venus' && w.id !== 'titan' ? w.cloud.cover : 0 },
    uWide: { value: FAR[w.id]?.[0] ?? 2600 }, uOwn: { value: FAR[w.id]?.[1] ?? 0.75 }, /** 1: the near mountains are one of a kind, so they are not repeated far away. Craters may be. */ uLone: { value: k.moon ? 0 : 1 }, uMid: { value: sea?.kind === 'water' ? 0.79 : level ? 0.683 : 0.5 }, uMean: { value: 0 }, uLift: { value: 0 }, uVeil: { value: w.cloud ? new THREE.Vector4(w.cloud.cover, w.cloud.scale * 15, w.cloud.hi, 0) : new THREE.Vector4() }, uVeilCol: { value: rgb(w.cloud?.lit ?? [1, 1, 1]).multiplyScalar(0.86 / Math.max(...(w.cloud?.lit ?? [1]))) }, uCamAt: { value: new THREE.Vector2() }, uFar: { value: SPLIT }, uMost: { value: FARTHEST }, uBlast: { value: new THREE.Vector4() }, uLamp: { value: new THREE.Vector4() }, uLampOn: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, defines: { HALF: (n / 2).toFixed(1), ...(sea?.kind === 'water' ? { WAVES: 1 } : {}) }, vertexShader: VERT, fragmentShader: FRAG(w) });
  const inner = ring(n, false) as THREE.InstancedBufferGeometry, outer = ring(n, true) as THREE.InstancedBufferGeometry, a0 = new THREE.InstancedBufferAttribute(new Float32Array(3), 3), a1 = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3); inner.setAttribute('aRing', a0); outer.setAttribute('aRing', a1); inner.instanceCount = 1;
  const group = new THREE.Group(); for (const g of [inner, outer]) { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = -2; group.add(x); }
  const size = [160000 / ask, 16000 / ask, (small ? 1024 : 2048) / ask], maps: (GroundMap | null)[] = [null, null, null], want: (MapAsk | null)[] = [null, null, null], keys = ['A', 'B', 'C'] as const; u.uTexel.value.fromArray(size);
  const sun: [number, number, number] = (() => { const d = air.uSun.value, l = Math.hypot(d.x, d.z) || 1; return [d.x / l, d.z / l, d.y / l]; })();
  let worker: Worker | null = null, gone = false, stamp = 0, done: () => void = () => {}; const ready = new Promise<void>(r => { done = r; });
  const put = (key: number, map: GroundMap) => {
    if (gone) return; const K = keys[key], tex = (d: Uint16Array<ArrayBuffer> | Uint8Array<ArrayBuffer>, f: THREE.PixelFormat, t: THREE.TextureDataType) => { const x = new THREE.DataTexture(d, map.n, map.n, f, t); x.magFilter = THREE.LinearFilter; x.minFilter = key ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; x.generateMipmaps = !key; if (!key) x.anisotropy = 4; x.wrapS = x.wrapT = key ? THREE.ClampToEdgeWrapping : THREE.MirroredRepeatWrapping; x.needsUpdate = true; return x; };
    for (const [name, x] of [[`uMap${K}`, tex(map.shape, THREE.RGBAFormat, THREE.HalfFloatType)], [`uLit${K}`, tex(map.light, THREE.RGFormat, THREE.UnsignedByteType)]] as ['uMapA', THREE.Texture][]) { const old = u[name].value; u[name].value = x; if (old !== blank) old.dispose(); }
    maps[key] = map; stamp++; if (!key && level) u.uMean.value = mean(map.h); if (key === 2) done();
  };
  const order = (key: number, x: number, z: number) => { const o: MapAsk = { id: w.id, x: snap(x, size[key]), z: snap(z, size[key]), t: size[key], n: ask, sun }; want[key] = o; worker?.postMessage({ key, ask: o }); };
  if (typeof Worker !== 'undefined') { worker = new Worker(new URL('./maps.worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e: MessageEvent<{ key: number; map: GroundMap }>) => put(e.data.key, e.data.map); for (const i of [0, 1, 2]) order(i, 0, 0); }
  return {
    group, u, ready, get whole() { return !!maps[2]; }, /** Goes up with every new map. */ get stamp() { return stamp; },
    /** Height of the ground as it is drawn. */
    at(x: number, z: number): number { return drawn(maps, x, z, () => height(w.id, x, z, size[2])); },
    /** How much of the Sun reaches a place past the mountains, 0 to 1. */
    sunny(x: number, z: number): number { for (const i of [2, 1, 0]) { const g = maps[i]; if (g && inside(g, x, z, 0.9)) { const a = (x - g.x) / g.t + g.n / 2, b = (z - g.z) / g.t + g.n / 2, i0 = Math.floor(a), j0 = Math.floor(b), fa = a - i0, fb = b - j0, l = (i: number, j: number) => g.light[((j0 + j) * g.n + i0 + i) * 2]; return ((l(0, 0) * (1 - fa) + l(1, 0) * fa) * (1 - fb) + (l(0, 1) * (1 - fa) + l(1, 1) * fa) * fb) / 255; } } return 1; },
    /** Where the eye is: x and z over the ground, alt over the zero level, up over the ground below. focus: the place that must be sharp. still: the finest map stays where it is. From high up nothing new is asked for: it could not be seen. */
    update(eye: { x: number; y: number; z: number }, time: number, focus: { x: number; z: number; still?: boolean } = eye) {
      const low = Math.max(0.6, eye.y - Math.max(this.at(eye.x, eye.z), u.uSea.value)), start = Math.max(0.25, 2 ** Math.ceil(Math.log2(low / n * 1.1))), reach = Math.min(w.radius * 1400, Math.sqrt(2 * w.radius * 1000 * Math.max(eye.y, 2)) * 1.25 + 420000); u.uCamAt.value.set(eye.x, eye.z); u.uAlt.value = eye.y; u.uTime.value = time;
      const lay = (a: THREE.InstancedBufferAttribute, i: number, c: number) => a.setXYZ(i, c, snap(eye.x, 2 * c) - eye.x, snap(eye.z, 2 * c) - eye.z); lay(a0, 0, start); a0.needsUpdate = true; let i = 0; for (let c = start * 2; i < MOST && c * n / 4 < reach; c *= 2) lay(a1, i++, c); outer.instanceCount = i; a1.needsUpdate = true;
      for (const j of [0, 1, 2]) { const g = maps[j]; if (g) { const l = g.n * g.t; (u[`uAt${keys[j]}`].value as THREE.Vector3).set((eye.x - g.x) / l + 0.5 + 0.5 / g.n, (eye.z - g.z) / l + 0.5 + 0.5 / g.n, 1 / l); } const o = want[j]; if (j && low < (j > 1 ? 3000 : 30000) && !(j > 1 && focus.still) && o && g && g.x === o.x && g.z === o.z && !inside(o, focus.x, focus.z, 0.42)) order(j, focus.x, focus.z); }
    },
    dispose() { gone = true; worker?.terminate(); for (const K of keys) for (const x of [u[`uMap${K}`].value, u[`uLit${K}`].value]) x.dispose(); inner.dispose(); outer.dispose(); m.dispose(); },
  };
}
export type Ground = ReturnType<typeof createGround>;
