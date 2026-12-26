/** Builds each sound sample by sample from the layers a film mixer would stack. No recordings, no browser needed. */
export const RATE = 44100;
const TAU = Math.PI * 2;
type Rnd = () => number;
const seeded = (s: number): Rnd => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const exp = Math.exp;

class Mix {
  a: Float32Array;
  constructor(seconds: number, readonly r: Rnd) { this.a = new Float32Array(Math.ceil(seconds * RATE)); }
  n() { return this.r() * 2 - 1; }
  /** Noise through a filter that sweeps. mode 0 low, 1 band, 2 high. env gets seconds since the layer began. */
  noise(at: number, len: number, mode: 0 | 1 | 2, cut: (t: number) => number, res: number, env: (t: number) => number) {
    let lo = 0, bp = 0; const i0 = Math.floor(at * RATE), n = Math.min(this.a.length - i0, Math.floor(len * RATE));
    for (let i = 0; i < n; i++) { const t = i / RATE, f = 2 * Math.sin(Math.PI * Math.min(9000, Math.max(20, cut(t))) / RATE); let hi = 0; hi = this.n() - lo - res * bp; bp += f * hi; lo += f * bp; this.a[i0 + i] += (mode === 0 ? lo : mode === 1 ? bp * res : hi) * env(t); }
    return this;
  }
  tone(at: number, len: number, freq: (t: number) => number, env: (t: number) => number) { let p = 0; const i0 = Math.floor(at * RATE), n = Math.min(this.a.length - i0, Math.floor(len * RATE)); for (let i = 0; i < n; i++) { const t = i / RATE; p += freq(t) / RATE; this.a[i0 + i] += Math.sin(p * TAU) * env(t); } return this; }
  /** Pressure wave of a blast: instant jump, fast fall, then suction. */
  blast(at: number, width: number, gain: number) { const i0 = Math.floor(at * RATE), n = Math.min(this.a.length - i0, Math.floor(width * 5 * RATE)); for (let i = 0; i < n; i++) { const x = i / RATE / width; this.a[i0 + i] += (1 - x) * exp(-1.3 * x) * gain; } return this; }
  /** Metal parts knocking: noise tick plus a handful of ringing notes that are out of tune with each other. */
  clack(at: number, size: number, gain: number) {
    this.noise(at, 0.02, 1, () => 2600 / size, 0.8, t => exp(-t * 420) * gain * 2.4);
    for (const m of [1, 1.62, 2.31, 3.47, 4.83]) { const f = 760 / size * m * (0.96 + this.r() * 0.08), d = 62 + m * 46; this.tone(at, 0.09, () => f, t => exp(-t * d) * gain * 0.42 / m); }
    return this.tone(at, 0.05, t => 190 / size - t * 900, t => exp(-t * 95) * gain * 0.7);
  }
  scrape(at: number, len: number, f0: number, f1: number, gain: number) { return this.noise(at, len, 1, t => f0 + (f1 - f0) * t / len, 0.5, t => Math.sin(Math.PI * Math.min(1, t / len)) * gain * (0.7 + 0.3 * Math.sin(t * 900))); }
  /** The shot coming back from buildings. */
  city(from: number, gain: number, decay: number, bright: number) {
    for (const d of [0.075, 0.14, 0.225, 0.36, 0.52]) { const at = from + d * (0.85 + this.r() * 0.3); this.noise(at, 0.16, 0, t => bright * (1 - d) * exp(-t * 9) + 120, 1.1, t => Math.min(1, t * 220) * exp(-t * 26) * gain * (1 - d * 1.2)); }
    return this.noise(from + 0.02, this.a.length / RATE, 0, t => bright * 0.55 * exp(-t * 2.6) + 110, 1.2, t => Math.min(1, t * 22) * exp(-t * decay) * gain * 0.8);
  }
  /** Small random crackles: debris, wet flesh. */
  grit(at: number, len: number, count: number, f0: number, f1: number, gain: number) { for (let i = 0; i < count; i++) { const k = this.r() ** 1.6, f = f0 + (f1 - f0) * this.r(), d = 90 + this.r() * 260; this.noise(at + k * len, 0.05, 1, () => f, 0.45, t => exp(-t * d) * gain * (1 - k * 0.7) * (0.3 + this.r() * 0.02)); } return this; }
  /** A throat: rough buzzing pitch, breath, and two moving mouth shapes. */
  throat(at: number, len: number, pitch: (t: number) => number, f1: (t: number) => number, f2: (t: number) => number, rough: number, gain: number, env: (x: number) => number) {
    const i0 = Math.floor(at * RATE), n = Math.min(this.a.length - i0, Math.floor(len * RATE)); let p = 0, wob = 0, l1 = 0, b1 = 0, l2 = 0, b2 = 0, l3 = 0, b3 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / RATE; wob += (this.n() - wob) * 0.006; const f = pitch(t) * (1 + wob * rough * 2.6); p += f / RATE; const s = 2 * (p % 1) - 1, sub = 2 * (p * 0.5 % 1) - 1, x = s * 0.55 + sub * 0.55 * rough + this.n() * (0.18 + rough * 0.3), g = 1 - rough * 0.45 * (0.5 + 0.5 * Math.sin(p * TAU * 0.25));
      const k1 = 2 * Math.sin(Math.PI * f1(t) / RATE), k2 = 2 * Math.sin(Math.PI * f2(t) / RATE), k3 = 2 * Math.sin(Math.PI * 220 / RATE); let h = x - l1 - 0.22 * b1; b1 += k1 * h; l1 += k1 * b1; h = x - l2 - 0.18 * b2; b2 += k2 * h; l2 += k2 * b2; h = x - l3 - 0.9 * b3; b3 += k3 * h; l3 += k3 * b3;
      this.a[i0 + i] += (b1 * 0.55 + b2 * 0.34 + l3 * 0.6) * g * gain * env(t / len);
    }
    return this;
  }
  drive(k: number) { for (let i = 0; i < this.a.length; i++) this.a[i] = Math.tanh(this.a[i] * k); return this; }
  done(level = 0.96) { let hp = 0, prev = 0, m = 0; const a = this.a, fade = Math.min(a.length, RATE * 0.06); for (let i = 0; i < a.length; i++) { const v = a[i]; hp = 0.9985 * (hp + v - prev); prev = v; a[i] = hp * Math.min(1, (a.length - 1 - i) / fade); m = Math.max(m, Math.abs(a[i])); } for (let i = 0; i < a.length; i++) a[i] *= level / (m || 1); return a; }
}

