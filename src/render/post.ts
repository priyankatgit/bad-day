import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export interface Post {
  /** shift: colour fringing, blur: rush toward the centre, hurt: red edge, bars: cinema bars. All 0 to 1. */
  fx: { shift: number; blur: number; hurt: number; bars: number; flash: number; drain: number; fade: number };
  /** Places that bend the picture. x, y on screen, z size, all in parts of the picture's height. lens: black holes. shock: a blast wave, w its strength. */
  lens: [THREE.Vector4, THREE.Vector4]; shock: THREE.Vector4;
  /** Chooses what is drawn. The film uses its own scenes. */
  view(scene: THREE.Scene, camera: THREE.Camera): void;
  /** Keeps the picture on screen now, so the next place can grow out of it. melt 1 shows only the kept picture. */
  keep(): void; melt: number; /** How far the kept picture comes towards you while it melts: 1 on the way to another place, 0 when both show the same thing. */ zoom: number; /** A slower melt, in seconds. 0: as usual. */ slow: number;
  render(dt: number): void; /** scale: points drawn for each unit of the page. fine: points of the finished picture. */ resize(w: number, h: number, scale: number, fine?: number): void;
  /** Rows of pixels the world is really drawn with. The last step always fills the whole screen, sharp. */
  readonly height: number;
}

/** How strongly bright things glow. */
export const GLOW = () => new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.34, 1.1);
/** The last step, as a film would do it: lens, light, colour and grain. steady: the picture was gathered over time, and the glow comes by itself. */
export function FILM(steady: boolean) {
  const fx = { shift: 0, blur: 0, hurt: 0, bars: 0, flash: 0, drain: 0, fade: 0 }, lens: [THREE.Vector4, THREE.Vector4] = [new THREE.Vector4(), new THREE.Vector4()], shock = new THREE.Vector4();
  const uniforms: Record<string, THREE.IUniform> = { tDiffuse: { value: null }, tGlow: { value: null }, uTime: { value: 0 }, uShift: { value: 0 }, uBlur: { value: 0 }, uHurt: { value: 0 }, uBars: { value: 0 }, uFlash: { value: 0 }, uDrain: { value: 0 }, uFade: { value: 0 }, tKeep: { value: null }, uPx: { value: new THREE.Vector2() }, uMelt: { value: 0 }, uZoom: { value: 1 }, uLens: { value: lens }, uShock: { value: shock }, uAspect: { value: 1 } };
  const material = new THREE.ShaderMaterial({ name: 'Film', uniforms, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform sampler2D tDiffuse, tGlow; uniform float uTime, uShift, uBlur, uHurt, uBars, uFlash, uDrain, uFade, uMelt, uZoom; uniform sampler2D tKeep; uniform vec2 uPx; uniform vec4 uLens[2], uShock; uniform float uAspect; varying vec2 vUv;
    // Light passes a black hole on a curve, so what stands behind it is seen wrapped around it.
    float hollow = 0.;
    vec2 bend(vec2 u){ vec2 a = vec2(uAspect, 1.);
      for (int i = 0; i < 2; i++) { float R = uLens[i].z; if (R <= .0005) continue; vec2 d = (u - uLens[i].xy) * a; float l = max(length(d), 1e-4), s = l > 1.3 * R ? l - R * R / l * smoothstep(7. * R, 1.4 * R, l) : l * .408; hollow = max(hollow, smoothstep(1.31 * R, 1.24 * R, l)); u = uLens[i].xy + d * (s / l) / a; }
      if (uShock.w > .001) { vec2 d = (u - uShock.xy) * a; float l = max(length(d), 1e-4), k = (l - uShock.z) / (.03 + uShock.z * .22); u -= d / l * exp(-k * k) * uShock.w * .035 / a; }
      return u; }
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.98,78.23))) * 43758.5); }
    vec3 T(vec2 u){ return texture2D(tDiffuse, u).rgb${steady ? ' + texture2D(tGlow, u).rgb' : ''}; }
    float L(vec3 c){ float l = dot(c, vec3(.3,.59,.11)); return l / (1. + l); }
