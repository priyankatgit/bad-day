import type { WorldId } from './worlds';

/** The shape of the ground of every world, in metres, worked out from nothing but the place. The same numbers draw it, light it and carry your feet. */
const mix = (a: number, b: number, k: number) => a + (b - a) * k, clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const step = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
/** A fair die thrown once for every square of the ground: 0 to 1. */
export function dice(x: number, z: number, s: number): number { let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const GX = new Float64Array(64), GZ = new Float64Array(64); for (let i = 0; i < 64; i++) { GX[i] = Math.cos(i / 64 * Math.PI * 2); GZ[i] = Math.sin(i / 64 * Math.PI * 2); }
const corner = (x: number, z: number, s: number, dx: number, dz: number) => { let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1) ^ Math.imul(s, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = (h ^ (h >>> 13)) & 63; return GX[h] * dx + GZ[h] * dz; };
/** Smooth hills between about -1 and 1. */
export function noise(x: number, z: number, s: number): number {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const a = corner(ix, iz, s, fx, fz), b = corner(ix + 1, iz, s, fx - 1, fz), c = corner(ix, iz + 1, s, fx, fz - 1), d = corner(ix + 1, iz + 1, s, fx - 1, fz - 1); return (a + (b - a) * u + (c - a + (a - b - c + d) * u) * v) * 1.5;
}
/** How much of a wave this long can be seen when the points are `t` metres apart. Shorter waves would only flicker. */
const seen = (wave: number, t: number) => clamp(wave / t / 2 - 1);
/** Hills on hills. wide: the longest wave in metres. rough: how strong each finer wave is against the one before. */
export function hills(x: number, z: number, wide: number, n: number, rough: number, s: number, t = 0): number {
  let a = 1, sum = 0; for (let i = 0; i < n; i++) { const k = t ? seen(wide, t) : 1; if (k <= 0) break; sum += a * k * noise(x / wide + i * 7.3, z / wide - i * 3.1, s + i); a *= rough; wide *= 0.49; } return sum;
}
/** Sharp crests, as wind and water leave them. 0 to about 1.6. */
export function crests(x: number, z: number, wide: number, n: number, rough: number, s: number, t = 0): number {
  let a = 1, sum = 0, w = 1; for (let i = 0; i < n; i++) { const k = t ? seen(wide, t) : 1; if (k <= 0) break; const r = 1 - Math.abs(noise(x / wide + i * 5.7, z / wide + i * 2.9, s + i)); const p = r * r; sum += a * k * w * p; w = clamp(p * 1.5); a *= rough; wide *= 0.49; } return sum;
}
/** Bowls with a raised rim and a skirt of thrown-out ground, in every size from `big` down. few: how many places have one. */
export function craters(x: number, z: number, big: number, n: number, few: number, s: number, t = 0, old = 0): number {
  let sum = 0, cell = big; for (let k = 0; k < n; k++) {
    if (t && seen(cell * 0.4, t) <= 0) break; const qx = x / cell, qz = z / cell, ix = Math.floor(qx), iz = Math.floor(qz);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const cx = ix + i, cz = iz + j, pick = dice(cx, cz, s + k * 31); if (pick > few) continue; const size = dice(cx, cz, s + k * 31 + 1), r = 0.14 + 0.3 * size * size, dx = qx - cx - 0.5 - (dice(cx, cz, s + k * 31 + 2) - 0.5) * 0.7, dz = qz - cz - 0.5 - (dice(cx, cz, s + k * 31 + 3) - 0.5) * 0.7, d2 = dx * dx + dz * dz; if (d2 > r * r * 4) continue;
      // Old ones are worn: shallow, with a low rim.
      const q = Math.sqrt(d2) / r, worn = 1 - 0.75 * Math.max(old, dice(cx, cz, s + k * 31 + 4)), w = (0.2 + 0.1 * worn), rim = Math.exp(-(((q - 1) / w) ** 2)); sum += cell * r * worn * ((q < 1 ? (q * q - 1) * (q < 0.35 && size > 0.8 ? 0.3 : 0.34) : 0) + rim * 0.085 + (q > 1 ? 0.02 * (2 - q) : 0.02));
    } cell *= 0.43;
  } return sum;
}
/** Wind-blown dunes: a long soft slope, a sharp crest, a steep lee. 0 to 1. */
export function dunes(x: number, z: number, wide: number, s: number, turn = 0.4): number {
  const c = Math.cos(turn), k = Math.sin(turn), u = x * c + z * k, v = -x * k + z * c, bend = noise(u / wide / 2.6, v / wide / 5, s) * 0.85 + noise(u / wide / 1.1, v / wide / 1.7, s + 3) * 0.22, p = u / wide + bend, f = p - Math.floor(p), tall = 0.45 + 0.55 * step(-0.5, 0.5, noise(u / wide / 1.9, v / wide / 3.2, s + 5)); const up = f < 0.74 ? step(0, 0.74, f) : 1 - step(0.74, 1, f); return up * tall;
}
/** Flat steps, as in layered rock. */
const terrace = (h: number, tall: number, hard: number) => { const p = h / tall, f = p - Math.floor(p); return (Math.floor(p) + mix(f, step(0.5 - 0.5 * (1 - hard), 0.5 + 0.5 * (1 - hard) + 0.02, f), hard)) * tall; };
/** How far a place is from the nearest border between cells, and from the middle of its own. For cracked ground and slabs. */
function cells(x: number, z: number, s: number): [border: number, id: number] {
  const ix = Math.floor(x), iz = Math.floor(z); let d1 = 9, d2 = 9, id = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const cx = ix + i, cz = iz + j, dx = cx + 0.15 + 0.7 * dice(cx, cz, s) - x, dz = cz + 0.15 + 0.7 * dice(cx, cz, s + 1) - z, d = dx * dx + dz * dz; if (d < d1) { d2 = d1; d1 = d; id = dice(cx, cz, s + 2); } else if (d < d2) d2 = d; } return [Math.sqrt(d2) - Math.sqrt(d1), id];
}
/** Long lines across the ground, from curved fields: 1 on the line, 0 a width away from it. */
const line = (x: number, z: number, wide: number, thick: number, s: number) => { const n = noise(x / wide, z / wide, s) + noise(x / wide / 3, z / wide / 3, s + 1) * 0.12; return Math.abs(n) * wide / thick; };

