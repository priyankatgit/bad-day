/** The film's instruments, built from nothing: every organ pipe, bowed string, voice and hammer. Held notes loop without a seam. */
export type Voice = 'flute' | 'full' | 'pedal' | 'strings' | 'choir' | 'piano';
export interface Take { rate: number; left: Float32Array; right: Float32Array; loop: [number, number] | null }
const steps = (from: number, to: number, by: number) => { const l: number[] = []; for (let n = from; n <= to; n += by) l.push(n); return l; };
/** The notes each instrument is recorded at. Others are the nearest one, moved a little. */
export const ZONES: Record<Voice, number[]> = { flute: steps(48, 96, 4), full: steps(40, 88, 4), pedal: steps(16, 48, 4), strings: steps(28, 92, 4), choir: steps(45, 85, 4), piano: steps(28, 92, 4) };

const TAU = Math.PI * 2, hz = (n: number) => 440 * 2 ** ((n - 69) / 12), smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Adds one pure tone, speaking over `up` seconds. */
function pure(out: Float32Array, rate: number, f: number, gain: number, phase: number, up: number, late = 0): void {
  const w = TAU * f / rate, c = Math.cos(w), s = Math.sin(w), on = Math.floor(late * rate), len = Math.max(1, up * rate); let x = Math.cos(phase + w * on), y = Math.sin(phase + w * on);
  for (let i = on; i < out.length; i++) { const k = i - on; out[i] += y * gain * (k < len ? smooth(k / len) : 1); const nx = x * c - y * s; y = x * s + y * c; x = nx; }
}
/** Noise through a narrow window of pitch. As a ring it repeats exactly every `n` samples. */
function breath(r: () => number, rate: number, n: number, f: number, width: number, ring: boolean): Float32Array {
  const raw = new Float32Array(n), out = new Float32Array(n); for (let i = 0; i < n; i++) raw[i] = r() * 2 - 1;
  const w = TAU * Math.min(f, rate * 0.45) / rate, q = Math.exp(-Math.PI * width / rate), a = 2 * q * Math.cos(w), b = -q * q; let y1 = 0, y2 = 0, m = 0;
  for (let pass = ring ? 0 : 1; pass < 2; pass++) for (let i = 0; i < n; i++) { const y = raw[i] + a * y1 + b * y2; y2 = y1; y1 = y; out[i] = y; }
  for (let i = 0; i < n; i++) m += out[i] * out[i]; m = 1 / Math.sqrt(m / n || 1); for (let i = 0; i < n; i++) out[i] *= m; return out;
}
/** Sets the loudness of the held part, and rounds off anything above it. */
function level(d: Float32Array, a: number, b: number, want: number): void { let q = 0; for (let i = a; i < b; i++) q += d[i] * d[i]; const g = want / Math.sqrt(q / (b - a) || 1); for (let i = 0; i < d.length; i++) { const x = d[i] * g; d[i] = Math.abs(x) < 0.7 ? x : Math.sign(x) * (0.7 + 0.28 * Math.tanh((Math.abs(x) - 0.7) / 0.28)); } }

/** Ranks of pipes: pitch against the key, loudness, how fast the overtones fall, how many, how loud the even ones are. */
const RANKS: Record<'flute' | 'full' | 'pedal', [number, number, number, number, number][]> = {
  flute: [[1, 1, 2.3, 7, 0.3], [2, 0.26, 2.5, 4, 0.5], [1, 0.4, 2.6, 4, 0.3]],
  full: [[0.5, 0.5, 1.7, 12, 0.8], [1, 1, 1.35, 18, 0.95], [1, 0.55, 1.2, 18, 0.9], [2, 0.6, 1.4, 12, 0.95], [3, 0.26, 1.5, 7, 0.9], [4, 0.36, 1.45, 7, 0.95], [6, 0.17, 1.5, 4, 0.9], [8, 0.17, 1.6, 3, 0.9], [1, 0.3, 0.75, 22, 1]],
  pedal: [[1, 1, 1.5, 14, 0.9], [0.5, 0.9, 1.9, 8, 0.8], [2, 0.5, 1.5, 9, 0.9], [4, 0.2, 1.6, 6, 0.9], [1, 0.4, 1.1, 16, 1]],
};
const WANT: Record<Voice, number> = { flute: 0.17, full: 0.17, pedal: 0.2, strings: 0.17, choir: 0.17, piano: 0.2 };

