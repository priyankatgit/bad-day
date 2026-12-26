// Draws the game's icon, the giant's eye, and saves it in the sizes phones ask for. Run: node scripts/icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = v => Math.max(0, Math.min(1, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }, noise = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; };
const stops = [[0, [1.0, 0.95, 0.72]], [0.3, [1.0, 0.69, 0.18]], [0.62, [0.89, 0.22, 0.05]], [0.9, [0.29, 0.02, 0.03]], [1, [0.05, 0.01, 0.02]]], ramp = t => { for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0])); return stops.at(-1)[1]; };
/** Colour at x, y from -1 to 1. */
function eye(x, y) {
  let c = mix([0.13, 0.03, 0.1], [0.022, 0.014, 0.045], step(0.1, 1.25, Math.hypot(x, y * 1.15))); const lid = 1 - (x / 0.86) ** 2, up = 0.56 * lid, down = 0.5 * lid, inside = Math.abs(x) < 0.86 ? Math.min(up + y, down - y) : -1, r = Math.hypot(x, y + 0.02), a = Math.atan2(y + 0.02, x);
  for (const [s, w] of [[1.42, 0.5], [1.75, 0.25]]) { const d = Math.abs(-y - 0.56 * s * (1 - (x / (0.86 * s)) ** 2)); c = mix(c, [0.36, 0.14, 0.27], w * (1 - step(0.004, 0.02, d))); }
  let e = mix([0.42, 0.06, 0.08], [0.06, 0.014, 0.03], step(0.35, 0.85, r)); const vein = Math.abs(Math.sin(a * 9 + noise(r * 14) * 5)) + r * 0.4; e = mix(e, [0.72, 0.12, 0.12], 0.5 * (1 - step(0.05, 0.3, vein)) * step(0.4, 0.5, r));
  if (r < 0.43) { const t = r / 0.42, fib = noise(a * 22 + 40) * 0.6 + noise(a * 57 + 90) * 0.4; e = ramp(clamp(t + (fib - 0.5) * 0.24)).map(v => v * (0.85 + 0.4 * fib)); }
  const slit = Math.hypot(x / 0.085, (y + 0.02) / 0.35); e = mix([0.015, 0.004, 0.012], e, step(0.92, 1.06, slit)); e = mix(e, [1, 1, 1], 0.9 * (1 - step(0.8, 1.05, Math.hypot((x + 0.14) / 0.075, (y + 0.2) / 0.045))));
  e = e.map(v => v * (0.35 + 0.65 * step(0, 0.22, up + y))); c = mix(c, e, step(-0.004, 0.004, inside));
  // The neon edge of the lids: a hot core and its glow.
  const n = Math.hypot(0.56 * 2 * x / 0.74, 1), d = Math.abs(x) < 0.86 ? Math.abs(inside) / Math.min(n, 1.6) : Math.hypot(Math.abs(x) - 0.86, y); c = c.map((v, i) => v + [1, 0.18, 0.53][i] * (Math.exp(-d * 11) * 0.75 + (1 - step(0.008, 0.022, d)) * 0.9) + (1 - step(0.002, 0.012, d)) * 0.35);
  const g = Math.exp(-r * r * 5) * 0.12; return [c[0] + g, c[1] + g * 0.45, c[2]].map(clamp);
}
const crcs = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = b => { let c = 0xffffffff; for (const v of b) c = crcs[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), o = Buffer.alloc(8 + b.length); o.writeUInt32BE(data.length, 0); b.copy(o, 4); o.writeUInt32BE(crc(b), 4 + b.length); return o; };
function save(name, size, zoom) {
  const rows = Buffer.alloc((size * 3 + 1) * size); let o = 0; const S = 3;
  for (let y = 0; y < size; y++) { rows[o++] = 0; for (let x = 0; x < size; x++) { const sum = [0, 0, 0]; for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) { const c = eye(((x + (i + 0.5) / S) / size * 2 - 1) * zoom, ((y + (j + 0.5) / S) / size * 2 - 1) * zoom); for (let k = 0; k < 3; k++) sum[k] += c[k]; } for (const v of sum) rows[o++] = Math.round(v / (S * S) * 255); } }
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2; const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); writeFileSync(`public/icons/${name}.png`, png); console.log(name, png.length);
}
save('192', 192, 1); save('512', 512, 1); save('180', 180, 1.06); save('round', 512, 1.28);