type Shape = (x: number, z: number, t: number, r: number) => number;
/** x: right, z: behind (the ship arrives flying towards -z). t: distance between the points asked for. r: distance from the landing place. */
const SHAPES: Partial<Record<WorldId, Shape>> = {
  // Soft old mountains round a grey plain, and craters in every size.
  moon: (x, z, t, r) => { const far = step(2600, 15000, r), m = Math.max(0, hills(x + 9000, z, 17000, 7, 0.44, 11, t) + 0.12), plain = hills(x, z, 2400, 5, 0.42, 21, t) * 26; return plain + m * m * 3300 * far + craters(x, z, 21000, 3, 0.4, 31, t) * (0.35 + 0.65 * far) + craters(x, z, 1500, 9, 0.52, 71, t, 0.2) * mix(0.62, 1, far) + hills(x, z, 60, 5, 0.5, 91, t) * 0.7; },
  mercury: (x, z, t, r) => { const far = step(1800, 9000, r), edge = z + 5200 + hills(x, 0, 5000, 4, 0.5, 5, t) * 1500, scarp = step(700, -700, edge) * 1250; return scarp * (0.85 + 0.15 * hills(x, z, 3000, 4, 0.5, 8, t)) + hills(x, z, 9000, 7, 0.45, 12, t) * 260 * (0.25 + far) + craters(x, z, 26000, 3, 0.5, 33, t) * far + craters(x, z, 1900, 9, 0.68, 73, t) * mix(0.75, 1, far) + hills(x, z, 40, 5, 0.55, 93, t) * 0.9; },
  // Cooled lava: low shields, long flows, and broken slabs like old tiles.
  venus: (x, z, t, r) => { const far = step(2500, 14000, r), v = Math.hypot(x - 9500, z + 21000) / 13000, cone = v < 1 ? (1 - v) ** 1.7 * 3300 - Math.max(0, 0.1 - v) * 9000 : 0; let h = cone + hills(x, z, 12000, 6, 0.46, 14, t) * 420 * (0.12 + far) + crests(x, z, 2600, 5, 0.45, 24, t) * 60 * (0.25 + far) + hills(x, z, 420, 5, 0.42, 34, t) * 7; if (t < 6) { const w = hills(x, z, 26, 3, 0.5, 44, t) * 1.2, [b, id] = cells((x + w) / 11, (z - w) / 11, 54); h += (id * 0.55 + noise(x / 9, z / 9, 55) * 0.2) * step(0.0, 0.32, b) - 0.12 + hills(x, z, 3, 3, 0.5, 64, t) * 0.06; } return h; },
  // A beach at dawn: the sea on the left, dunes, then green hills and far mountains.
  earth: (x, z, t, r) => { const shore = x + 150 + hills(x + 4000, z, 46000, 6, 0.5, 12, t) * 52000 * step(1500, 30000, r) + hills(z, 40, 2600, 5, 0.5, 15, t) * 420 * step(100, 1500, r) + noise(z / 90, 3, 25) * 14, land = Math.max(0, shore), sea = Math.min(0, shore); const beach = 0.055 * Math.min(land, 90) - 1.2, dune = step(70, 150, land) * step(900, 260, land) * (crests(x, z, 120, 3, 0.5, 35, t) * 6.5 + hills(x, z, 34, 3, 0.5, 36, t) * 1.1), up = step(500, 7000, land); return beach + sea * 0.03 + dune + up * (hills(x, z, 5200, 8, 0.47, 45, t) * 330 + 260) + step(5000, 26000, land) * crests(x, z, 15000, 8, 0.5, 55, t) * 1500 + hills(x, z, 9, 4, 0.45, 65, t) * 0.14 * step(4, 40, land); },
  // The floor of a great canyon: dunes, layered hills, and walls some kilometres high.
  mars: (x, z, t, r) => {
    const wob = hills(x, z, 9000, 6, 0.5, 16, t), wall = -z - 15500 + wob * 5200, cliff = step(0, 4200, wall) * 0.72 + step(4200, 12500, wall) * 0.28, other = step(26000, 36000, z + wob * 5000); let h = (cliff + other) * 4600 * (0.86 + 0.14 * hills(x, z, 1900, 6, 0.55, 26, t)); if (cliff > 0 && cliff < 0.99) h = mix(h, terrace(h, 420, 0.8), 0.7) + crests(x, z, 900, 5, 0.5, 27, t) * 160 * cliff * (1 - cliff) * 4;
    const m = step(0.18, 0.42, hills(x + 1300, z, 3400, 6, 0.46, 36, t)) * step(700, 2300, r); h += terrace(m * 340, 46, 0.72) * (1 + 0.06 * hills(x, z, 160, 3, 0.5, 38, t)); const open = 1 - step(0, 0.2, m + cliff);
    h += dunes(x, z, 165, 46, 0.5) * 10 * open * step(0.02, 0.32, noise(x / 800, z / 800, 47) + 0.18) * step(60, 260, r) + craters(x, z, 2600, 5, 0.16, 56, t, 0.3) * open + hills(x, z, 700, 7, 0.44, 66, t) * 13 + hills(x, z, 7, 3, 0.5, 76, t) * 0.1; return h; },
  // Sulfur plains, sudden mountains, and a lake that burns.
  io: (x, z, t, r) => {
    // Blocks of crust pushed up on one side: steep walls, a slanted top, sharp ridges between the slides.
    const peak = (cx: number, cz: number, wide: number, tall: number, turn: number, s: number) => { const c = Math.cos(turn), k = Math.sin(turn), u = ((x - cx) * c + (z - cz) * k) / wide, v = ((z - cz) * c - (x - cx) * k) / wide * 1.35, d = Math.hypot(u, v); if (d > 1.5) return 0; const ridge = crests(x, z, 3600, 8, 0.6, s, t), p = d + hills(x, z, 6200, 7, 0.55, s + 9, t) * 0.19 - ridge * 0.07, body = step(1.08, 0.3, p); return tall * body * (0.36 + 0.24 * Math.max(-1, Math.min(1, u)) + 0.38 * ridge + 0.05 * hills(x, z, 640, 6, 0.62, s + 21, t)); }; let h = peak(-8200, -17500, 9000, 5200, 0.5, 17) + peak(15500, -26500, 12500, 7600, 2.2, 27) + terrace(hills(x, z, 6200, 6, 0.4, 37, t) * 130 * step(300, 2600, r), 34, 0.85) + hills(x, z, 260, 5, 0.42, 47, t) * 3.4; const L = Math.hypot(x + 640, (z + 930) * 0.8) + hills(x, z, 700, 5, 0.5, 57, t) * 170; h -= step(420, 330, L) * 92 + step(620, 420, L) * 9; const isle = step(150, 60, Math.hypot(x + 660, z + 960) + hills(x, z, 130, 3, 0.5, 59, t) * 40); return h + isle * 48 + hills(x, z, 12, 4, 0.5, 67, t) * 0.22; },
  // Ice: long pairs of ridges, and broken rafts frozen again.
  europa: (x, z, t, r) => { let h = hills(x, z, 5000, 6, 0.4, 18, t) * 42; for (let i = 0; i < 4; i++) { const wide = 9000 / 1.75 ** i, thick = 420 / 1.9 ** i, d = line(x + i * 733, z - i * 411, wide, thick, 28 + i * 5), near = (i > 1 ? step(30, 130, r) : 1) * (t ? seen(thick * 0.9, t) : 1), /* Where the points stand far apart, a ridge gets wider and lower, or it would break into teeth. */ blur = 1.3 * t / thick, w1 = Math.hypot(0.34, blur), w2 = Math.hypot(0.3, blur); if (d < 3) h += (Math.exp(-(((d - 0.72) / w1) ** 2)) * 0.34 / w1 - Math.exp(-((d / w2) ** 2)) * 0.45 * 0.3 / w2) * thick * 0.34 * near; } const c = step(0.12, 0.3, noise(x / 5200 + 3.3, z / 5200 + 0.7, 38)); if (c > 0 && t < 200) { const [b, id] = cells(x / 620, z / 620, 48); h += c * ((id - 0.35) * 95 * step(0.02, 0.17, b) - 25); } return h + craters(x, z, 9000, 2, 0.12, 58, t) * 0.4 + hills(x, z, 90, 6, 0.42, 68, t) * 2.2 + crests(x, z, 7, 3, 0.5, 78, t) * 0.12; },
  // Dark dunes a hundred metres high, hills of ice, and the shore of a methane lake.
  titan: (x, z, t, r) => { const lake = Math.hypot((x - 950) / 1.6, z + 700) / 620 + hills(x, z, 900, 6, 0.5, 19, t) * 0.4, dry = step(0.8, 1.7, lake), d = dunes(x, z, 1500, 29, 1.25) * 105 * step(900, 3600, r) * step(-9000, -1000, -Math.abs(z)); return (lake < 1.05 ? -7 * step(1.05, 0.55, lake) : 0) + dry * 4 + 1.6 + d + step(0.15, 0.55, hills(x - 3000, z, 11000, 7, 0.46, 39, t)) * 520 * step(3500, 12000, r) * (0.6 + 0.4 * crests(x, z, 2500, 5, 0.5, 40, t)) + hills(x, z, 180, 5, 0.42, 49, t) * 2.6 * dry + hills(x, z, 11, 4, 0.5, 59, t) * 0.13; },
  // Snow over cracked ice. The long cracks are where the fountains stand.
  enceladus: (x, z, t, r) => { const w = hills(x, z, 4200, 6, 0.46, 13, t), s = z + 1500 + w * 800, p = Math.abs(((s / 5200) % 1 + 1) % 1 - 0.5) * 5200, tiger = Math.exp(-(((p - 330) / 210) ** 2)) * 190 - Math.exp(-((p / 130) ** 2)) * 240; return tiger * step(200, 900, r) + w * 95 + crests(x, z, 1300, 6, 0.5, 23, t) * 62 * step(150, 1200, r) + craters(x, z, 8000, 2, 0.1, 43, t) * 0.4 + hills(x, z, 60, 5, 0.42, 53, t) * 1.5; },
  // A frozen sea of nitrogen, slowly turning over in cells, below mountains of water ice.
  pluto: (x, z, t, r) => { const shore = -z - 5200 + hills(x, z, 7000, 6, 0.5, 9, t) * 3600, up = step(0, 1600, shore) * step(34000, 20000, shore), k = hills(x, z, 260, 3, 0.5, 90, t) * 0.03, [b, id] = cells(x / 9000 + 0.41 + k, z / 9000 + 0.33 + k, 19), plain = (step(0, 0.16, b) * 30 + (id - 0.5) * 8 - 18) + (t < 60 ? -Math.max(0, noise(x / 130, z / 130, 29) + noise(x / 60, z / 60, 30) * 0.5 - 0.25) * 9 * step(60, 200, r) : 0); let h = mix(plain, 0, up); if (up > 0) { const [c, i2] = cells(x / 5200, z / 5200, 39), block = step(0.02, 0.32, c) * (900 + i2 * 2300); h += up * (block * (0.72 + 0.36 * crests(x, z, 2400, 7, 0.5, 49, t)) + 60); } return h + hills(x, z, 30, 4, 0.5, 59, t) * 0.4; },
  // Where day meets night for ever: cliffs, islands, a red sea.
  trappist: (x, z, t, r) => { const c = hills(x - 700, z + 300, 3600, 8, 0.5, 12, t) + step(800, -2600, z + x * 0.4) * -0.55 + 0.2 * step(700, 0, r) + 0.13, land = step(-0.02, 0.05, c); return mix(-34, 7 + Math.max(0, c) * 460 + terrace(step(0.1, 0.5, c) * 420, 60, 0.6), land) + crests(x, z, 900, 6, 0.5, 22, t) * 46 * land * step(120, 900, r) + step(9000, 30000, r) * crests(x, z, 16000, 8, 0.5, 32, t) * 1500 * step(0, 0.2, c) + hills(x, z, 24, 5, 0.5, 42, t) * 0.8 * land; },
  // Black crust drifting on a sea of melted rock.
  cancri: (x, z, t, r) => { const w = hills(x, z, 700, 4, 0.5, 16, t) * 0.35, [b, id] = cells(x / 430 + w, z / 430 - w, 26), home = step(150, 60, r), top = step(0.07, 0.15, b), [b2] = cells(x / 46 + w * 2, z / 46, 36), small = step(0.015, 0.06, b2), lake = step(1.12, 0.94, Math.hypot((x - 150) / 1.5, z + 260) / 190 + hills(x, z, 260, 4, 0.5, 36, t) * 0.35) * step(40, 90, r); return -lake * 9 + Math.max(home * (1.5 + noise(x / 20, z / 20, 6) * 0.3), top * (1.6 + id * 5) * (0.35 + 0.65 * small) + (1 - top) * -6) + top * hills(x, z, 90, 5, 0.5, 46, t) * 1.6 + step(5000, 22000, r) * Math.max(0, crests(x, z, 12000, 7, 0.5, 56, t) - 0.62) * 2600 + hills(x, z, 5, 3, 0.5, 66, t) * 0.12 * top; },
  // Great star dunes under Andromeda.
  amber: (x, z, t, r) => { const far = step(150, 1500, r); return crests(x, z, 5200, 4, 0.36, 17, t) * 210 * far + dunes(x, z, 620, 27, 0.9) * 62 * step(80, 800, r) + dunes(x, z, 74, 37, 0.3) * 3.4 + step(14000, 38000, r) * terrace(step(0.05, 0.3, hills(x, z, 14000, 6, 0.45, 47, t)) * 1900, 380, 0.75) + hills(x, z, 900, 5, 0.4, 57, t) * 9; },
  // Towers of soft red stone, cut by water that is gone.
  coral: (x, z, t, r) => { const w = hills(x, z, 420, 5, 0.5, 18, t), [b, id] = cells(x / 330 + w * 0.35, z / 330 - w * 0.25, 28), tall = 40 + id * id * 260, tower = step(0.14, 0.44, b) * tall * step(150, 420, r) * step(0.3, 0.62, id + 0.2); return terrace(tower + w * 14 * step(60, 300, r), 17, 0.5) * (1 + 0.05 * hills(x, z, 40, 3, 0.5, 38, t)) + step(8000, 26000, r) * terrace(step(0, 0.3, hills(x, z, 12000, 6, 0.46, 48, t)) * 1600, 210, 0.7) + hills(x, z, 40, 5, 0.46, 58, t) * 1.1; },
  // A plain covered by a hand's width of still water, with black islands.
  mirror: (x, z, t, r) => { const n = hills(x + 5200, z + 1400, 9000, 7, 0.45, 19, t), isle = step(0.3, 0.62, n) * step(1500, 5000, r); return -0.12 + isle * (240 + 900 * crests(x, z, 5200, 7, 0.5, 29, t)) * n + step(24000, 60000, r) * crests(x, z, 21000, 7, 0.5, 39, t) * 1700 + hills(x, z, 30, 4, 0.5, 49, t) * 0.03; },
  // Black needles of rock standing in snow.
  ember: (x, z, t, r) => { const n = hills(x, z, 4600, 7, 0.46, 14, t), ridge = Math.max(0, crests(x + 900, z, 5200, 8, 0.52, 24, t) - 0.7) * step(700, 3600, r), [b, id] = cells(x / 520, z / 520, 34), needle = step(0.42, 0.66, b) * step(0.72, 0.9, id) * (60 + 190 * id) * step(160, 420, r); return n * 90 + ridge * 2300 + needle * (0.8 + 0.3 * hills(x, z, 60, 3, 0.5, 44, t)) + dunes(x, z, 130, 54, 1.4) * 3 + hills(x, z, 24, 4, 0.45, 64, t) * 0.4; },
};
/** Where on its world the ship comes down, chosen for the view: open towards the Sun, something tall elsewhere. */
export const HOMES: Partial<Record<WorldId, [number, number]>> = { europa: [23254, -13284], trappist: [-25411, -6167], amber: [24684, 12543], coral: [-12319, 11758], ember: [-21738, -521] };
/** Flat enough to put a ship down: the shape is calmed close to the middle. */
const PAD = 34;
/** Height of the ground at a place, in metres. t: distance between the points that will be looked at, 0 for all the detail there is. */
export function height(id: WorldId, x: number, z: number, t = 0): number {
  const f = SHAPES[id]; if (!f) return 0; const r = Math.hypot(x, z), k = step(PAD * 2.6, PAD * 0.5, r), o = HOMES[id]; if (o) { x += o[0]; z += o[1]; } if (k <= 0) return f(x, z, t, r); const mid = middle(id), all = f(x, z, t, r), d = (all - f(x, z, 24, r)) * 0.6; return mix(all, mid + d / (1 + Math.abs(d) / 0.7), k);
}
const middles = new Map<WorldId, number>();
/** The height of the landing place itself. */
export function middle(id: WorldId): number { let m = middles.get(id); if (m === undefined) { const f = SHAPES[id]; m = 0; const o = HOMES[id] ?? [0, 0]; if (f) { for (const [x, z] of [[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]]) m += f(x + o[0], z + o[1], 24, Math.hypot(x, z)) / 5; } middles.set(id, m); } return m; }
export const forget = (id: WorldId): boolean => middles.delete(id);
export const hasGround = (id: WorldId): boolean => !!SHAPES[id];
