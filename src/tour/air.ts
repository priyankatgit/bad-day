import * as THREE from 'three';
import type { RGB, World } from './worlds';

/**
 * Air, worked out from what it is made of: gas and dust that thin out with height, on a round world.
 * The same rules draw the thin bright line seen from space, the full sky on the ground and the haze over far mountains, so a fall through it needs no cut.
 */
export const AIR = /* glsl */ `
uniform vec3 uRay, uMie, uEat, uSoft, uSun, uSunCol; uniform float uH, uHm, uG, uR, uAlt, uAirOn;
// How much air a ray crosses to leave a round world, against going straight up.
float chap(float X, float h, float c){ float a = X + h, k = sqrt(a); if (c >= 0.) return k / (k * c + 1.) * exp(-h); float x0 = sqrt(max(1. - c * c, 1e-6)) * a; return clamp(2. * sqrt(x0) * exp(min(X - x0, 9.)) - k / (1. - k * c) * exp(-h), 0., 1e4); }
vec3 sunAt(float alt, float mu){ if (uAirOn < .5) return vec3(smoothstep(-.006, .006, mu + sqrt(2. * max(alt, 0.) / uR))); return exp(-min(uRay * chap(uR / uH, alt / uH, mu) + (uMie + uEat) * chap(uR / uHm, alt / uHm, mu), 60.)); }
float altAt(float t, float mu){ float q = uAlt * (2. * uR + uAlt) + 2. * (uR + uAlt) * mu * t + t * t; return q / (uR + sqrt(max(uR * uR + q, 0.))); }
/** Light added by the air between the eye and a point, and how much of the light behind it comes through. */
vec3 air(vec3 d, float far, int n, out vec3 T){ T = vec3(1.); if (uAirOn < .5) return vec3(0.);
  float top = 7. * max(uH, uHm), b = (uR + uAlt) * d.y, c = (uAlt - top) * (2. * uR + uAlt + top), disc = b * b - c, t0 = 0., t1; bool out1 = uAlt > top; if (disc < 0. || (out1 && b > 0.)) return vec3(0.); float q = sqrt(disc); if (out1) { t0 = c / (q - b); t1 = q - b; } else t1 = b > 0. ? -c / (b + q) : q - b;
  t1 = min(t1, far); if (t1 <= t0) return vec3(0.); float cs = dot(d, uSun), g2 = uG * uG, pr = .1875 * (1. + cs * cs), pm = .25 * (1. - g2) / pow(max(1. + g2 - 2. * uG * cs, 1e-3), 1.5); pm /= 1. + .55 * pm; vec3 sum = vec3(0.); float last = t0;
  for (int i = 0; i < 16; i++) { if (i >= n) break; float s = float(i + 1) / float(n); s = out1 ? s : s * s; float te = mix(t0, t1, s), m = .5 * (last + te), ds = te - last, h = max(altAt(m, d.y), -2.5 * uH), dr = max(exp(-h / uH) - .0009, 0.) / uH * ds, dm = max(exp(-h / uHm) - .0009, 0.) / uHm * ds; vec3 ext = min(uRay * dr + (uMie + uEat) * dm, 40.); float ms = ((uR + uAlt) * uSun.y + m * cs) / (uR + h);
    // Inside one thick step the light is added as it fades, or thick air would glow too much.
    vec3 S = uSunCol * sunAt(h, ms) * (uRay * dr * pr + uMie * dm * pm) + uSoft * (uRay * dr + uMie * dm) * smoothstep(-.14, .1, ms + sqrt(2. * max(h, 0.) / uR)); vec3 fade = exp(-ext); sum += T * S * (1. - fade) / max(ext, 1e-5); T *= fade; last = te; }
  return sum; }
/** The whole sky is worked out once for every picture on a small map: fine near the edge of the world and near the Sun, coarse elsewhere. */
uniform sampler2D uSkyMap; uniform float uDip;
vec2 skySpot(vec3 d){ float l = asin(clamp(d.y, -1., 1.)) + uDip, v = l > 0. ? .5 + .5 * sqrt(min(l / (1.5708 + uDip), 1.)) : .5 - .5 * sqrt(min(-l / (1.5708 - uDip), 1.)); vec2 a = normalize(d.xz + 1e-6), b = normalize(uSun.xz + 1e-6); return vec2(sqrt(acos(clamp(dot(a, b), -1., 1.)) / 3.14159265), v); }
vec3 skyWay(vec2 s){ float k = s.y * 2. - 1., e = (k > 0. ? k * k * (1.5708 + uDip) : -k * k * (1.5708 - uDip)) - uDip, a = s.x * s.x * 3.14159265; vec2 b = normalize(uSun.xz + 1e-6); return vec3(vec2(b.x * cos(a) - b.y * sin(a), b.x * sin(a) + b.y * cos(a)) * cos(e), sin(e)).xzy; }
vec3 skyAt(vec3 d){ return texture2D(uSkyMap, skySpot(d)).rgb; }
`;
export const rgb = (c: RGB) => new THREE.Vector3(...c);
/** Where a light stands: `up` degrees over the horizon, `round` degrees to the right of the way the ship flies (-z). */
export function direction(up: number, round: number): THREE.Vector3 { const u = up * Math.PI / 180, r = round * Math.PI / 180; return new THREE.Vector3(Math.sin(r) * Math.cos(u), Math.sin(u), -Math.cos(r) * Math.cos(u)); }
export function airUniforms(w: World) {
  const a = w.air; return {
    uRay: { value: rgb(a?.ray ?? [0, 0, 0]) }, uMie: { value: rgb(a?.mie ?? [0, 0, 0]) }, uEat: { value: rgb(a?.eat ?? [0, 0, 0]) }, uSoft: { value: rgb(a?.soft ?? [0, 0, 0]) }, uSun: { value: direction(w.light.up, w.light.round) }, uSunCol: { value: rgb(w.light.color).multiplyScalar(3.4) },
    uH: { value: a?.h ?? 1 }, uHm: { value: a?.hm ?? 1 }, uG: { value: a?.g ?? 0 }, uR: { value: w.radius * 1000 }, uAlt: { value: 2 }, uAirOn: { value: a ? 1 : 0 }, uExpo: { value: w.light.expo }, uSkyMap: { value: null as THREE.Texture | null }, uDip: { value: 0 },
  };
}
/** The colour of the sunlight at a height. Only below thick clouds it is another one than in space. */
export function sunColor(w: World, alt: number): RGB { const l = w.light; if (!l.top) return l.color; const lo = w.cloud?.lo ?? 0, k = Math.min(1, Math.max(0, (alt - lo) / ((w.air?.h ?? 1) * 5))), s = k * k * (3 - 2 * k); return l.color.map((c, i) => c + (l.top![i] - c) * s) as RGB; }
export type AirUniforms = ReturnType<typeof airUniforms>;

