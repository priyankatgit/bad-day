import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { NOISE } from '../render/glsl';

/** Metres that one sheet covers: heat tiles, stitched cloth, metal plates. */
export const COVERS = { tiles: 2.4, cloth: 1.2, plates: 2.0 } as const;
type Kind = keyof typeof COVERS;
const SHAPES = `float pn(vec2 p, float n){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(mod(i, n)), hash2(mod(i + vec2(1.,0.), n)), f.x), mix(hash2(mod(i + vec2(0.,1.), n)), hash2(mod(i + 1., n)), f.x), f.y); }
  float pf(vec2 p, float n){ return .5 * pn(p, n) + .25 * pn(p * 2., n * 2.) + .13 * pn(p * 4., n * 4.) + .07 * pn(p * 8., n * 8.); }
  float box(vec2 q, vec2 h){ vec2 d = abs(q) - h; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }`;
/** What a point of the sheet is: x its height in millimetres, y how bright, z how rough. */
const BODY: Record<Kind, string> = {
  // Sixteen by sixteen tiles, each as large as a hand, each baked, chipped and aged in its own way.
  tiles: `vec3 at(vec2 u){ vec2 p = u * 16.; float row = floor(p.y); p.x += mod(row, 2.) * .5; vec2 id = vec2(mod(floor(p.x), 16.), row), f = fract(p) - .5; float a = hash2(id + 3.1), b = hash2(id + 17.7), c = hash2(id + 41.3); float wob = (pn(u * 128., 128.) - .5) * .014, d = -box(f, vec2(.486) - .02) + .02 + wob * .6; float edge = smoothstep(.0, .028, d), chip = smoothstep(.64, .8, pn(u * 96. + 7., 96.)) * smoothstep(.16, .0, d) * step(.55, b);
    float h = edge * (1.5 + .9 * a + dot(f, vec2(b - .5, c - .5)) * 1.5) - chip * 2.2 + pn(u * 256., 256.) * .16; float tone = .84 + .3 * a * a + .1 * (pf(u * 64., 64.) - .5); if (c > .94) tone *= .5; else if (c < .045) tone *= 1.75; tone = mix(tone, .62, 1. - edge); tone += chip * 1.6; tone *= .86 + .3 * pf(vec2(u.x * 8., u.y * 64.), 8.); return vec3(h, tone * .5, .62 + .3 * a - .1 * edge); }`,
  // Cloth over cotton wool, sewn down in small squares, in mats with a hem.
  cloth: `vec3 at(vec2 u){ vec2 m = fract(u * 2.) - .5; float hem = smoothstep(.5, .478, max(abs(m.x), abs(m.y))); vec2 p = u * 44., f = fract(p) - .5; float puff = pow(max((1. - 4. * f.x * f.x) * (1. - 4. * f.y * f.y), 0.), .42), id = hash2(floor(u * 2.) + 5.); float thread = smoothstep(.09, .02, min(abs(abs(f.x) - .5), abs(abs(f.y) - .5))) * step(.5, fract((p.x + p.y) * 3.));
    float h = hem * (2.2 * puff + pf(u * 24., 24.) * 2.6) + thread * .5; float tone = .93 + .1 * id + .07 * (pf(u * 12. + 3., 12.) - .5) - .16 * (1. - smoothstep(.0, .5, puff)) - .3 * (1. - hem); return vec3(h, tone * .5, .86); }`,
  // Plates of several sizes, held by rows of flush rivets, with a lid here and there.
  plates: `vec3 at(vec2 u){ vec2 g = u * 4., i = floor(g), f = fract(g); float k = hash2(i + 9.2); vec2 s = vec2(1.), o = vec2(0.); if (k < .4) { s.x = 2.; o.x = floor(f.x * 2.); } else if (k < .62) { s.y = 2.; o.y = floor(f.y * 2.); } vec2 q = fract(f * s) - .5; vec2 size = .5 / s, w = q / s; float d = -box(w, size - .012) + .012 - .012; float gapp = smoothstep(.0, .006, d);
    vec2 e = size - abs(w); float along = e.x < e.y ? w.y : w.x, from = min(e.x, e.y); vec2 r = vec2(from - .032, (fract(along * 22.) - .5) / 22.); float rivet = smoothstep(.0085, .005, length(r)); float id = hash2(i * 2. + o + 1.); vec2 l = w - vec2(id - .5, hash2(i + o + 7.) - .5) * .08; float lid = id > .66 ? smoothstep(.006, .0, abs(box(l, size * .34) - .008)) : 0.; float scratch = smoothstep(.72, .78, pn(vec2(u.x * 210., u.y * 9.), 210.)) * .3;
    float h = gapp * 1.6 + rivet * .55 - lid * 1.1 + pf(u * 16., 16.) * .7; float tone = .88 + .2 * id - .42 * (1. - gapp) - .14 * rivet - .34 * lid + scratch * .3; return vec3(h, tone * .5, .42 + .22 * pf(u * 10., 10.) + .2 * id - scratch * .4); }`,
};
/** Sheets for everything that is too small to build and too close to leave out. Painted once by the graphics chip. In them: how bright, which way it leans, how rough. */
export function createDetail(r: THREE.WebGLRenderer, small: boolean) {
  const n = small ? 512 : 1024, old = r.getRenderTarget(), out = {} as Record<Kind, THREE.Texture>, all: THREE.WebGLRenderTarget[] = [];
  for (const kind of Object.keys(BODY) as Kind[]) {
    const rt = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: small ? 4 : 8 }), m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `${NOISE}${SHAPES} varying vec2 vUv; ${BODY[kind]} void main(){ float e = 1. / ${n.toFixed(1)}, k = ${(1 / (1000 * COVERS[kind])).toFixed(7)} / e; vec3 c = at(vUv); float x = at(vUv + vec2(e, 0.)).x - at(vUv - vec2(e, 0.)).x, y = at(vUv + vec2(0., e)).x - at(vUv - vec2(0., e)).x; gl_FragColor = vec4(clamp(c.y, 0., 1.), clamp(.5 + .5 * vec2(x, y) * .5 * k, 0., 1.), clamp(c.z, 0., 1.)); }` }), q = new FullScreenQuad(m);
    r.setRenderTarget(rt); q.render(r); q.dispose(); m.dispose(); out[kind] = rt.texture; all.push(rt);
  }
  r.setRenderTarget(old); return { ...out, dispose() { for (const t of all) t.dispose(); } };
}
export type Detail = ReturnType<typeof createDetail>;

