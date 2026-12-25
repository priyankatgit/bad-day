import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export interface Post {
  /** shift: colour fringing, blur: rush toward the centre, hurt: red edge, bars: cinema bars. All 0 to 1. */
  fx: { shift: number; blur: number; hurt: number; bars: number; flash: number; drain: number; fade: number };
  /** Chooses what is drawn. The film uses its own scenes. */
  view(scene: THREE.Scene, camera: THREE.Camera): void;
  /** Keeps the picture on screen now, so the next place can grow out of it. melt 1 shows only the kept picture. */
  keep(): void; melt: number;
  render(dt: number): void; resize(w: number, h: number, scale: number): void;
}

export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, samples: number): Post {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples });
  const composer = new EffectComposer(renderer, target);
  const main = new RenderPass(scene, camera); composer.addPass(main);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.34, 1.1); composer.addPass(bloom);
  const fx = { shift: 0, blur: 0, hurt: 0, bars: 0, flash: 0, drain: 0, fade: 0 };
  const film = new ShaderPass({
    name: 'Film',
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uShift: { value: 0 }, uBlur: { value: 0 }, uHurt: { value: 0 }, uBars: { value: 0 }, uFlash: { value: 0 }, uDrain: { value: 0 }, uFade: { value: 0 }, tKeep: { value: null }, uMelt: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uShift, uBlur, uHurt, uBars, uFlash, uDrain, uFade, uMelt; uniform sampler2D tKeep; varying vec2 vUv;
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.98,78.23))) * 43758.5); }
    void main(){
      vec2 c = vUv - .5; float r2 = dot(c, c); vec3 col = vec3(0.);
      float s = .0012 + uShift * .012;
      if (uBlur > .01) { for (int i = 0; i < 8; i++) { float k = (float(i) + h(vUv + uTime)) / 8. * uBlur * .16; vec2 q = vUv - c * k; col += vec3(texture2D(tDiffuse, q + c * s * 2.).r, texture2D(tDiffuse, q).g, texture2D(tDiffuse, q - c * s * 2.).b); } col /= 8.; }
      else col = vec3(texture2D(tDiffuse, vUv + c * s * 2.).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - c * s * 2.).b);
      col = max(col, 0.) * 1.15; float l = dot(col, vec3(.3,.59,.11)); col = mix(col, vec3(l) * vec3(.9,.95,1.1), uDrain);
      col *= 1. - r2 * 1.05; col += vec3(.55,.0,.02) * uHurt * smoothstep(.1, .55, r2 + .1 * uHurt); col += uFlash * vec3(1.,.85,.7);
      col = aces(col); col = pow(col, vec3(1. / 2.2)); col = mix(col, smoothstep(0., 1., col), .35);
      col *= 1. - uFade; col += (h(vUv * 911. + fract(uTime)) - .5) * .035;
      col *= step(uBars * .115, vUv.y) * step(vUv.y, 1. - uBars * .115);
      if (uMelt > .001) { float gone = 1. - uMelt; vec3 old = vec3(0.); for (int i = 0; i < 6; i++) old += texture2D(tKeep, .5 + c * (1. - gone * .45 - gone * .16 * (float(i) + h(vUv + uTime)) / 6.)).rgb; old /= 6.; float l = dot(old, vec3(.3,.59,.11)); col = mix(col, old, smoothstep(0., 1., clamp(uMelt * 1.7 - .35 + (l - .3) * .5, 0., 1.))); }
      gl_FragColor = vec4(col, 1.);
    }`,
  });
  composer.addPass(film);
  const kept = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }), copy = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 v; void main(){ gl_FragColor = texture2D(t, v); }', depthTest: false }));
  return {
    fx, melt: 0,
    keep() { composer.renderToScreen = false; this.render(0); composer.renderToScreen = true; (copy.material as THREE.ShaderMaterial).uniforms.t.value = composer.readBuffer.texture; const old = renderer.getRenderTarget(); renderer.setRenderTarget(kept); copy.render(renderer); renderer.setRenderTarget(old); film.uniforms.tKeep.value = kept.texture; },
    view(s, c) { main.scene = s; main.camera = c; },
    render(dt) {
      const u = film.uniforms; u.uTime.value = (u.uTime.value + dt) % 100;
      u.uShift.value = fx.shift; u.uBlur.value = fx.blur; u.uHurt.value = fx.hurt; u.uBars.value = fx.bars; u.uFlash.value = fx.flash; u.uDrain.value = fx.drain; u.uFade.value = fx.fade; u.uMelt.value = this.melt;
      composer.render(dt);
    },
    resize(w, h, scale) { renderer.setPixelRatio(scale); renderer.setSize(w, h, false); composer.setPixelRatio(scale); composer.setSize(w, h); kept.setSize(Math.round(w * scale), Math.round(h * scale)); bloom.setSize(w * scale * 0.5, h * scale * 0.5); },
  };
}