const shot = (m: Mix, o: { width: number; body: number; cut: number; sub: number; tail: number; decay: number; bright: number; drive: number }) => {
  const v = 0.92 + m.r() * 0.16;
  m.noise(0, 0.012, 2, () => 2600, 0.7, t => exp(-t * 520) * 1.5).blast(0, o.width * v, 1.7);
  m.noise(0, o.body * 5, 0, t => o.cut * v * exp(-t * 17) + 190, 0.75, t => exp(-t / o.body) * 1.6);
  m.noise(0.002, o.body * 3, 1, t => 1500 * v * exp(-t * 8) + 300, 0.5, t => exp(-t / (o.body * 0.55)) * 0.9);
  m.tone(0.001, 0.6, t => o.sub * v * (0.42 + 0.58 * exp(-t * 26)), t => Math.min(1, t * 900) * exp(-t * 9) * 1.1).drive(o.drive);
  return m.city(0.012, o.tail, o.decay, o.bright);
};
const boom = (m: Mix, big: number) => {
  const low = 0.72 + m.r() * 0.56, fast = 0.7 + m.r() * 0.7;
  m.blast(0, 0.011 * big, 1.6).noise(0, 0.03, 2, () => 1800, 0.8, t => exp(-t * 170));
  m.noise(0, 1.6, 0, t => 3800 * exp(-t * 7) + 130, 0.9, t => exp(-t * 4.6 / big) * 1.7); m.tone(0, 1.8, t => (34 + 62 * exp(-t * 9 * fast)) * low, t => exp(-t * 3.4 / big) * 1.25).drive(1.9);
  m.noise(0.06, m.a.length / RATE, 0, t => 420 * exp(-t * 0.9) + 60, 1, t => Math.min(1, t * 9) * exp(-t * 1.7 / big) * 0.75 * (0.75 + 0.25 * Math.sin(t * 23 + Math.sin(t * 9) * 3)));
  return m.grit(0.12, 1.5 * big, 46, 700, 5200, 0.7);
};