/** Overtones of a voice or a bowed string, shaped by the body around it. */
const vowel = (f: number) => 0.08 + [[430, 1, 110], [820, 0.55, 150], [2550, 0.16, 260], [3300, 0.1, 320]].reduce((s, [at, g, w]) => s + g * Math.exp(-(((f - at) / w) ** 2) / 2), 0);
const body = (f: number) => (0.55 + [[290, 0.7, 90], [460, 0.6, 120], [1150, 0.5, 350], [2700, 0.6, 700]].reduce((s, [at, g, w]) => s + g * Math.exp(-(((f - at) / w) ** 2) / 2), 0)) * (f < 110 ? 0.75 : 1);
const SIZE = 2048;
function shape(f0: number, rate: number, sung: boolean, r: () => number): Float32Array {
  const t = new Float32Array(SIZE + 1), most = Math.min(44, Math.floor(rate * 0.42 / f0)); for (let h = 1; h <= most; h++) { const a = sung ? vowel(h * f0) * h ** -0.55 : body(h * f0) * h ** -1.12, p = sung ? r() * TAU : r() * 0.9; for (let i = 0; i <= SIZE; i++) t[i] += a * Math.sin(TAU * h * i / SIZE + p); } return t;
}

function side(voice: Voice, n: number, seed: number): { rate: number; data: Float32Array; loop: [number, number] | null } {
  const r = dice(seed * 7919 + n * 131 + voice.length * 17 + voice.charCodeAt(0)); for (let i = 0; i < 6; i++) r(); const f0 = hz(n);
  if (voice === 'piano') {
    const rate = 32000, T = 5.2, d = new Float32Array(Math.floor(T * rate)), hold = 6.5 * 2 ** (-(n - 40) / 24), stiff = 0.00035 * 2 ** ((n - 60) / 18);
    // Two strings to each key, a felt hammer, and overtones that die first.
    for (const cents of [-0.8, 0.9]) for (let h = 1; h <= 20; h++) { const f = f0 * 2 ** (cents / 1200) * h * Math.sqrt((1 + stiff * h * h) / (1 + stiff)); if (f > rate * 0.42) break; const a = h ** -1.25 * Math.exp(-f / 2100) * (0.25 + Math.abs(Math.sin(Math.PI * h / 7.5))), k = (1 + 0.42 * h) / hold, w = TAU * f / rate, p = r() * TAU; const c = Math.cos(w), s = Math.sin(w); let x = Math.cos(p), y = Math.sin(p), slow = 1, fast = 1; const ks = Math.exp(-k / rate), kf = Math.exp(-k * 5.5 / rate); for (let i = 0; i < d.length; i++) { d[i] += y * a * (0.55 * slow + 0.45 * fast); slow *= ks; fast *= kf; const nx = x * c - y * s; y = x * s + y * c; x = nx; } }
    let top = 0; for (const x of d) top = Math.max(top, Math.abs(x)); const thud = breath(r, rate, 6000, 170, 160, false), felt = breath(r, rate, 6000, 1300, 900, false);
    for (let i = 0; i < d.length; i++) { const t = i / rate; d[i] = (d[i] / top) * 0.34 * smooth(t / 0.006) * smooth((T - t) / 1.2) + (i < 6000 ? (thud[i] * 0.03 * Math.exp(-t * 34) + felt[i] * 0.011 * Math.exp(-t * 60)) * smooth((6000 - i) / 900) : 0); }
    return { rate, data: d, loop: null };
  }
  const rate = voice === 'pedal' ? 16000 : 32000, start = voice === 'pedal' ? 0.9 : 0.6;
  // The loop holds a whole number of waves, and every slow beating inside it also closes on itself.
  const waves = Math.round(f0 * 2.6 / 2) * 2, N = Math.round(waves / f0 * rate), f = waves * rate / N, tick = rate / N, a = Math.floor(start * rate), d = new Float32Array(a + N);
  if (voice === 'flute' || voice === 'full' || voice === 'pedal') {
    const speak = 0.03 + 5 / f0;
    RANKS[voice].forEach(([pitch, gain, fall, most, even], k) => {
      const drift = k ? Math.round((r() - 0.5) * (voice === 'flute' ? 2.4 : 5)) * tick : 0, g = gain * (0.85 + r() * 0.3);
      for (let h = 1; h <= most; h++) { const fh = f * pitch * h + drift * Math.min(h, 3); if (fh > rate * 0.44) break; pure(d, rate, fh, g * h ** -fall * (h % 2 ? 1 : even), r() * TAU, Math.min(start * 0.7, speak * (h === 1 ? 1.3 : 0.75)), r() * 0.012); }
    });
    level(d, a, a + N, WANT[voice]);
    // The pipe spits as it starts to speak, and the wind never quite stops.
    const n1 = Math.floor(rate * 0.16), spit = breath(r, rate, n1, f0 * 3, f0 * 0.6 + 60, false), wind = breath(r, rate, N, Math.min(4200, 900 + f0 * 2.4), 1500, true), chiff = voice === 'flute' ? 0.05 : 0.022, air = voice === 'flute' ? 0.0055 : 0.0035;
    for (let i = 0; i < n1; i++) { const t = i / rate; d[i] += spit[i] * chiff * smooth(t / 0.008) * Math.exp(-t * 30) * smooth((n1 - i) / 600); }
    for (let i = 0; i < d.length; i++) d[i] += wind[(i - a + N) % N] * air * smooth(i / rate / 0.05);
  } else {
    const sung = voice === 'choir', people = sung ? 6 : 7;
    for (let p = 0; p < people; p++) {
      const t = shape(f, rate, sung, r), off = Math.round((r() - 0.5) * 2 * f0 * (sung ? 0.0042 : 0.0034) / tick) * tick, wob = Math.max(1, Math.round((sung ? 4.7 + r() * 1.1 : 4.9 + r() * 1.3) / tick)) * tick, depth = f0 * (sung ? 0.0075 : 0.0032) * (0.6 + r() * 0.7) / wob, p0 = r(), p1 = r() * TAU, on = r() * 0.12, sway = tick * (1 + Math.floor(r() * 3)), p2 = r() * TAU;
      for (let i = 0; i < d.length; i++) { const s = (i - a) / rate; let x = (f + off) * s + p0 + depth / TAU * Math.sin(TAU * wob * s + p1) * TAU / 6.2832; x -= Math.floor(x); const q = x * SIZE, j = q | 0; d[i] += (t[j] + (t[j + 1] - t[j]) * (q - j)) * (0.86 + 0.14 * Math.sin(TAU * sway * s + p2)) * smooth((i / rate - on) / (sung ? 0.4 : 0.28)); }
    }
    level(d, a, a + N, WANT[voice]); const hair = breath(r, rate, N, sung ? 2600 : 3400, sung ? 1400 : 2200, true), slow = breath(r, rate, N, 3, 4, true);
    for (let i = 0; i < d.length; i++) { const j = (i - a + N) % N; d[i] += hair[j] * (sung ? 0.006 : 0.0042) * (1 + 0.3 * Math.max(-2, Math.min(2, slow[j]))) * smooth(i / rate / 0.3); }
  }
  return { rate, data: d, loop: [a, a + N] };
}
/** One note of one instrument, left and right played by different pipes, players or singers. */
export function take(voice: Voice, n: number): Take { const l = side(voice, n, 1), r = side(voice, n, 2); return { rate: l.rate, left: l.data, right: r.data, loop: l.loop }; }