const chap = (X: number, h: number, c: number): number => { const a = X + h, k = Math.sqrt(a); if (c >= 0) return k / (k * c + 1) * Math.exp(-h); const x0 = Math.sqrt(Math.max(1 - c * c, 1e-6)) * a; return Math.max(0, Math.min(1e4, 2 * Math.sqrt(x0) * Math.exp(Math.min(X - x0, 9)) - k / (1 - k * c) * Math.exp(-h))); };
/** How much sunlight reaches a height, colour by colour. up: height of the Sun, as the sine of its angle. */
export function sunThrough(w: World, alt: number, up: number): RGB {
  const R = w.radius * 1000, a = w.air; if (!a) return up > -Math.sqrt(2 * Math.max(alt, 0) / R) ? [1, 1, 1] : [0, 0, 0]; const m1 = chap(R / a.h, alt / a.h, up), m2 = chap(R / a.hm, alt / a.hm, up); return [0, 1, 2].map(i => Math.exp(-Math.min(60, a.ray[i] * m1 + (a.mie[i] + a.eat[i]) * m2))) as RGB;
}
/** The colour of the sky in one direction. For lamps, stars and tests; the picture works it out for every point by itself. */
export function skyColor(w: World, alt: number, d: { x: number; y: number; z: number }, n = 12): RGB {
  const a = w.air; if (!a) return [0, 0, 0]; const R = w.radius * 1000, sun = direction(w.light.up, w.light.round), top = 7 * Math.max(a.h, a.hm), b = (R + alt) * d.y, c = (alt - top) * (2 * R + alt + top), disc = b * b - c, over = alt > top; if (disc < 0 || (over && b > 0)) return [0, 0, 0]; const q = Math.sqrt(disc), t0 = over ? c / (q - b) : 0; let t1 = over ? q - b : b > 0 ? -c / (b + q) : q - b;
  if (d.y < 0) { const g = b * b - alt * (2 * R + alt); if (g > 0) t1 = Math.min(t1, -b - Math.sqrt(g)); } const cs = d.x * sun.x + d.y * sun.y + d.z * sun.z, pr = 0.1875 * (1 + cs * cs), pm = 0.25 * (1 - a.g ** 2) / Math.max(1 + a.g ** 2 - 2 * a.g * cs, 1e-3) ** 1.5, soft = pm / (1 + 0.55 * pm), sum: RGB = [0, 0, 0], T: RGB = [1, 1, 1]; let last = t0;
  for (let i = 0; i < n; i++) { let s = (i + 1) / n; if (!over) s *= s; const te = t0 + (t1 - t0) * s, m = (last + te) / 2, ds = te - last, z = alt * (2 * R + alt) + 2 * (R + alt) * d.y * m + m * m, h = Math.max(-2.5 * a.h, z / (R + Math.sqrt(Math.max(0, R * R + z)))), dr = Math.exp(-h / a.h) / a.h * ds, dm = Math.exp(-h / a.hm) / a.hm * ds, ms = ((R + alt) * sun.y + m * cs) / (R + h), lit = sunThrough(w, h, ms), day = Math.max(0, Math.min(1, (ms + Math.sqrt(2 * Math.max(h, 0) / R) + 0.14) / 0.24));
    for (let k = 0; k < 3; k++) { const e = Math.min(40, a.ray[k] * dr + (a.mie[k] + a.eat[k]) * dm), S = w.light.color[k] * 3.4 * lit[k] * (a.ray[k] * dr * pr + a.mie[k] * dm * soft) + a.soft[k] * (a.ray[k] * dr + a.mie[k] * dm) * day * day * (3 - 2 * day), f = Math.exp(-e); sum[k] += T[k] * S * (1 - f) / Math.max(e, 1e-5); T[k] *= f; } last = te; }
  return sum;
}
export const bright = (c: RGB): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
