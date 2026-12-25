import type { Cue } from '../cinema/timeline';
import type { SoundId } from './foundry';

export type Sample = (id: SoundId, out: AudioNode, at: number, o?: { gain?: number; rate?: number; pan?: number }) => void;
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** The film's music and sound. Every cue knows how long its shot lasts, so the picture never waits for it. */
export function createScore(c: AudioContext, music: AudioNode, effects: AudioNode, sample: Sample) {
  const noise = c.createBuffer(2, c.sampleRate * 3, c.sampleRate); for (let k = 0; k < 2; k++) { const d = noise.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  // A cathedral, for the organ and strings.
  const ir = c.createBuffer(2, c.sampleRate * 5, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < d.length; i++) { const t = i / c.sampleRate, b = 0.04 + 0.5 * Math.exp(-t * 1.3); y += (Math.random() * 2 - 1 - y) * b; d[i] = y * Math.exp(-t * 1.05) * Math.min(1, t * 60); } }
  const organWave = c.createPeriodicWave(new Float32Array(17), new Float32Array([0, 1, 0.62, 0.34, 0.42, 0.08, 0.2, 0.03, 0.24, 0, 0.05, 0, 0.08, 0, 0, 0, 0.07])), bowed = c.createPeriodicWave(new Float32Array(13), new Float32Array([0, 1, 0.55, 0.42, 0.3, 0.22, 0.17, 0.12, 0.09, 0.07, 0.05, 0.03, 0.02]));
  const live = new Set<AudioScheduledSourceNode>();
  interface Bus { dry: GainNode; hall: GainNode; fx: GainNode }
  let bus: Bus | null = null;
  const open = (): Bus => { const dry = c.createGain(), hall = c.createGain(), fx = c.createGain(), v = c.createConvolver(), wet = c.createGain(); v.buffer = ir; wet.gain.value = 0.85; dry.connect(music); hall.connect(v); v.connect(wet); wet.connect(music); hall.connect(music); fx.connect(effects); wet.gain.value = 0.9; (hall as GainNode & { tail?: GainNode }).tail = wet; return { dry, hall, fx }; };
  const close = (b: Bus, over: number) => { const t = c.currentTime; for (const g of [b.dry, b.hall, b.fx, (b.hall as GainNode & { tail?: GainNode }).tail!]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, over / 3); } setTimeout(() => { b.dry.disconnect(); b.fx.disconnect(); b.hall.disconnect(); (b.hall as GainNode & { tail?: GainNode }).tail!.disconnect(); }, over * 1000 + 400); };
  const run = (n: AudioScheduledSourceNode, at: number, end: number) => { live.add(n); n.onended = () => live.delete(n); n.start(at); n.stop(end); };
  const swell = (g: GainNode, at: number, len: number, peak: number, up: number, down: number) => { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + Math.min(up, len)); g.gain.setValueAtTime(peak, Math.max(at + up, at + len - down)); g.gain.linearRampToValueAtTime(0, at + len); };
  const note = (wave: PeriodicWave, out: AudioNode, n: number, at: number, len: number, peak: number, up = 0.05, down = 0.2, cut = 6000, slide = 0) => {
    const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = cut; swell(g, at, len, peak, up, down); f.connect(g); g.connect(out);
    for (const d of [-5, 6]) { const o = c.createOscillator(); o.setPeriodicWave(wave); o.frequency.setValueAtTime(hz(n), at); if (slide) o.frequency.exponentialRampToValueAtTime(hz(n + slide), at + len); o.detune.value = d; o.connect(f); run(o, at, at + len + 0.02); }
  };
  const air = (out: AudioNode, at: number, len: number, type: BiquadFilterType, from: number, to: number, peak: number, up: number, q = 0.7) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + len); swell(g, at, len, peak, up, len - up); s.connect(f); f.connect(g); g.connect(out); run(s, at, at + len + 0.02); };
  /** The huge falling brass note of trailers. */
  const braam = (b: Bus, at: number, root: number, len: number, peak: number) => {
    const f = c.createBiquadFilter(), g = c.createGain(), w = c.createWaveShaper(), cv = new Float32Array(512); for (let i = 0; i < 512; i++) cv[i] = Math.tanh((i / 256 - 1) * 3); w.curve = cv; f.type = 'lowpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(140, at); f.frequency.exponentialRampToValueAtTime(2100, at + 0.13); f.frequency.exponentialRampToValueAtTime(170, at + len);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + 0.05); g.gain.exponentialRampToValueAtTime(0.001, at + len); f.connect(w); w.connect(g); g.connect(b.hall);
    for (const [n, d] of [[0, -9], [0, 8], [12, -6], [12, 11], [19, 3], [24, -4], [-12, 0]]) { const o = c.createOscillator(), k = c.createGain(); k.gain.value = n < 0 ? 0.5 : 0.2; o.type = 'sawtooth'; o.frequency.setValueAtTime(hz(root + n) * 1.02, at); o.frequency.exponentialRampToValueAtTime(hz(root + n), at + 0.18); o.detune.value = d; o.connect(k); k.connect(f); run(o, at, at + len + 0.02); }
  };
  const chord = (out: AudioNode, notes: number[], at: number, len: number, peak: number, up: number, down: number, cut = 5000) => notes.forEach(n => note(organWave, out, n, at, len, peak * (n < 45 ? 1.5 : 1), up, down, cut));
  const strings = (out: AudioNode, notes: number[], at: number, len: number, peak: number, up: number, down: number, cut = 2400) => notes.forEach(n => note(bowed, out, n, at, len, peak, up, down, cut));

  const play: Record<Cue, (b: Bus, t: number) => void> = {
    awe(b, t) { strings(b.hall, [38, 45, 50], t, 10.5, 0.05, 4, 3, 900); strings(b.hall, [57, 62], t + 2.5, 8, 0.028, 3, 3, 1500); ([[76, 1.2], [81, 3], [78, 4.6], [74, 6.2], [81, 7.6]] as const).forEach(([n, d]) => note(organWave, b.hall, n, t + d, 2.6, 0.03, 0.5, 1.8, 3000)); air(b.dry, t, 10, 'bandpass', 220, 500, 0.02, 5); },
    climb(b, t) { let at = 0, i = 0; const run4 = [50, 57, 62, 65, 69, 65, 62, 57]; while (at < 10.6) { const p = at / 11; note(organWave, b.hall, run4[i % 8] + (at > 5.5 ? 12 : 0) + (i % 16 > 7 ? (p > 0.5 ? 3 : -2) : 0), t + at, 0.42, 0.045 + p * 0.05, 0.02, 0.3, 1800 + p * 4000); at += 0.34 - p * 0.21; i++; } [[38, 0, 4.4], [34, 4.4, 3.6], [41, 8, 3.2]].forEach(([n, d, l]) => chord(b.hall, [n, n + 7, n + 12], t + d, l, 0.05, 0.5, 0.6, 1400)); air(b.dry, t + 5, 6, 'bandpass', 300, 5200, 0.12, 5.7); },
    pass(b, t) { air(b.fx, t - 0 + 0.01, 1.5, 'bandpass', 2600, 170, 0.6, 0.16, 0.6); sample('impact', b.fx, t, { gain: 0.3, rate: 1.4 }); },
    swell(b, t) { sample('impact', b.fx, t, { gain: 0.7 }); chord(b.hall, [34, 41, 46, 50, 53, 57, 60, 65], t, 9.8, 0.075, 0.5, 4, 5200); chord(b.hall, [74, 77], t + 2, 5.6, 0.035, 2, 3); },
    journey(b, t) { for (let i = 0; i < 26; i++) { air(b.dry, t + i * 0.5, 0.03, 'bandpass', 3800, 3000, i % 2 ? 0.14 : 0.24, 0.002, 6); } [[43, 58, 62, 67], [46, 58, 65, 70], [41, 60, 65, 69], [45, 61, 64, 69]].forEach((ch, k) => { const at = t + k * 3.2; chord(b.hall, ch, at, 3.7, 0.05 + k * 0.011, 0.7, 0.9, 2200 + k * 900); for (let i = 0; i < 12; i++) note(organWave, b.hall, ch[1 + i % 3] + 12, at + i * 0.267, 0.36, 0.03 + k * 0.008, 0.02, 0.25, 3500); }); },
    dread(b, t) { strings(b.hall, [26, 27, 33], t - 0 + 0.01, 13, 0.09, 1.2, 3, 420); strings(b.hall, [62, 63], t + 4, 6.6, 0.02, 3, 1, 1600); [1.6, 4.8, 8.2].forEach((d, i) => sample('roar', b.hall, t + d, { gain: 0.1, rate: 0.38 + i * 0.04 })); },
    blast(b, t) { braam(b, t, 26, 3.3, 0.5); sample('impact', b.fx, t, { gain: 0.5 }); },
    jump(b, t) { air(b.fx, t - 0 + 0.01, 1.35, 'bandpass', 200, 6800, 0.6, 1.2); sample('impact', b.fx, t + 1.32, { gain: 0.5, rate: 0.8 }); },
    inside(b, t) { for (let i = 0; i < 9; i++) sample('heart', b.fx, t + 0.2 + i * 0.98, { gain: 0.7 + i * 0.05 }); strings(b.hall, [26, 32], t, 9, 0.07, 2, 0.1, 500); strings(b.hall, [73, 74, 79], t + 3.5, 5.55, 0.022, 5, 0.05, 2600); for (let i = 0; i < 13; i++) { const at = t + 0.5 + i * 0.62 + Math.random() * 0.3; sample(i % 3 ? 'armor' : 'growl', b.hall, at, { gain: i % 3 ? 0.05 : 0.13, rate: 0.6 + Math.random() * 0.8, pan: Math.random() * 1.6 - 0.8 }); } },
    charge(b, t) { for (let i = 0; i < 6; i++) { sample('magIn', b.fx, t + i * 0.42, { gain: 0.22, rate: 0.7, pan: i % 2 ? 0.7 : -0.7 }); note(bowed, b.hall, 45 + i * 3, t + i * 0.42, 4.6 - i * 0.4, 0.018, 0.3, 0.6, 3000, 12); } },
    eye(b, t) { braam(b, t, 25, 3.4, 0.62); sample('impact', b.fx, t, { gain: 0.9 }); strings(b.hall, [80, 81, 85, 86, 91], t, 1.6, 0.04, 0.01, 1.4, 6000); sample('growl', b.fx, t + 1, { gain: 0.8, rate: 0.52 }); },
    rush(b, t) { const f = [50, 53, 57, 62]; for (let i = 0; i < 80; i++) { const at = i * 0.129, k = Math.floor(at / 2.6), up = [0, -2, 3, 5][k % 4]; note(organWave, b.hall, f[i % 4] + up + (i % 8 > 3 ? 12 : 0), t + at, 0.24, 0.05 + at * 0.006, 0.01, 0.18, 2400 + at * 350); } for (let k = 0; k < 4; k++) chord(b.hall, [26, 38, 45].map(n => n + [0, -2, 3, 5][k]), t + k * 2.6, 2.7, 0.08, 0.1, 0.3, 1500); air(b.dry, t, 4.4, 'bandpass', 150, 3000, 0.16, 4.2); },
    enter(b, t) { sample('impact', b.fx, t, { gain: 1 }); air(b.fx, t, 6.1, 'lowpass', 300, 2600, 0.5, 4.6, 0.9); air(b.fx, t + 1, 5, 'bandpass', 700, 5200, 0.16, 4.4, 1.4); chord(b.hall, [62, 69, 74, 77, 81], t, 6, 0.045, 0.6, 1); },
    drums(b, t) { let at = 0, i = 0; while (at < 7.2) { sample('drum', b.dry, t + at, { gain: i % 4 ? 0.45 : 0.85, rate: i % 4 ? 1.25 : 0.95 }); at += Math.max(0.13, 0.42 - at * 0.045); i++; } braam(b, t, 26, 2.6, 0.4); strings(b.hall, [50, 56, 62], t, 8, 0.03, 6.5, 0.6, 2600); },
    burn(b, t) { air(b.fx, t, 3, 'lowpass', 160, 1500, 0.95, 2.6, 0.9); sample('collapse', b.fx, t, { gain: 0.5, rate: 0.6 }); },
    silence(_, t) { const b = bus!; close(b, 0.25); bus = open(); note(organWave, bus.dry, 98, t, 3.4, 0.012, 0.6, 2, 9000); sample('heart', bus.fx, t + 1.1, { gain: 0.5 }); sample('heart', bus.fx, t + 2.3, { gain: 0.35 }); air(bus.fx, t + 2.7, 1.28, 'bandpass', 500, 7000, 0.3, 1.24); },
    drop(b, t) { sample('impact', b.fx, t, { gain: 1.2, rate: 0.8 }); sample('collapse', b.fx, t, { gain: 1 }); braam(b, t, 23, 4.4, 0.75); sample('roar', b.hall, t + 0.7, { gain: 0.35, rate: 0.45 }); },
    war(b, t) { const beat = 0.3; for (let i = 0; i < 42; i++) if ([0, 3, 4, 6].includes(i % 8)) sample('drum', b.dry, t + i * beat, { gain: i % 8 ? 0.5 : 1, rate: i % 8 ? 1.2 : 0.9 }); for (let k = 0; k < 5; k++) braam(b, t + 2.4 * k + 0.6, [26, 29, 25, 26, 31][k], 2.2, 0.36); for (let i = 0; i < 84; i++) note(bowed, b.hall, [50, 53, 56, 57][Math.floor(i / 16) % 4] + (i % 4 === 3 ? 1 : 0), t + i * 0.15, 0.13, 0.032, 0.01, 0.08, 2600); note(bowed, b.hall, 69, t + 1, 3, 0.02, 0.6, 0.6, 1400, 6); note(bowed, b.hall, 75, t + 4, 3, 0.02, 0.6, 0.6, 1400, -7); note(bowed, b.hall, 68, t + 7, 3, 0.02, 0.6, 0.6, 1400, 7); },
    strike(b, t) { const pan = Math.random() * 1.4 - 0.7; sample('beam', b.fx, t, { gain: 0.4, pan }); sample(Math.random() < 0.35 ? 'collapse' : 'explosion', b.fx, t + 0.12, { gain: 0.75, pan, rate: 0.8 + Math.random() * 0.35 }); },
    lone(_, t) { const b = bus!; close(b, 1.4); bus = open(); strings(bus.hall, [38], t + 0.2, 5, 0.12, 1.5, 1, 900); note(bowed, bus.hall, 57, t + 1.6, 1.8, 0.06, 0.5, 0.8, 1800); note(bowed, bus.hall, 53, t + 3.2, 1.9, 0.06, 0.4, 0.8, 1800); air(bus.fx, t, 5, 'bandpass', 320, 520, 0.1, 2, 1.2); sample('explosion', bus.fx, t + 1.2, { gain: 0.16, rate: 0.6 }); },
    pump(b, t) { sample('pump', b.fx, t, { gain: 1, rate: 0.92 }); },
    rise(b, t) { for (let i = 0; i < 28; i++) sample('drum', b.dry, t + i * 0.155, { gain: 0.3 + i * 0.03, rate: i % 4 ? 1.2 : 0.92 }); [[38, 50, 57, 62, 65], [34, 53, 58, 62, 70], [41, 57, 60, 65, 72], [36, 55, 60, 64, 76]].forEach((ch, k) => { chord(b.hall, ch, t + k * 1.1, 1.2, 0.06 + k * 0.015, 0.06, 0.2, 4500); strings(b.hall, ch.slice(1), t + k * 1.1, 1.2, 0.03 + k * 0.008, 0.1, 0.15, 3600); }); air(b.dry, t + 2, 2.4, 'bandpass', 400, 7000, 0.22, 2.3); },
    hit(b, t) { sample('impact', b.fx, t, { gain: 1.1 }); chord(b.hall, [26, 38, 50, 57, 62, 66, 69], t, 2.6, 0.08, 0.02, 2.4, 5000); },
  };
  return {
    begin() { if (!bus) bus = open(); },
    cue(q: Cue) { if (!bus) bus = open(); play[q](bus, c.currentTime + 0.02); },
    /** Fades everything out, for the end of the film or a skip. */
    end(over: number) { if (!bus) return; const b = bus; bus = null; close(b, over); const old = [...live]; setTimeout(() => old.forEach(n => { try { n.stop(); } catch { /* already ended */ } }), over * 1000 + 300); },
  };
}