/** Metal, glass and paint show the sky above, the ground below and the bright line between them, and the world that shines from the side. Works with the lamps every scene has anyway. */
export const REFLECT = `#include <lights_fragment_maps>
  #if defined( RE_IndirectSpecular ) && NUM_HEMI_LIGHTS > 0
  { vec3 rv = reflect(-geometryViewDir, normal); /* Where the light of the sky comes from is up. */ float high = dot(rv, hemisphereLights[0].direction), ro = material.roughness, so = .035 + .95 * ro; vec3 hi = hemisphereLights[0].skyColor, lo = hemisphereLights[0].groundColor; vec3 env = mix(lo, hi, smoothstep(-so, so, high)) + hi * .8 * exp(-abs(high - .05) * 8.) * (1. - ro);
    #if NUM_DIR_LIGHTS > 1
      env += directionalLights[1].color * 1.6 * smoothstep(.55 - .5 * ro, .8 + .2 * ro, dot(rv, directionalLights[1].direction));
    #endif
    radiance += env * RECIPROCAL_PI; }
  #endif`;
/** The sun on bright metal is held back a little, as film does, or every edge would be a white star. */
export const SOFT = `#include <aomap_fragment>\n  reflectedLight.directSpecular /= 1. + .55 * max(reflectedLight.directSpecular.r, max(reflectedLight.directSpecular.g, reflectedLight.directSpecular.b));`;
/** Gives the light of the sky to a material that is already dressed in its own way. */
export function skylit<T extends THREE.Material>(m: T): T { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', REFLECT).replace('#include <aomap_fragment>', SOFT); }; const key = m.customProgramCacheKey; m.customProgramCacheKey = () => `${key.call(m)}sky`; return m; }

/** What a part is made of. rough and metal as light sees them; kind: 0 smooth, 1 a cooled engine bell, 2 crumpled foil, 3 it shines by itself, 4 riveted plates, 5 stitched cloth, 6 heat tiles, 7 thin foil pulled tight, 8 solar cells, 9 the back of them, which lets some light through, 10 a cooling plate with thin ribs. */
export interface Finish { c: [number, number, number]; rough: number; metal: number; kind?: number }
export const F = {
  steel: { c: [0.5, 0.5, 0.51], rough: 0.34, metal: 0.95 }, chrome: { c: [0.7, 0.71, 0.73], rough: 0.2, metal: 1 }, dull: { c: [0.3, 0.3, 0.31], rough: 0.55, metal: 0.8 }, dark: { c: [0.035, 0.036, 0.04], rough: 0.6, metal: 0.25 }, plates: { c: [0.56, 0.56, 0.57], rough: 0.4, metal: 0.75, kind: 4 }, white: { c: [0.7, 0.69, 0.665], rough: 0.5, metal: 0, kind: 4 }, cloth: { c: [0.68, 0.67, 0.64], rough: 0.88, metal: 0, kind: 5 }, bell: { c: [0.42, 0.4, 0.38], rough: 0.36, metal: 0.95, kind: 1 }, gold: { c: [0.8, 0.5, 0.18], rough: 0.32, metal: 1, kind: 2 }, silver: { c: [0.62, 0.63, 0.66], rough: 0.36, metal: 1, kind: 2 }, copper: { c: [0.72, 0.36, 0.2], rough: 0.3, metal: 1 }, rubber: { c: [0.02, 0.02, 0.021], rough: 0.85, metal: 0 }, tile: { c: [0.05, 0.05, 0.053], rough: 0.75, metal: 0, kind: 6 }, carbon: { c: [0.075, 0.074, 0.075], rough: 0.42, metal: 0.1 }, whiteTile: { c: [0.68, 0.67, 0.645], rough: 0.6, metal: 0, kind: 6 }, yellow: { c: [0.72, 0.42, 0.025], rough: 0.45, metal: 0 }, red: { c: [0.55, 0.045, 0.02], rough: 0.5, metal: 0 }, orange: { c: [0.75, 0.2, 0.03], rough: 0.5, metal: 0 }, glass: { c: [0.012, 0.014, 0.018], rough: 0.05, metal: 0 }, warm: { c: [1, 0.72, 0.42], rough: 1, metal: 0, kind: 3 }, cool: { c: [0.55, 0.85, 1], rough: 1, metal: 0, kind: 3 },
} satisfies Record<string, Finish>;
/** Marks a shape with what it is made of. dim: how much of the sky it sees, 0 to 1. fire: 0 to 1, how close to the flame (or a function of the place). */
export function made(g: THREE.BufferGeometry, f: Finish, dim: number | ((p: THREE.Vector3) => number) = 1, fire: number | ((p: THREE.Vector3) => number) = 0): THREE.BufferGeometry {
  const x = g.index ? g.toNonIndexed() : g, p = x.attributes.position, n = p.count, c = new Float32Array(n * 3), a = new Float32Array(n * 3), b = new Float32Array(n * 2), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); c.set(f.c, i * 3); a.set([f.rough, f.metal, f.kind ?? 0], i * 3); b.set([typeof dim === 'number' ? dim : dim(v), typeof fire === 'number' ? fire : fire(v)], i * 2); }
  for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal') x.deleteAttribute(k); x.setAttribute('color', new THREE.BufferAttribute(c, 3)); x.setAttribute('aM', new THREE.BufferAttribute(a, 3)); x.setAttribute('aD', new THREE.BufferAttribute(b, 2)); x.userData.tiny = !!g.userData.tiny; if (g.userData.size !== undefined) x.userData.size = g.userData.size; return x;
}
/** One material for all machine parts, so that a hundred of them are drawn in one go. uGlow: how hot the engines are. */
export function partsMaterial(d: Detail, u: Record<string, THREE.IUniform>): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }), own = { ...u, uPlates: { value: d.plates }, uCloth: { value: d.cloth }, uTiles: { value: d.tiles } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, own); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aM; attribute vec2 aD; varying vec3 vO, vN0, vM; varying vec2 vD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vN0 = normal; vM = aM; vD = aD;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE} varying vec3 vO, vN0, vM; varying vec2 vD; uniform sampler2D uPlates, uCloth, uTiles; uniform float uGlow, uLit, uDirt; uniform vec3 uDirtCol; uniform mat3 normalMatrix;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 o = vO, on = normalize(vN0), an = abs(on), lean = vec3(0.); float kind = floor(vM.z + .5), rough = vM.x, dirt = fbm(o * 2.3); vec3 ax = an.x > an.y && an.x > an.z ? vec3(0.,1.,0.) : vec3(1.,0.,0.), ay = an.z > an.y && an.z >= an.x ? vec3(0.,1.,0.) : vec3(0.,0.,1.); vec2 q = vec2(dot(o, ax), dot(o, ay)); vec3 selfLight = vec3(0.);
        if (kind == 7.) { /* Long, low folds that run to the corners where it is pulled. */ vec3 p = vec3(atan(o.x, o.z) * 5., length(o.xz) * .22, o.y); float e = .02, c0 = vnoise(p * 2.) + .4 * vnoise(p * 6. + 3.); float da = (vnoise((p + vec3(e,0.,0.)) * 2.) + .4 * vnoise((p + vec3(e,0.,0.)) * 6. + 3.) - c0) / e; lean = normalize(vec3(o.z, 0., -o.x) + 1e-5) * da * .05; rough *= .8 + .5 * c0; diffuseColor.rgb *= .8 + .3 * c0; }
        else if (kind == 8.) { /* Cells as wide as a hand, cut at the corners, with fine silver lines. */ vec2 p = q / .092, id = floor(p), g = abs(fract(p) - .5); float w = max(length(fwidth(p)), 1e-4), see = smoothstep(.8, .2, w), line = smoothstep(.47 - w, .48, max(g.x, g.y)), corner = smoothstep(.0, .02 + w, g.x + g.y - .9), fine = smoothstep(.35, .5, abs(fract(p.y * 7.) - .5)) * smoothstep(.12, .03, w), hue = hash2(id); diffuseColor.rgb *= mix(1.12, .8 + .5 * hue, see); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3,.29,.3), max(line, corner) * see * .8 + (1. - see) * .1); diffuseColor.rgb += vec3(.1) * fine * see; rough += .12 * hue * see; lean = (ax * (hue - .5) + ay * (hash2(id + 7.) - .5)) * .05 * see; }
        else if (kind == 10.) { /* Thin ribs, a hand apart. From afar they melt into one white. */ float u = q.x / .28, w = fwidth(u), side = fract(u) - .5, near = smoothstep(.45, .1, w), rib = smoothstep(.43 - w, .455, abs(side)) * near; lean = ax * sign(side) * rib * smoothstep(.5, .47, abs(side)) * -.7; diffuseColor.rgb *= 1. - .2 * rib - .02 * (1. - near); }
        else if (kind == 9.) { vec2 g = abs(fract(q / .092) - .5); float w = length(fwidth(q / .092)), line = smoothstep(.45 - w, .48, max(g.x, g.y)) * smoothstep(.8, .2, w); diffuseColor.rgb *= 1. - .4 * line;
          #if NUM_DIR_LIGHTS > 0
            selfLight += diffuseColor.rgb * directionalLights[0].color * max(dot(normalize(normalMatrix * on), -directionalLights[0].direction), 0.) * (.1 - .06 * line) * (.75 + .5 * hash2(floor(q / vec2(1.02, 4.4)))); 
          #endif
        }
        else if (kind >= 4.) { vec4 t = kind == 4. ? texture2D(uPlates, q / ${COVERS.plates.toFixed(2)}) : kind == 5. ? texture2D(uCloth, q / ${COVERS.cloth.toFixed(2)}) : texture2D(uTiles, q / ${COVERS.tiles.toFixed(2)}); vec2 l = (t.gb - .5) * 2.; lean = (ax * l.x + ay * l.y) * (kind == 4. ? 2.6 : 1.1); diffuseColor.rgb *= mix(t.r * 2., 1., kind == 6. ? smoothstep(.1, .5, diffuseColor.r) * .72 : 0.); rough *= .7 + .7 * t.a; }
        else if (kind == 1.) { /* Hundreds of thin pipes, one beside the other, carry the cold fuel round the bell. Heat has coloured the metal. */ float w = fwidth(o.x) + fwidth(o.y) + fwidth(o.z), a = atan(o.x, o.y) * 34., see = smoothstep(.022, .004, w); lean = normalize(vec3(o.y, -o.x, 0.) + 1e-5) * sin(a * 6.2832) * .5 * see; float h = vD.y + (dirt - .5) * .3; vec3 heat = mix(vec3(1.), mix(vec3(1.12,.86,.5), mix(vec3(.78,.5,.62), vec3(.42,.55,.86), smoothstep(.5, .75, h)), smoothstep(.25, .5, h)), smoothstep(.1, .35, h)); diffuseColor.rgb *= heat * (.72 + .28 * mix(1., .5 + .5 * cos(a * 6.2832), see)) * (.7 + .5 * dirt); }
        else if (kind == 2.) { vec3 p = o * 9.; float e = .05; float c0 = vnoise(p) + .5 * vnoise(p * 2.3 + 4.); lean = vec3(vnoise(p + vec3(e,0.,0.)) + .5 * vnoise((p + vec3(e,0.,0.)) * 2.3 + 4.) - c0, vnoise(p + vec3(0.,e,0.)) + .5 * vnoise((p + vec3(0.,e,0.)) * 2.3 + 4.) - c0, vnoise(p + vec3(0.,0.,e)) + .5 * vnoise((p + vec3(0.,0.,e)) * 2.3 + 4.) - c0) / e * .34; }
        else if (kind == 3.) { selfLight = diffuseColor.rgb * uLit * 2.4; }
        diffuseColor.rgb *= 1. - .35 * smoothstep(.42, .75, dirt) * step(kind, 2.5) * step(.5, kind + 1.); rough = clamp(rough + (dirt - .47) * .3, .04, 1.); diffuseColor.rgb = mix(diffuseColor.rgb, uDirtCol * .8, uDirt * smoothstep(2.4, .2, o.y + dirt) * .5); selfLight += mix(vec3(1.5,.16,.015), vec3(5.,2.1,.6), vD.y * uGlow) * pow(vD.y * uGlow, 2.) + vec3(2.4,3.1,5.2) * smoothstep(.62, .66, vD.y * uGlow);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normalMatrix * normalize(on - lean)) * faceDirection;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += selfLight;').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vD.x; reflectedLight.indirectSpecular *= vD.x;'); };
  m.customProgramCacheKey = () => 'parts'; return skylit(m);
}

/** Thin things far away, such as ropes and rails, would fall apart into dots. This never lets them get thinner than one dot of the picture. thin: how thick they are, in metres from the middle. */
export function whole(x: THREE.Mesh, m: THREE.Material, thin: number): THREE.Material {
  const own = m.clone(), u = { uTall: { value: 900 } }; own.onBeforeCompile = (s, r) => { m.onBeforeCompile.call(own, s, r); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTall;').replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec4 e = vec4(position, 1.);
#ifdef USE_INSTANCING
  e = instanceMatrix * e;
#endif
  e = modelViewMatrix * e; transformed += normalize(normal) * max(0., -e.z * 1.25 / (projectionMatrix[1][1] * uTall) - ${thin.toFixed(4)}); }`); };
  own.customProgramCacheKey = () => `${m.customProgramCacheKey.call(m)}whole${thin}`; x.material = own; x.onBeforeRender = r => { const t = r.getRenderTarget(); u.uTall.value = t ? t.height : r.domElement.height; }; return own;
}
