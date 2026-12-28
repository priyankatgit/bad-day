import * as THREE from 'three';
import { NOISE, TOOLS } from '../render/glsl';
import { fit } from './fit';

export const QUAD = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const DIR_AT = 'vec3 dirAt(float lon, float lat){ return vec3(cos(lat) * cos(lon), sin(lat), -cos(lat) * sin(lon)); }';
export const DIR = 'float lon = (vUv.x - .5) * 6.28318, lat = (vUv.y - .5) * 3.14159; vec3 d = vec3(cos(lat) * cos(lon), sin(lat), -cos(lat) * sin(lon));';

/** What this device can hold. A phone gets smaller pictures: on its screen the eye cannot tell, and full ones would fill its memory until the page is closed. */
export const paint = { most: Infinity, wind: THREE.FloatType as THREE.TextureDataType };
export const PHONE = 2.1e6;
/** Many phones cannot draw into the finest kind of number, or blend it. The next one is close enough. */
export function fitPaint(r: THREE.WebGLRenderer, phone: boolean): void { const gl = r.getContext(); paint.most = phone ? PHONE : Infinity; paint.wind = gl.getExtension('EXT_color_buffer_float') && gl.getExtension('OES_texture_float_linear') ? THREE.FloatType : THREE.HalfFloatType; }

type Uniforms = Record<string, THREE.IUniform>;
function draw(r: THREE.WebGLRenderer, t: THREE.WebGLRenderTarget, m: THREE.Material): void { const s = new THREE.Scene(), geo = new THREE.PlaneGeometry(2, 2); s.add(new THREE.Mesh(geo, m)); const old = r.getRenderTarget(); r.setRenderTarget(t); r.render(s, new THREE.Camera()); r.setRenderTarget(old); geo.dispose(); }
function blank(w: number, h: number, type: THREE.TextureDataType, far: boolean): THREE.WebGLRenderTarget {
  const t = new THREE.WebGLRenderTarget(...fit(w, h, paint.most), { type, depthBuffer: false, wrapS: THREE.RepeatWrapping, generateMipmaps: far, minFilter: far ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, anisotropy: far ? 4 : 1 });
  // Letting go of the picture alone would keep its memory: the whole target has to go.
  t.texture.addEventListener('dispose', () => t.dispose()); return t;
}
function fill(r: THREE.WebGLRenderer, t: THREE.WebGLRenderTarget, frag: string, uniforms: Uniforms): void { const m = new THREE.ShaderMaterial({ uniforms, vertexShader: QUAD, fragmentShader: `${NOISE}${TOOLS} varying vec2 vUv; ${frag}`, depthTest: false, blending: THREE.NoBlending }); draw(r, t, m); m.dispose(); }
/** Draws a shader once into a texture. far: also makes small copies, so it stays calm when seen from far away. */
export function bake(r: THREE.WebGLRenderer, w: number, h: number, frag: string, uniforms: Uniforms = {}, type: THREE.TextureDataType = THREE.HalfFloatType, far = false): THREE.WebGLRenderTarget { const t = blank(w, h, type, far); fill(r, t, frag, uniforms); return t; }

const jobs: { for: THREE.Texture; run(): void }[] = [];
/** Heavy painting waits its turn, one piece at a time, so the menu keeps moving. `picture` may be used at once: it is only empty until then. */
export const later = (picture: THREE.Texture, run: () => void): void => { jobs.push({ for: picture, run }); };
export const waiting = (): boolean => jobs.length > 0;
/** How many pictures are still to be painted. */
export const left = (): number => jobs.length;
export const paintNext = (): void => jobs.shift()?.run();
/** Pictures nobody will look at any more need not be painted. */
export const forget = (gone: (t: THREE.Texture) => boolean): void => { for (let i = jobs.length - 1; i >= 0; i--) if (gone(jobs[i].for)) jobs.splice(i, 1); };
export function bakeLater(r: THREE.WebGLRenderer, w: number, h: number, frag: string, uniforms: () => Uniforms = () => ({}), type: THREE.TextureDataType = THREE.HalfFloatType, far = false, after?: () => void): THREE.WebGLRenderTarget { const t = blank(w, h, type, far); later(t.texture, () => { fill(r, t, frag, uniforms()); after?.(); }); return t; }

/** Lets wind blow over a map for a while. The result says, for every point, where its gas came from.
 * psi is a height field: wind circles its hills one way and its hollows the other. */
export function windMap(r: THREE.WebGLRenderer, psi: string, jet: string, steps = 56): THREE.WebGLRenderTarget {
  const W = 1024, H = 512, vel = bake(r, W, H, `${DIR_AT} float psi(float lon, float lat){ vec3 d = dirAt(lon, lat); ${psi} } void main(){ ${DIR} float e = .006, c = max(cos(lat), .12); float north = (psi(lon + e, lat) - psi(lon - e, lat)) / (2. * e * c), east = -(psi(lon, lat + e) - psi(lon, lat - e)) / (2. * e) + (${jet}); gl_FragColor = vec4(east / c / 6.28318, north / 3.14159, 0., 1.); }`);
  const make = () => new THREE.WebGLRenderTarget(W, H, { type: paint.wind, depthBuffer: false, wrapS: THREE.RepeatWrapping }); let a = make(), b = make();
  const m = new THREE.ShaderMaterial({ uniforms: { uV: { value: vel.texture }, uD: { value: a.texture }, uK: { value: 0 } }, vertexShader: QUAD, fragmentShader: `varying vec2 vUv; uniform sampler2D uV, uD; uniform float uK; void main(){ vec2 o = texture2D(uV, vUv).xy * ${(1 / steps).toFixed(5)}; gl_FragColor = vec4(uK < .5 ? vec2(0.) : texture2D(uD, vUv - o).xy - o, 0., 1.); }`, depthTest: false, blending: THREE.NoBlending });
  for (let i = 0; i <= steps; i++) { m.uniforms.uD.value = a.texture; m.uniforms.uK.value = i; draw(r, b, m); [a, b] = [b, a]; }
  m.dispose(); vel.dispose(); b.dispose(); return a;
}
