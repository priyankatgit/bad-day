import * as THREE from 'three';
import { NOISE } from '../render/glsl';
import type { Skin } from './sculpt';

/** Turns sculpted clay into a model. */
export const solid = (s: Skin) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.normal, 3)); g.setIndex(new THREE.BufferAttribute(s.index, 1)); return g; };

/** Wet cloth or worn metal, with neon creeping round the edges. */
export function fabric(env: THREE.Texture, color: number, roughness: number, metalness: number, weave: number, wind?: THREE.IUniform, edges = ['.04,.34,.5', '.62,.07,.3']): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, side: wind ? THREE.DoubleSide : THREE.FrontSide, envMap: env, envMapIntensity: metalness > 0.5 ? 1.1 : 0.5 });
  m.onBeforeCompile = s => {
    if (wind) s.uniforms.uT = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vO; ${wind ? 'uniform float uT;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvO = position; ${wind ? 'float hang = clamp(1.04 - position.y, 0., 1.); transformed.z += hang * hang * (.36 + .17 * sin(uT * 4.2 + position.x * 6. + position.y * 5.)); transformed.x += hang * hang * (.24 + .12 * sin(uT * 3.1 + position.y * 6. + position.z * 4.));' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE} varying vec3 vO; float gH;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wear = fbm(vO * 9.), fine = vnoise(vO * 60.); ${weave > 0 ? 'float near = smoothstep(4., 1.2, length(vViewPosition)); gH = fbm(vO * 26.) * 1.6 + (vnoise(vO * vec3(420., 130., 420.)) * .22 + fine * .3) * near; diffuseColor.rgb *= .55 + .95 * wear;' : 'float scratch = smoothstep(.7, .86, vnoise(vec3(vO.x * 150., vO.y * 16., vO.z * 150.))) * smoothstep(.45, .62, wear); gH = wear * .5 + fine * .12; diffuseColor.rgb = mix(diffuseColor.rgb * (.4 + 1.1 * wear), vec3(.42,.4,.38), scratch * .55);'}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (.6 + .85 * wear), .16, 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(gH) * r1 + dFdy(gH) * r2) * ${weave > 0 ? weave.toFixed(4) : '.0030'}; normal = normalize(abs(det) * normal - g); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.2); totalEmissiveRadiance += fr * mix(vec3(${edges[0]}), vec3(${edges[1]}), smoothstep(-.5, .5, normal.x)) * .62 * (.5 + .5 * smoothstep(-.4, .6, normal.y)); }`);
  };
  m.customProgramCacheKey = () => `fabric${weave}${wind ? 'w' : ''}${edges[0]}`; return m;
}
