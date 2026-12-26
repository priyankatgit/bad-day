/** Softens a picture of one channel, `spread` points wide. Three passes of a plain average look like a real blur, and cost the same for any width. */
export function soften(a: Uint8Array, w: number, h: number, spread: number): Uint8Array {
  const r = Math.max(1, Math.round((Math.sqrt(4 * spread * spread + 1) - 1) / 2)), part = 1 / (2 * r + 1); let from = new Float32Array(a), to = new Float32Array(a.length);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) { const o = y * w, first = from[o], final = from[o + w - 1], a = Math.min(r + 1, w), b = Math.max(a, w - r - 1); let s = first * (r + 1); for (let x = 1; x <= r; x++) s += from[o + Math.min(w - 1, x)]; let x = o; for (const e = o + a; x < e; x++) { to[x] = s * part; s += (x + r + 1 < o + w ? from[x + r + 1] : final) - first; } for (const e = o + b; x < e; x++) { to[x] = s * part; s += from[x + r + 1] - from[x - r]; } for (const e = o + w; x < e; x++) { to[x] = s * part; s += final - from[Math.max(o, x - r)]; } } [from, to] = [to, from];
    // Down the picture a whole row at a time: far quicker than column by column.
    const s = new Float32Array(w); for (let x = 0; x < w; x++) { s[x] = from[x] * (r + 1); } for (let y = 1; y <= r; y++) { const o = Math.min(h - 1, y) * w; for (let x = 0; x < w; x++) s[x] += from[o + x]; }
    for (let y = 0; y < h; y++) { const o = y * w, add = Math.min(h - 1, y + r + 1) * w, drop = Math.max(0, y - r) * w; for (let x = 0; x < w; x++) { to[o + x] = s[x] * part; s[x] += from[add + x] - from[drop + x]; } } [from, to] = [to, from];
  }
  // This kind of list rounds and clips by itself, without asking point by point.
  return new Uint8Array(new Uint8ClampedArray(from).buffer);
}

/** The lamps of the world seen from space: thick in towns, thinner along roads and coasts. Only where there is land (over 118). Towns are pairs of longitude and latitude. */
export function cityLights(land: Uint8Array, W: number, H: number, towns: number[]): Uint8Array {
  const g = new Float32Array(W * H), z = W / 4096, rnd = (() => { let k = 11; return () => (k = (k * 16807) % 2147483647) / 2147483647; })(), bell = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  /** One lamp, s points wide at full size. A lamp smaller than a point lights that point a little. */
  const dot = (a: number, b: number, s: number, l: number) => {
    const on = Math.max(0, Math.min(H - 1, b | 0)) * W + ((a | 0) + W) % W; if (land[on] <= 118) return; const e = s * z;
    for (let y = Math.max(0, Math.floor(b)); y < Math.min(H, b + e); y++) for (let x = Math.floor(a); x < a + e; x++) if (x >= 0 && x < W) g[y * W + x] += l * (Math.min(x + 1, a + e) - Math.max(x, a)) * (Math.min(y + 1, b + e) - Math.max(y, b));
  };
  const n = towns.length / 2, at = (i: number) => [(towns[i * 2] + 180) / 360 * W, (90 - towns[i * 2 + 1]) / 180 * H];
  for (let i = 0; i < n; i++) { const [a, b] = at(i); for (let k = 0; k < 420; k++) { const q = rnd() * 6.283, r = rnd() ** 3.2 * 46; dot(a + Math.cos(q) * r * 1.2 * z, b + Math.sin(q) * r * z, rnd() < 0.25 ? 2 : 1.2, 0.75 * (1 - r / 52) * rnd()); }
    // Roads and small towns towards the neighbours.
    for (let j = 0; j < n; j++) { const [e, f] = at(j), l = Math.hypot(e - a, f - b) / z; if (j === i || l > 190) continue; const bx = bell() * 26 * z, by = bell() * 26 * z; for (let k = 0; k < l * 0.55; k++) { const t = rnd(), s = Math.sin(t * Math.PI); dot(a + (e - a) * t + bx * s + bell() * 2.4 * z, b + (f - b) * t + by * s + bell() * 2.4 * z, 1.1, 0.4 * rnd() ** 2 + 0.05); } } }
  for (let k = 0; k < 26000; k++) { const [a, b] = at(rnd() * n | 0), t = rnd() < 0.3 ? 3 : 1, u = a + bell() * 150 * z, v = b + bell() * 120 * z; for (let q = 0; q < t; q++) dot(u + bell() * 3 * z, v + bell() * 3 * z, 1.1, rnd() ** 3 * 0.55 + 0.04); }
  for (let i = 0; i < g.length; i++) g[i] *= 255; return new Uint8Array(new Uint8ClampedArray(g).buffer);
}