${steady ? `    // The gathered picture has no stair-steps left. It only needs back the last bit of its bite.
    vec3 G(vec2 u){ vec3 c = texture2D(tDiffuse, u).rgb; return c / (1. + max(c.r, max(c.g, c.b))); }
    vec3 clean(vec2 u){ vec3 m = G(u), a = G(u + uPx * vec2(1., 0.)), b = G(u - uPx * vec2(1., 0.)), c = G(u + uPx * vec2(0., 1.)), d = G(u - uPx * vec2(0., 1.)), lo = min(m, min(min(a, b), min(c, d))), hi = max(m, max(max(a, b), max(c, d))), w = sqrt(clamp(min(lo, 1. - hi) / max(hi, 1e-4), 0., 1.)) * -.17; m = clamp((m + (a + b + c + d) * w) / (1. + 4. * w), 0., .998); return m / (1. - max(m.r, max(m.g, m.b))) + texture2D(tGlow, u).rgb; }` : `    // Smooths stair-steps along edges and sharpens everything else.
    vec3 clean(vec2 u){ vec3 m = T(u), p1 = T(u + uPx * vec2(-.7,-.7)), p2 = T(u + uPx * vec2(.7,-.7)), p3 = T(u + uPx * vec2(-.7,.7)), p4 = T(u + uPx * .7); float lM = L(m), a = L(p1), b = L(p2), c = L(p3), d = L(p4), lo = min(lM, min(min(a, b), min(c, d))), hi = max(lM, max(max(a, b), max(c, d)));
      if (hi - lo < max(.05, hi * .16)) return max(m + (m - (p1 + p2 + p3 + p4) * .25) * .55, 0.);
      vec2 dir = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + max((a + b + c + d) * .03125, .0078)), -6., 6.) * uPx; vec3 A = .5 * (T(u - dir / 6.) + T(u + dir / 6.)), B = A * .5 + .25 * (T(u - dir * .5) + T(u + dir * .5)); float lB = L(B); return lB < lo || lB > hi ? A : B; }`}
    void main(){
      vec2 u = bend(vUv), c = vUv - .5; float r2 = dot(c, c); vec3 col = vec3(0.);
      float s = max(0., uShift - .04) * .011;
${steady ? `/* The rush towards the edges, only where it is wider than a point: elsewhere the picture stays sharp. */ vec2 run = c * uBlur * .16; float far = length(run / uPx), n = clamp(ceil(far * .5), 3., 8.);
      if (far > 1.2) { float at = h(vUv + uTime); for (float i = 0.; i < 8.; i++) { if (i >= n) break; col += texture2D(tDiffuse, u - run * (i + at) / n).rgb; } col = col / n + texture2D(tGlow, u).rgb; if (s > .0004) { col.r = mix(col.r, T(u - run * .5 + c * s * 2.).r, .6); col.b = mix(col.b, T(u - run * .5 - c * s * 2.).b, .6); } }
      else { col = clean(u); if (length(c * s * 2. / uPx) > .35) { col.r = T(u + c * s * 2.).r; col.b = T(u - c * s * 2.).b; } }` : `if (uBlur > .01 && s < .0004) { for (int i = 0; i < 8; i++) col += T(u - c * (float(i) + h(vUv + uTime)) / 8. * uBlur * .16); col = max(col / 8., 0.); }
      else if (uBlur > .01) { for (int i = 0; i < 8; i++) { float k = (float(i) + h(vUv + uTime)) / 8. * uBlur * .16; vec2 q = u - c * k; col += vec3(T(q + c * s * 2.).r, T(q).g, T(q - c * s * 2.).b); } col /= 8.; }
      else { col = clean(u); if (s > .0002) { col.r = T(u + c * s * 2.).r; col.b = T(u - c * s * 2.).b; } }`}
      // No haze inside a black hole: only what really stands in front of it.
      col = mix(col, col * smoothstep(.3, .85, dot(col, vec3(.3,.59,.11))), hollow);
      col = max(col, 0.) * 1.15; float l = dot(col, vec3(.3,.59,.11)); col = mix(col, vec3(l) * vec3(.9,.95,1.1), uDrain);
      col *= 1. - r2 * 1.05; col += vec3(.55,.0,.02) * uHurt * smoothstep(.1, .55, r2 + .1 * uHurt); col += uFlash * vec3(1.,.85,.7);
      col = aces(col); col = pow(col, vec3(1. / 2.2)); col = mix(col, smoothstep(0., 1., col), .35);
      col *= 1. - uFade; col += (h(vUv * 911. + fract(uTime)) - .5) * .035;
      if (uMelt > .001) { float gone = 1. - uMelt; vec3 old = vec3(0.); for (int i = 0; i < 6; i++) old += texture2D(tKeep, .5 + c * (1. - gone * .45 * uZoom - gone * .16 * uZoom * (float(i) + h(vUv + uTime)) / 6.)).rgb; old /= 6.; float l = dot(old, vec3(.3,.59,.11)); col = mix(col, old, smoothstep(0., 1., clamp(uMelt * 1.7 - .35 + (l - .3) * .5, 0., 1.))); }
      col *= step(uBars * .115, vUv.y) * step(vUv.y, 1. - uBars * .115);
      gl_FragColor = vec4(col, 1.);
    }`,
  });
  return { fx, lens, shock, uniforms, material, set(dt: number, melt: number, zoom: number) { const u = uniforms; u.uTime.value = (u.uTime.value + dt) % 100; u.uShift.value = fx.shift; u.uBlur.value = fx.blur; u.uHurt.value = fx.hurt; u.uBars.value = fx.bars; u.uFlash.value = fx.flash; u.uDrain.value = fx.drain; u.uFade.value = fx.fade; u.uMelt.value = melt; u.uZoom.value = zoom; } };
}
export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, samples: number): Post {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples });
  const composer = new EffectComposer(renderer, target);
  const main = new RenderPass(scene, camera); composer.addPass(main);
  const bloom = GLOW(); composer.addPass(bloom);
  const f = FILM(false), film = new ShaderPass(f.material), { fx, lens, shock } = f; composer.addPass(film);
  const kept = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }), copy = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 v; void main(){ gl_FragColor = texture2D(t, v); }', depthTest: false }));
  return {
    fx, lens, shock, melt: 0, zoom: 1, slow: 0, get height() { return kept.height; },
    keep() { composer.renderToScreen = false; this.render(0); composer.renderToScreen = true; (copy.material as THREE.ShaderMaterial).uniforms.t.value = composer.readBuffer.texture; const old = renderer.getRenderTarget(); renderer.setRenderTarget(kept); copy.render(renderer); renderer.setRenderTarget(old); film.uniforms.tKeep.value = kept.texture; },
    view(s, c) { main.scene = s; main.camera = c; },
    render(dt) {
      f.set(dt, this.melt, this.zoom);
      composer.render(dt);
    },
    resize(w, h, scale, fine = Math.max(1, scale)) { film.uniforms.uAspect.value = w / h; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * fine), Math.round(h * fine), false); composer.setPixelRatio(scale); composer.setSize(w, h); kept.setSize(Math.round(w * scale), Math.round(h * scale)); (film.uniforms.uPx.value as THREE.Vector2).set(1 / (w * scale), 1 / (h * scale)); bloom.setSize(w * scale * 0.5, h * scale * 0.5); },
  };
}
