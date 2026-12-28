export const NOISE = /* glsl */ `
float hash1(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash1(i), hash1(i + vec3(1,0,0)), f.x), mix(hash1(i + vec3(0,1,0)), hash1(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash1(i + vec3(0,0,1)), hash1(i + vec3(1,0,1)), f.x), mix(hash1(i + vec3(0,1,1)), hash1(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = .5, s = 0.; for(int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
`;
/** Extra tools for baked pictures: finer noise, and craters with a real bowl, rim and skirt. */
export const TOOLS = /* glsl */ `
float fbm7(vec3 p){ float a = .5, s = 0.; for(int i = 0; i < 7; i++){ s += a * vnoise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
float craters(vec3 d, float s, int n, float few, float seed){ float h = 0.; for (int k = 0; k < 7; k++) { if (k >= n) break; vec3 q = d * s + seed, id = floor(q);
  for (int i = 0; i < 8; i++) { vec3 c = id + vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1); float pick = hash1(c + 1.7); if (pick > few) continue; vec3 ce = c + (vec3(hash1(c + 5.1), hash1(c + 9.4), hash1(c + 13.8)) - .5) * .6; float rad = .1 + .28 * pick / few * hash1(c + 3.3), x = length(q - ce) / rad; if (x > 1.9) continue;
    h += ((x < 1. ? (x * x - 1.) * .62 : 0.) + exp(-pow((x - 1.) / .24, 2.)) * .24 + (x > 1. ? .09 * (1.9 - x) : 0.)) * rad / s; } s *= 2.13; } return h; }
`;
