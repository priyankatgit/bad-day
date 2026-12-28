// Draws the icon, the Sun coming up behind the Earth, and saves it in the sizes phones ask for. Run: node scripts/icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = v => Math.max(0, Math.min(1, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }, noise = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; };
/** A round star on a grid of one: where it stands in its box, and how bright it is. */
const stars = (x, y, n) => { const i = Math.floor(x * n), j = Math.floor(y * n), h = hash(i * 7.1 + j * 131.7), d = Math.hypot(x * n - i - 0.3 - 0.4 * hash(h * 91), y * n - j - 0.3 - 0.4 * hash(h * 57)); return h > 0.86 ? (1 - step(0.02, 0.06 + 0.08 * hash(h * 13) ** 3, d)) * (0.35 + 0.65 * hash(h * 29)) : 0; };
/** The Sun comes up behind the Earth. Colour at x, y from -1 to 1. */
function dawn(x, y) {
  const R = 1.72, cy = 0.3 + R, d = Math.hypot(x, y - cy) - R, sun = Math.hypot(x, y - 0.2), a = Math.atan2(y - 0.2, x), near = Math.exp(-x * x * 1.5);
  let c = mix([0.07, 0.13, 0.36], [0.006, 0.01, 0.04], step(-0.1, 1.2, Math.hypot(x * 0.9, y - 0.2))); const s = stars(x + 3, y + 3, 9) + stars(x + 5, y + 2, 15) * 0.6; c = c.map((v, i) => v + s * [0.95, 0.97, 1][i] * step(0.1, 0.55, sun));
  // Its light, wide and warm, and the thin rays.
  const ray = 0.6 + 0.4 * Math.pow(0.5 + 0.5 * Math.cos(a * 12 + 0.6), 3) * (0.6 + 0.4 * noise(a * 5 + 9)), g = Math.exp(-sun * 2.5) * 0.95 * ray + Math.exp(-sun * 6.5) * 1.5; c = [c[0] + g * 1.05, c[1] + g * 0.6, c[2] + g * 0.26]; const core = 1 - step(0.1, 0.24, sun); c = mix(c, [1, 0.985, 0.93], core);
  // The air over the edge of the world, and the dark ball itself.
  const air = Math.exp(-Math.max(d, 0) * 15) * (0.3 + 0.75 * near); if (d > 0) c = [c[0] + air * 0.2, c[1] + air * 0.5, c[2] + air * 1.02];
  const lit = Math.exp(Math.min(d, 0) * 20) * (0.35 + 0.9 * near), town = stars(x * 1.3 + 7, y * 2.6 + 4, 17) * step(0.12, 0.4, -d) * 0.8, ball = [0.006 + lit * 0.5 + town, 0.016 + lit * 0.66 + town * 0.66, 0.05 + lit * 0.95 + town * 0.3]; c = mix(ball, c, step(-0.006, 0.006, d));
  const edge = Math.exp(-Math.abs(d) * 60) * near; c = [c[0] + edge * 0.9, c[1] + edge * 0.85, c[2] + edge * 0.7]; return c.map(clamp);
}
const crcs = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = b => { let c = 0xffffffff; for (const v of b) c = crcs[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), o = Buffer.alloc(8 + b.length); o.writeUInt32BE(data.length, 0); b.copy(o, 4); o.writeUInt32BE(crc(b), 4 + b.length); return o; };
function save(name, size, zoom) {
  const rows = Buffer.alloc((size * 3 + 1) * size); let o = 0; const S = 3;
  for (let y = 0; y < size; y++) { rows[o++] = 0; for (let x = 0; x < size; x++) { const sum = [0, 0, 0]; for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) { const c = dawn(((x + (i + 0.5) / S) / size * 2 - 1) * zoom, ((y + (j + 0.5) / S) / size * 2 - 1) * zoom); for (let k = 0; k < 3; k++) sum[k] += c[k]; } for (const v of sum) rows[o++] = Math.round(v / (S * S) * 255); } }
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2; const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); writeFileSync(`public/icons/${name}.png`, png); console.log(name, png.length);
}
save('192', 192, 1); save('512', 512, 1); save('180', 180, 1.06); save('round', 512, 1.28);