/** The clock's escapement: two small clicks of brass in a wooden case. */
export function clockTick(k: number): Float32Array {
  const rate = 32000, d = new Float32Array(Math.floor(rate * 0.3)), r = dice(k * 97 + 5), low = k % 2 ? 0.84 : 1;
  for (const [at, g] of [[0, 0.5], [0.011 + r() * 0.002, 1]]) {
    const o = Math.floor(at * rate); for (const [f, a, k1] of [[2350, 0.5, 110], [3720, 0.42, 150], [5900, 0.25, 230], [940, 0.4, 80], [410, 0.5, 52]]) { const w = TAU * f * low * (1 + (r() - 0.5) * 0.02) / rate, p = r() * TAU; for (let i = o; i < d.length; i++) { const t = (i - o) / rate; d[i] += Math.sin(w * (i - o) + p) * a * g * Math.exp(-t * k1) * smooth(t / 0.0006); } }
    for (let i = o; i < Math.min(d.length, o + 90); i++) d[i] += (r() * 2 - 1) * g * 0.6 * (1 - (i - o) / 90);
  }
  let top = 0; for (const x of d) top = Math.max(top, Math.abs(x)); for (let i = 0; i < d.length; i++) d[i] *= 0.8 / top * smooth((d.length - i) / 1200); return d;
}

/** A stone cathedral: a few early walls, then a long dark tail where the bright part dies first. */
export function hall(rate: number, seconds = 5.6): [Float32Array, Float32Array] {
  const make = (seed: number) => {
    const r = dice(seed), n = Math.floor(rate * seconds), d = new Float32Array(n), pre = Math.floor(rate * 0.032); let lo = 0, mid = 0; const kl = 1 - Math.exp(-TAU * 320 / rate), km = 1 - Math.exp(-TAU * 2400 / rate);
    const dl = Math.exp(-6.9 / (5.4 * rate)), dm = Math.exp(-6.9 / (3.9 * rate)), dh = Math.exp(-6.9 / (1.5 * rate)); let gl = 1, gm = 1, gh = 1;
    for (let i = pre; i < n; i++) { const x = r() * 2 - 1; lo += (x - lo) * kl; mid += (x - mid) * km; gl *= dl; gm *= dm; gh *= dh; d[i] = (lo * 2.6 * gl + (mid - lo) * gm + (x - mid) * 0.32 * gh) * smooth((i - pre) / (rate * 0.07)) * smooth((n - i) / (rate * 0.6)); }
    for (let k = 0; k < 14; k++) { const at = Math.floor(rate * (0.011 + 0.011 * k * (0.8 + r() * 0.5))), g = 1.5 * 0.86 ** k * (r() < 0.5 ? -1 : 1); for (let i = 0; i < 40; i++) d[at + i] += g * Math.exp(-i / 9) * (r() * 0.6 + 0.4); } return d;
  };
  return [make(11), make(23)];
}