interface Entry { takes: number; seconds: number; make(m: Mix, take: number): Mix }
const def = (takes: number, seconds: number, make: Entry['make']): Entry => ({ takes, seconds, make });
export const BANK = {
  shotgun: def(4, 1.9, m => shot(m, { width: 0.0062, body: 0.075, cut: 8200, sub: 125, tail: 0.5, decay: 4.2, bright: 3000, drive: 1.8 })),
  minigun: def(6, 0.75, m => shot(m, { width: 0.0027, body: 0.027, cut: 9000, sub: 170, tail: 0.2, decay: 8, bright: 2600, drive: 1.6 })),
  sniper: def(3, 3, m => shot(m, { width: 0.0078, body: 0.1, cut: 9000, sub: 98, tail: 0.72, decay: 2.3, bright: 3600, drive: 2.3 }).noise(0.0008, 0.09, 2, () => 3400, 0.6, t => exp(-t * 60) * 0.6)),
  pump: def(3, 0.5, m => m.scrape(0, 0.09, 1300, 2300, 0.55).clack(0.085, 1.25, 1).scrape(0.19, 0.08, 2500, 1500, 0.5).clack(0.265, 1.05, 1.25).clack(0.281, 0.7, 0.5)),
  bolt: def(2, 0.75, m => m.clack(0, 0.85, 0.7).scrape(0.03, 0.12, 1800, 3000, 0.45).clack(0.15, 1, 0.9).scrape(0.34, 0.12, 3000, 1700, 0.45).clack(0.46, 0.9, 1.1).clack(0.53, 0.75, 0.6)),
  magOut: def(2, 0.4, m => m.clack(0, 0.8, 0.6).scrape(0.03, 0.14, 1900, 900, 0.55).clack(0.17, 1.5, 0.7)),
  magIn: def(2, 0.5, m => m.scrape(0, 0.1, 900, 1700, 0.5).clack(0.1, 1.55, 1.2).clack(0.13, 0.8, 0.5).clack(0.3, 1, 1).clack(0.33, 0.7, 0.4)),
  draw: def(2, 0.35, m => m.noise(0, 0.2, 1, t => 900 + t * 3000, 0.7, t => Math.sin(Math.PI * Math.min(1, t / 0.2)) * 0.5).clack(0.13, 1.1, 0.7)),
  casing: def(5, 0.5, m => { let at = 0; for (let i = 0; i < 4; i++) { const f = 3300 + m.r() * 1500; for (const k of [1, 1.71, 2.4]) m.tone(at, 0.1, () => f * k, t => exp(-t * 58 * k) * 0.55 ** i / k); at += 0.13 * 0.68 ** i; } return m; }),
  flesh: def(6, 0.36, m => m.tone(0, 0.16, t => 150 - t * 480, t => Math.min(1, t * 700) * exp(-t * 32)).noise(0, 0.2, 0, t => 2400 * exp(-t * 26) + 220, 0.7, t => exp(-t * 30) * 1.3).grit(0.006, 0.17, 20, 380, 1900, 1.5).drive(1.5)),
  armor: def(4, 0.4, m => m.clack(0, 0.62, 1).noise(0, 0.05, 1, () => 3600, 0.5, t => exp(-t * 130)).grit(0.004, 0.1, 8, 1800, 5200, 0.8)),
  gore: def(4, 0.95, m => m.blast(0, 0.007, 0.9).tone(0, 0.3, t => 42 + 85 * exp(-t * 20), t => exp(-t * 14) * 1.3).noise(0, 0.4, 0, t => 3000 * exp(-t * 15) + 240, 0.6, t => exp(-t * 12) * 1.5).grit(0.01, 0.62, 58, 260, 2100, 1.7).drive(1.6)),
  growl: def(4, 1.1, (m, k) => { const f = 62 + k * 9; return m.throat(0, 1.08, t => f * (1.25 - 0.5 * t), t => 430 - t * 170, t => 1050 - t * 300, 0.95, 1.6, x => Math.min(1, x * 9) * (1 - x) ** 1.3).drive(1.8); }),
  squeal: def(4, 0.7, (m, k) => { const f = 210 + k * 40; return m.throat(0, 0.68, t => f * (1 + 1.5 * exp(-((t - 0.09) ** 2) * 160)) * (1 - t * 0.55), t => 900 + 700 * exp(-t * 9), t => 2300 - t * 1100, 0.75, 1.4, x => Math.min(1, x * 16) * (1 - x) ** 1.6).drive(1.6); }),
  shriek: def(3, 1.7, (m, k) => { const f = 480 + k * 60; for (const d of [1, 1.066, 0.5]) m.throat(0, 1.68, t => f * d * (0.75 + 0.55 * Math.min(1, t * 6)) * (1 + 0.05 * Math.sin(t * 41)) * (1 - t * 0.13), t => 1250 + 350 * Math.sin(t * 11), () => 3100, 0.6, 1, x => Math.min(1, x * 12) * (1 - x) ** 0.8); return m.drive(1.5); }),
  roar: def(3, 2.9, (m, k) => { const f = 44 + k * 5; for (const d of [1, 1.49, 2.02]) m.throat(0, 2.85, t => f * d * (1 + 0.55 * Math.sin(Math.min(1, t / 1.6) * Math.PI)), t => 300 + 480 * Math.sin(Math.min(1, t / 1.9) * Math.PI), t => 900 + 500 * Math.sin(Math.min(1, t / 1.9) * Math.PI), 0.9, 1.1, x => Math.min(1, x * 7) * (1 - x) ** 0.9); return m.tone(0, 2.6, () => 38, t => Math.min(1, t * 4) * exp(-t * 1.4) * 0.6).drive(1.9); }),
  explosion: def(4, 3.2, m => boom(m, 1)),
  collapse: def(2, 4.6, m => { boom(m, 1.35); return m.noise(0.4, 4, 0, t => 240 + 200 * Math.sin(t * 5), 0.8, t => Math.min(1, t * 2) * exp(-t * 1.1) * 0.8).grit(0.5, 3, 70, 300, 3200, 0.9); }),
  impact: def(2, 3.6, m => m.blast(0, 0.02, 1.4).tone(0, 3.4, t => 27 + 58 * exp(-t * 6), t => exp(-t * 1.5) * 1.8).noise(0, 1.2, 0, t => 1900 * exp(-t * 9) + 80, 0.9, t => exp(-t * 5) * 1.2).drive(2.1).noise(0.05, 3.4, 0, t => 520 * exp(-t * 1.2) + 60, 1, t => exp(-t * 1.5) * 0.4)),
  beam: def(3, 1.3, m => { for (const d of [1, 1.013, 0.503]) m.tone(0, 1.2, t => (260 + 2300 * exp(-t * 13)) * d + 60 * Math.sin(t * 310), t => Math.min(1, t * 300) * exp(-t * 3.6) * 0.5); return m.noise(0, 1.2, 1, t => 900 + 3600 * exp(-t * 6), 0.4, t => exp(-t * 4) * 0.7).drive(2.6); }),
  // The armoury. A thump and a motor; a live wire; wet fire; metal at impossible speed; air sucked out of the world.
  launch: def(3, 2.4, m => m.blast(0, 0.012, 1).noise(0, 0.05, 2, () => 1900, 0.7, t => exp(-t * 110) * 0.8).tone(0, 0.5, t => 44 + 95 * exp(-t * 15), t => exp(-t * 11) * 0.8).drive(1.5).noise(0.03, 2.2, 1, t => 1700 * exp(-t * 1.5) + 260, 0.55, t => Math.min(1, t * 14) * exp(-t * 1.9) * 2.6 * (0.75 + 0.25 * Math.sin(t * 190 + 3 * Math.sin(t * 61)))).noise(0.05, 2.2, 0, t => 620 * exp(-t * 1.6) + 90, 0.9, t => Math.min(1, t * 11) * exp(-t * 1.8) * 2.4).drive(1.25)),
  zap: def(6, 0.36, (m, k) => { const f = 96 + k * 9, gate = (t: number) => (Math.sin(t * f * TAU) > -0.2 ? 1 : 0.12); return m.noise(0, 0.32, 2, () => 2900, 0.6, t => gate(t) * exp(-t * 9) * 0.7).noise(0, 0.32, 1, t => 1500 + 900 * Math.sin(t * 60 + k), 0.4, t => gate(t + 0.002) * exp(-t * 10) * 0.9).tone(0, 0.3, () => f, t => exp(-t * 9) * 0.6).tone(0, 0.3, () => f * 2.01, t => exp(-t * 11) * 0.35).grit(0, 0.26, 26, 2500, 7600, 1.9).drive(2.2); }),
  pulse: def(4, 0.6, m => { const v = 0.92 + m.r() * 0.16; return m.tone(0, 0.4, t => (190 + 1500 * exp(-t * 24)) * v * (1 + 0.05 * Math.sin(t * 280)), t => Math.min(1, t * 700) * exp(-t * 12)).tone(0, 0.4, t => (95 + 420 * exp(-t * 20)) * v, t => exp(-t * 11) * 0.9).noise(0, 0.3, 1, t => 2600 * exp(-t * 13) + 320, 0.35, t => exp(-t * 15) * 0.8).drive(1.7).noise(0.03, 0.5, 0, () => 900, 1, t => exp(-t * 9) * 0.2); }),
  sizzle: def(4, 1.1, m => m.blast(0, 0.005, 0.8).tone(0, 0.3, t => 60 + 120 * exp(-t * 22), t => exp(-t * 15) * 1.1).noise(0, 0.25, 0, t => 2600 * exp(-t * 18) + 200, 0.6, t => exp(-t * 17) * 1.3).drive(1.5).noise(0.02, 1, 2, () => 4300, 0.8, t => Math.min(1, t * 30) * exp(-t * 4.6) * 0.34 * (0.6 + 0.4 * Math.sin(t * 77 + 5 * Math.sin(t * 23)))).grit(0.03, 0.9, 44, 2400, 7000, 0.7)),
  rail: def(3, 3.8, m => { m.noise(0, 0.02, 2, () => 3200, 0.6, t => exp(-t * 260) * 2).blast(0, 0.008, 2).noise(0, 0.5, 0, t => 9000 * exp(-t * 15) + 160, 0.7, t => exp(-t * 11) * 1.6).tone(0, 1, t => 30 + 105 * exp(-t * 12), t => exp(-t * 5.5) * 1.4).tone(0, 0.5, t => 300 + 3600 * exp(-t * 26), t => exp(-t * 13) * 0.6).drive(2.4); for (const [k, f] of [410, 633, 1013, 1710, 2590].entries()) m.tone(0.004, 1.6, () => f, t => exp(-t * (2.2 + k * 0.9)) * 0.3); return m.noise(0.02, 3.4, 0, t => 1500 * exp(-t * 1.3) + 120, 0.8, t => Math.min(1, t * 9) * exp(-t * 1.05) * 1.6).city(0.015, 1.7, 1.7, 3400); }),
  hollow: def(2, 2, m => m.noise(0, 1.5, 1, t => 260 + 2300 * (t / 1.5) ** 2.4, 0.3, t => (t / 1.5) ** 3 * 4.5).noise(0, 1.5, 0, t => 160 + 700 * (t / 1.5) ** 2, 0.8, t => (t / 1.5) ** 2 * 2.8).tone(0, 1.95, t => 30 + 34 * (t / 1.95) ** 2, t => Math.min(1, t * 1.4) * Math.min(1, (1.95 - t) * 4) * 0.8).drive(1.6)),
  hurt: def(3, 0.5, m => m.blast(0, 0.012, 1.2).tone(0, 0.4, t => 48 + 75 * exp(-t * 16), t => exp(-t * 11) * 1.3).noise(0, 0.25, 0, t => 1500 * exp(-t * 18) + 160, 0.8, t => exp(-t * 19)).drive(1.6)),
  heart: def(1, 0.6, m => m.tone(0, 0.2, t => 34 + 34 * exp(-t * 24), t => Math.min(1, t * 90) * exp(-t * 19)).tone(0.2, 0.3, t => 30 + 28 * exp(-t * 24), t => Math.min(1, t * 90) * exp(-t * 17) * 0.75).noise(0, 0.1, 0, () => 140, 0.9, t => Math.min(1, t * 90) * exp(-t * 40) * 0.5)),
  drum: def(3, 1.6, m => m.blast(0, 0.006, 0.7).tone(0, 1.5, t => 47 + 52 * exp(-t * 22), t => exp(-t * 4.6) * 1.5).tone(0, 0.5, t => 118 - t * 60, t => exp(-t * 11) * 0.55).noise(0, 0.2, 0, t => 2300 * exp(-t * 34) + 180, 0.8, t => exp(-t * 26)).drive(1.5).noise(0.02, 1.5, 0, () => 420, 1.1, t => exp(-t * 4) * 0.22)),
  thunder: def(2, 5, m => { for (let i = 0; i < 7; i++) { const at = m.r() * 0.7, g = 0.4 + m.r() * 0.9; m.noise(at, 0.5, 0, t => 1400 * exp(-t * 11) + 90, 0.9, t => exp(-t * 8) * g); } return m.noise(0.1, 4.8, 0, t => 190 + 90 * Math.sin(t * 3.1), 0.9, t => Math.min(1, t * 3) * exp(-t * 0.85) * (0.7 + 0.3 * Math.sin(t * 13 + 2 * Math.sin(t * 5)))).drive(1.3); }),
  // The stolen ship. Its lance: a whip of light with weight behind it. Your own breath inside a helmet. Glass that would rather not.
  lance: def(5, 0.42, m => { const v = 0.92 + m.r() * 0.16; return m.noise(0, 0.012, 2, () => 3000, 0.6, t => exp(-t * 420) * 1.3).blast(0, 0.0026 * v, 1.5).noise(0, 0.12, 0, t => 7600 * v * exp(-t * 34) + 240, 0.7, t => exp(-t * 34) * 1.5).tone(0, 0.2, t => (150 + 2600 * exp(-t * 62)) * v, t => exp(-t * 25) * 0.85).tone(0, 0.24, t => (58 + 130 * exp(-t * 32)) * v, t => exp(-t * 17) * 1.2).drive(2.2).noise(0.015, 0.38, 1, t => 1500 * exp(-t * 9) + 260, 0.5, t => Math.min(1, t * 90) * exp(-t * 15) * 0.35); }),
  breath: def(4, 1.9, (m, k) => { const out = k % 2, len = out ? 1.7 : 1.15, f = out ? 620 : 1050; return m.noise(0.01, len, 1, t => f + (out ? -190 : 420) * t / len + 60 * Math.sin(t * 9), 0.5, t => Math.sin(Math.PI * Math.min(1, t / len) ** (out ? 0.55 : 0.85)) ** 1.6).noise(0.01, len, 1, () => 2500 - out * 700, 0.6, t => Math.sin(Math.PI * Math.min(1, t / len)) ** 2 * 0.35).noise(0.01, len, 2, () => 4200, 0.8, t => Math.sin(Math.PI * Math.min(1, t / len)) ** 2 * 0.07); }),
  creak: def(4, 1.1, m => { let at = 0; for (let i = 0; i < 16; i++) { const f = 240 + m.r() * 190; for (const k of [1, 2.76, 5.4]) m.tone(at, 0.09, t => f * k * (1 + t * 0.6), t => exp(-t * (46 + k * 16)) * (0.35 + m.r() * 0.02) / k); m.noise(at, 0.012, 1, () => 3300, 0.5, t => exp(-t * 380) * 0.5); at += 0.02 + m.r() * 0.07 * (1 + i * 0.12); if (at > 0.95) break; } return m.drive(1.3); }),
  // The giant. A foot the size of a house, and every window in the street answering. A voice from under the ground. Eyes that heat up, then burn. A claw on its way down. An eye as big as a car, gone.
  tread: def(3, 3.4, m => m.blast(0, 0.034, 1.5).tone(0, 3, t => 21 + 36 * exp(-t * 7), t => exp(-t * 1.7) * 2).noise(0, 1.4, 0, t => 900 * exp(-t * 8) + 55, 0.9, t => exp(-t * 4.4) * 1.3).drive(1.8).noise(0.1, 3.2, 0, t => 130 + 60 * Math.sin(t * 11), 0.9, t => Math.min(1, t * 6) * exp(-t * 1.2) * 0.5).grit(0.12, 2.2, 46, 1900, 6400, 0.16)),
  titan: def(2, 5.4, (m, k) => {
    const f = 25 + k * 4, arc = (t: number) => Math.sin(Math.min(1, t / 3.4) * Math.PI); for (const [d, g] of [[1, 1.1], [1.5, 0.8], [2.03, 0.8], [3.11, 0.4]]) m.throat(0, 5.3, t => f * d * (0.85 + 0.6 * arc(t)) * (1 + 0.03 * Math.sin(t * 27)), t => 210 + 420 * arc(t), t => 700 + 620 * arc(t), 0.95, g, x => Math.min(1, x * 9) * (1 - x) ** 0.8);
    m.throat(0.35, 3.4, t => f * 9.4 * (0.8 + 0.35 * Math.min(1, t * 2)) * (1 - t * 0.06) * (1 + 0.06 * Math.sin(t * 34)), t => 1100 + 300 * Math.sin(t * 9), () => 2500, 0.85, 0.24, x => Math.min(1, x * 5) * (1 - x)); return m.tone(0, 5, t => 27 + 9 * arc(t), t => Math.min(1, t * 3) * exp(-t * 0.6) * 0.8).noise(0.1, 5, 0, t => 300 + 900 * arc(t), 0.9, t => Math.min(1, t * 2) * exp(-t * 0.7) * 0.4).drive(2);
  }),
  stare: def(2, 1.19, (m, k) => { const f = 70 + k * 6, off = (t: number) => Math.min(1, Math.max(0, (1.14 - t) * 25)); for (const d of [1, 1.51, 2.03, 4.07]) m.tone(0, 1.15, t => f * d * 2 ** (2.6 * (t / 1.15) ** 1.6) * (1 + 0.012 * Math.sin(t * 160)), t => off(t) * (0.05 + (t / 1.15) ** 2.2) * 0.5 / Math.sqrt(d)); return m.noise(0, 1.15, 1, t => 400 + 4200 * (t / 1.15) ** 2, 0.35, t => off(t) * (t / 1.15) ** 3 * 0.9).throat(0, 1.15, t => 38 + 30 * t, t => 300 + 500 * t, t => 900 + 900 * t, 0.9, 0.7, x => off(x * 1.15) * (0.1 + x * x)).drive(1.8); }),
  sear: def(2, 1.9, (m, k) => { m.blast(0, 0.016, 1.4).noise(0, 0.04, 2, () => 2400, 0.7, t => exp(-t * 130)); const on = (t: number) => Math.min(1, t * 60) * (t < 1.1 ? 1 : exp(-(t - 1.1) * 7)); for (const d of [1, 1.007, 0.5, 2.01]) m.tone(0, 1.85, t => (118 + k * 9) * d * (1 + 0.02 * Math.sin(t * 230)), t => on(t) * 0.42); return m.noise(0, 1.85, 0, t => 2600 + 900 * Math.sin(t * 47 + 4 * Math.sin(t * 13)), 0.7, t => on(t) * 0.95).drive(2.4).grit(0.05, 1.5, 90, 1600, 6800, 0.8).noise(0.9, 1, 2, () => 4000, 0.8, t => Math.min(1, t * 6) * exp(-t * 5) * 0.25); }),
  swing: def(3, 1.14, m => { const v = 0.9 + m.r() * 0.2, off = (t: number) => Math.min(1, Math.max(0, (1.09 - t) * 14)); return m.noise(0, 1.1, 1, t => (150 + 1500 * (t / 1.1) ** 2.6) * v, 0.45, t => off(t) * (t / 1.1) ** 2.4 * 2.6 * (0.8 + 0.2 * Math.sin(t * 71))).noise(0, 1.1, 0, t => 90 + 260 * (t / 1.1) ** 2, 0.8, t => off(t) * (t / 1.1) ** 1.8 * 1.8).drive(1.3); }),
  burst: def(3, 1.9, m => m.blast(0, 0.018, 1.6).tone(0, 0.7, t => 34 + 130 * exp(-t * 17), t => exp(-t * 6.5) * 1.5).noise(0, 0.6, 0, t => 4200 * exp(-t * 13) + 230, 0.6, t => exp(-t * 8) * 1.7).drive(1.8).grit(0.03, 1.5, 130, 220, 1700, 1.9).noise(0.12, 1.6, 0, t => 520 + 260 * Math.sin(t * 31 + 5 * Math.sin(t * 7)), 0.5, t => Math.min(1, t * 9) * exp(-t * 3) * 0.9).drive(1.2)),
} satisfies Record<string, Entry>;
export type SoundId = keyof typeof BANK;
export function render(id: SoundId, take: number): Float32Array {
  let h = 7 + take * 7919; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; const rnd = seeded(h); for (let i = 0; i < 8; i++) rnd();
  const e: Entry = BANK[id]; return e.make(new Mix(e.seconds, rnd), take).done();
}
