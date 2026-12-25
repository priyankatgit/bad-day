import { STRIKES, STRIKE_SIDE, startOf, TICKS, type Cue, type ShotId } from '../cinema/timeline';
import type { SoundId } from './foundry';
import { hall, type Voice } from './orchestra';

export type Sample = (id: SoundId, out: AudioNode, at: number, o?: { gain?: number; rate?: number; pan?: number }) => void;
/** A recorded note of the orchestra: its sound, the pitch it was made at, and the part that repeats. */
export interface Note { buffer: AudioBuffer; pitch: number; loop: [number, number] | null }
export interface Band { note(v: Voice, n: number): Note | null; tick(k: number): AudioBuffer | null }
type Points = [number, number][];
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** In, hold, out. */
const held = (len: number, peak: number, up: number, down: number): Points => [[0, 0], [Math.min(up, len * 0.9), peak], [Math.max(up, len - down), peak], [len, 0]];
/** Pulling out one stop after another: almost nothing, then everything. */
const grow = (len: number, peak: number, down = 0.08, from = 0.03): Points => [[0, 0], [len * 0.08, peak * from], [len * 0.35, peak * 0.12], [len * 0.65, peak * 0.38], [len * 0.85, peak * 0.7], [len - down, peak], [len, 0]];

// Our own theme: a call that climbs a fifth, leans back, and waits for an answer. It belongs to the hero.
const CALL: Points = [[64, 0], [71, 1.5], [69, 3], [66, 4], [67, 5.5], [74, 7], [71, 8.5]];
const ANSWER: Points = [[67, 0], [76, 1.5], [74, 3], [71, 4], [72, 5], [79, 6.5]];
/** The invaders stole it, and bent it. */
const STOLEN: Points = [[64, 0], [70, 1.5], [69, 3], [65, 4], [66, 5.5], [73, 7], [70, 8.5]];

/** How loud each part is: music, then sound effects. Quiet places stay quiet, so the great ones can be great. */
const LEVEL: Partial<Record<Cue, [number, number]>> = {
  awe: [0.5, 1], moonrise: [1.05, 1], sunfire: [1.25, 1], giant: [1.7, 1], far: [0.62, 0.7], abyss: [1.35, 1.1], swell: [2, 1.2], journey: [1.05, 1], eye: [1.9, 1.3], rush: [1.7, 1.1], enter: [1.3, 1], drums: [1.25, 1],
  silence: [0.6, 0.8], drop: [1.5, 1.2], war: [1.25, 1], strike: [1, 1.1], lone: [0.55, 0.8], rise: [1.35, 1], hit: [1.4, 1.1],
};

/** The film's music and sound, one piece from the first breath to the first shot. Everything sits on the beat of the picture. */
export function createScore(c: AudioContext, music: AudioNode, effects: AudioNode, sample: Sample, band: Band) {
  const noise = c.createBuffer(2, c.sampleRate * 3, c.sampleRate); for (let k = 0; k < 2; k++) { const d = noise.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const stone = hall(c.sampleRate), ir = c.createBuffer(2, stone[0].length, c.sampleRate); stone.forEach((d, k) => ir.copyToChannel(d as Float32Array<ArrayBuffer>, k));
  const spare = c.createPeriodicWave(new Float32Array(9), new Float32Array([0, 1, 0.5, 0.3, 0.3, 0.08, 0.15, 0.03, 0.15])), grind = new Float32Array(512); for (let i = 0; i < 512; i++) grind[i] = Math.tanh((i / 256 - 1) * 3);
  const live = new Set<AudioScheduledSourceNode>();
  /** dry: close by. hall: in the cathedral. far: only its echo. fx: real sound. deep: sound as you feel it in space, through your own bones. */
  interface Bus { dry: GainNode; hall: GainNode; far: GainNode; fx: GainNode; deep: GainNode; tail: GainNode; room: GainNode; stone: ConvolverNode }
  let bus: Bus | null = null;
  // Three cathedrals, used in turn: one can ring out unheard while the next one starts from silence.
  const rooms = [0, 1, 2].map(() => { const v = c.createConvolver(), mute = c.createGain(); v.buffer = ir; mute.gain.value = 0; v.connect(mute); mute.connect(music); return v; }); let turn = 0;
  const open = (): Bus => {
    const g = (v = 1) => { const n = c.createGain(); n.gain.value = v; return n; }, b = { dry: g(), hall: g(), far: g(), fx: g(), deep: g(1.5), tail: g(1), room: g(1), stone: rooms[turn = (turn + 1) % rooms.length] }, near = g(0.5), low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 420; low.Q.value = 0.4;
    b.room.connect(music); b.dry.connect(b.room); b.hall.connect(near); near.connect(b.tail); b.hall.connect(b.stone); b.far.connect(b.stone); b.stone.connect(b.tail); b.tail.connect(b.room); b.fx.connect(effects); b.deep.connect(low); low.connect(effects); return b;
  };
  const close = (b: Bus, at: number, over: number) => { later = later.filter(x => x.at < at + over); const l = [b.dry, b.tail, b.fx, b.deep]; for (const g of l) g.gain.setTargetAtTime(0, at, over / 4); setTimeout(() => { b.stone.disconnect(b.tail); for (const g of [...l, b.hall, b.far, b.room]) g.disconnect(); }, (Math.max(0, at - c.currentTime) + over) * 1000 + 500); };
  // Notes are made just before they sound, so a long passage does not weigh on the computer.
  let later: { at: number; b: Bus; go: () => void }[] = [], part: Bus | null = null; const SOON = 1.5;
  const soon = (at: number, go: () => void) => { if (at < c.currentTime + SOON || !part) go(); else later.push({ at, b: part, go }); };
  const run = (n: AudioScheduledSourceNode, at: number, end: number) => { live.add(n); n.onended = () => live.delete(n); n.start(at); n.stop(end); };
  const draw = (p: AudioParam, at: number, l: Points) => l.forEach(([s, v], i) => (i ? p.linearRampToValueAtTime(v, at + s) : p.setValueAtTime(v, at + s)));
  /** One note, shaped over time. `cut` opens and closes the shutters in front of the pipes. */
  const play = (v: Voice, out: AudioNode, n: number, at: number, env: Points, o: { cut?: Points; pan?: number; bend?: number } = {}) => soon(at, () => {
    const len = env[env.length - 1][0], end = at + len + 0.02, g = c.createGain(), note = band.note(v, n); let last: AudioNode = g; draw(g.gain, at, env);
    if (o.cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.5; draw(f.frequency, at, o.cut); g.connect(f); last = f; }
    const side = o.pan ?? (n % 2 ? 0.4 : -0.4) * Math.max(0, Math.min(1, (n - 45) / 25)); if (side) { const p = c.createStereoPanner(); p.pan.value = side; last.connect(p); last = p; } last.connect(out);
    if (note) { const s = c.createBufferSource(), r = 2 ** ((n - note.pitch) / 12); s.buffer = note.buffer; if (note.loop) { s.loop = true; [s.loopStart, s.loopEnd] = note.loop; } s.playbackRate.setValueAtTime(r, at); if (o.bend) s.playbackRate.exponentialRampToValueAtTime(r * 2 ** (o.bend / 12), at + len); s.connect(g); run(s, at, end); }
    else { const s = c.createOscillator(), q = c.createGain(); q.gain.value = 0.2; s.setPeriodicWave(spare); s.frequency.setValueAtTime(hz(n), at); if (o.bend) s.frequency.exponentialRampToValueAtTime(hz(n + o.bend), at + len); s.connect(q); q.connect(g); run(s, at, end); }
  });
  const all = (v: Voice, out: AudioNode, notes: number[], at: number, env: Points, cut?: Points) => notes.forEach(n => play(v, out, n, at, env, { cut }));
  /** Each note rings into the next, as in a church. */
  const sing = (v: Voice, out: AudioNode, tune: Points, at: number, beat: number, up: number, peak: number, o: { cut?: number; last?: number; soft?: number; grow?: number } = {}) => tune.forEach(([n, s], i) => { const len = ((tune[i + 1]?.[1] ?? s + (o.last ?? 2.4) / beat) - s) * beat + (v === 'piano' ? 3 : 0.45), p = peak * (1 + (o.grow ?? 0) * i / tune.length); play(v, out, n + up, at + s * beat, v === 'piano' ? [[0, p], [len - 0.8, p], [len, 0]] : held(len, p, o.soft ?? 0.07, 0.5), o.cut ? { cut: [[0, o.cut]] } : {}); });
  const key = (n: number, out: AudioNode, at: number, peak: number) => play('piano', out, n, at, [[0, peak], [4, peak], [5, 0]]);
  const air = (out: AudioNode, at: number, type: BiquadFilterType, cut: Points, env: Points, q = 0.7) => soon(at, () => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; draw(f.frequency, at, cut); draw(g.gain, at, env); s.connect(f); f.connect(g); g.connect(out); run(s, at, at + env[env.length - 1][0] + 0.02); });
  const tick = (out: AudioNode, at: number, k: number, gain: number) => soon(at, () => { const b = band.tick(k % 4); if (!b) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = gain; s.connect(g); g.connect(out); run(s, at, at + b.duration); });
  /** The clock for one part of the film. */
  const clock = (b: Bus, t: number, from: number, until: number, gain: (s: number) => number) => TICKS.forEach((at, k) => { if (at >= from - 0.01 && at < until) { const g = gain(at - from) * (k % 2 ? 0.7 : 1); tick(b.dry, t + at - from, k, g); tick(b.far, t + at - from, k, g * 0.3); } });
  /** The huge falling brass note of trailers, with the biggest pipe under it. */
  const braam = (b: Bus, at: number, root: number, len: number, peak: number) => soon(at, () => {
    const f = c.createBiquadFilter(), g = c.createGain(), w = c.createWaveShaper(); w.curve = grind; f.type = 'lowpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(120, at); f.frequency.exponentialRampToValueAtTime(1700, at + 0.14); f.frequency.exponentialRampToValueAtTime(140, at + len);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + 0.04); g.gain.exponentialRampToValueAtTime(0.001, at + len); f.connect(w); w.connect(g); g.connect(b.hall);
    for (const [n, d] of [[0, -9], [0, 8], [12, -6], [12, 11], [19, 3], [-12, 0]]) { const o = c.createOscillator(), k = c.createGain(); k.gain.value = n < 0 ? 0.5 : 0.2; o.type = 'sawtooth'; o.frequency.setValueAtTime(hz(root + n) * 1.02, at); o.frequency.exponentialRampToValueAtTime(hz(root + n), at + 0.18); o.detune.value = d; o.connect(k); k.connect(f); run(o, at, at + len + 0.02); }
    play('pedal', b.hall, root, at, [[0, 0], [0.05, peak * 1.2], [len * 0.4, peak * 0.7], [len, 0]]);
  });
  const hit: Sample = (id, out, at, o) => soon(at, () => sample(id, out, at, o));
  /** The music steps back for a blow, and returns. */
  const duck = (b: Bus, at: number, to: number, back: number) => soon(at, () => { const g = b.room.gain; g.setValueAtTime(1, at - 0.02); g.linearRampToValueAtTime(to, at + 0.01); g.setValueAtTime(to, at + back * 0.3); g.linearRampToValueAtTime(1, at + back); });
  /** Running notes, four to a chord. */
  const flow = (v: Voice, out: AudioNode, ch: number[], at: number, until: number, step: number, peak: (s: number) => number, cut?: number, up = 0) => { for (let i = 0; at + i * step < until - 0.01; i++) play(v, out, ch[[0, 1, 2, 3, 2, 1, 2, 3][i % 8] % ch.length] + up, at + i * step, held(step * 1.7, peak(i * step) * (i % 4 ? 0.82 : 1), 0.012, step * 1.1), cut ? { cut: [[0, cut]] } : {}); };

  const play_: Record<Cue, (b: Bus, t: number, at: number) => void> = {
    /** One breath, one far star, and somebody alone at a piano. */
    awe(b, t) {
      air(b.far, t, 'bandpass', [[0, 260], [9, 420]], held(9.5, 0.05, 5, 3)); all('strings', b.hall, [40, 47], t, held(9.9, 0.17, 6, 1.6), [[0, 300], [9.9, 1000]]); play('flute', b.far, 83, t + 0.5, held(8.6, 0.07, 4, 3)); all('choir', b.far, [59, 64], t + 4.5, held(5, 0.09, 3.5, 1.4));
      sing('piano', b.hall, CALL.slice(0, 5), t + 2, 1, 0, 0.62); key(40, b.hall, t + 2, 0.5); key(42, b.hall, t + 5, 0.42); key(36, b.hall, t + 7.5, 0.5);
    },
    /** The strings lift as the Earth climbs over the edge of the Moon. */
    moonrise(b, t) {
      key(74, b.hall, t, 0.66); key(71, b.hall, t + 1.5, 0.6); key(36, b.hall, t, 0.5); sing('flute', b.hall, [[76, 0], [78, 1], [79, 2]], t + 3, 1, 0, 0.26, { last: 1.6, soft: 0.2 });
      all('strings', b.hall, [36, 43, 52, 59], t, [[0, 0.04], [1.5, 0.08], [4, 0.36], [5.2, 0.3], [6.9, 0]], [[0, 500], [4, 2800], [6.9, 900]]); all('strings', b.hall, [67, 76], t + 1.5, [[0, 0], [2.5, 0.32], [3.7, 0.26], [5.2, 0]]); all('choir', b.hall, [55, 64, 71], t + 1, [[0, 0], [3, 0.27], [4.2, 0.22], [5.8, 0]]); play('pedal', b.hall, 36, t + 2.5, held(4.2, 0.24, 1.6, 0.8));
    },
    /** The first time the whole organ opens. It is cut off, and only the clock is left. */
    sunfire(b, t) {
      hit('impact', b.deep, t + 0.5, { gain: 0.7, rate: 0.6 }); all('pedal', b.hall, [28, 40], t + 0.5, [[0, 0], [0.3, 0.34], [3, 0.26], [6.9, 0.8], [7.1, 0]]); all('flute', b.hall, [52, 59, 64, 66], t + 0.5, held(7.1, 0.12, 0.5, 0.2));
      all('full', b.hall, [52, 59, 64, 66, 71], t + 2.5, grow(5.1, 0.72, 0.15, 0.06), [[0, 700], [2.5, 2400], [4.6, 9000]]); sing('full', b.hall, [[76, 0], [78, 1.5], [79, 2.5], [83, 3.5]], t + 2.5, 1, 0, 0.2, { last: 1.1, soft: 0.15, grow: 2.4 }); all('strings', b.hall, [64, 71, 76], t + 1.5, grow(6.1, 0.5));
      air(b.fx, t, 'lowpass', [[0, 60], [6, 190], [8, 70]], held(8.2, 0.7, 3, 1), 1.2);
    },
    /** A clock and running notes from Mercury to Neptune. Each world brings its own harmony the moment we arrive. */
    tour(b, t) {
      const zero = startOf('mercury'), at = (id: ShotId) => startOf(id) - zero + 0.5, end = startOf('voyager') - zero; clock(b, t, zero, startOf('voyager') + 1, s => (s < 15 ? 0.34 : s < 33 ? 0.42 : 0.42 * Math.max(0.15, 1 - (s - 33) / 13)));
      const go = (id: ShotId, next: ShotId, ch: number[], k: number, extra: (a: number, len: number) => void) => { const a = t + at(id), len = at(next) - at(id); flow('flute', b.hall, ch, a, a + len, 0.25, () => 0.2 + 0.05 * k); play('pedal', b.hall, ch[0] - 12, a, held(len + 0.3, 0.16 + 0.06 * k, 0.4, 0.5)); extra(a, len); };
      flow('flute', b.far, [64, 71], t, t + 0.5, 0.25, () => 0.12);
      go('mercury', 'venus', [52, 59, 64, 66], 0, () => undefined);
      go('venus', 'mars', [48, 55, 62, 64], 1, (a, len) => all('strings', b.hall, [48, 55, 64, 71], a, held(len + 0.5, 0.12, 1.4, 0.8), [[0, 900], [len, 1800]]));
      go('mars', 'jupiter', [50, 57, 62, 66], 2, (a, len) => { all('strings', b.hall, [50, 57, 66, 69], a, held(len + 0.4, 0.17, 0.8, 0.5), [[0, 1500], [len, 3600]]); flow('full', b.hall, [50, 57, 62, 66], a + 2, a + len, 0.25, s => 0.05 + s * 0.035, 2600); });
      flow('flute', b.hall, [57, 64, 71, 72], t + at('jupiter'), t + at('saturn'), 0.5, s => 0.2 + s * 0.02);
      // Saturn: the theme for the first time in full, while time stands almost still.
      const s = t + at('saturn'); sing('full', b.hall, CALL, s, 1, 0, 0.62, { last: 1.6, soft: 0.1, cut: 6500 }); sing('flute', b.hall, CALL, s, 1, 12, 0.42, { last: 1.6 }); sing('strings', b.hall, CALL, s, 1, 12, 0.46, { last: 1.6, soft: 0.25 });
      ([[0, 3, [40, 52, 59, 64]], [3, 5.5, [42, 50, 57, 62]], [5.5, 7, [36, 48, 55, 64]], [7, 9.1, [38, 50, 55, 59]]] as [number, number, number[]][]).forEach(([x, y, ch]) => { const len = y - x + 0.4; play('pedal', b.hall, ch[0] - (ch[0] > 40 ? 12 : 0), s + x, held(len, 0.8, 0.15, 0.4)); all('strings', b.hall, ch, s + x, held(len, 0.36, 0.3, 0.4)); all('full', b.hall, ch.slice(1), s + x, held(len, 0.22, 0.2, 0.4)); all('choir', b.hall, ch.slice(1).map(n => n + 12), s + x, held(len, 0.28, 0.4, 0.4)); flow('flute', b.hall, ch.slice(1), s + x, s + y, 0.5, () => 0.16, undefined, 12); });
      go('uranus', 'neptune', [53, 60, 64, 71], 1, (a, len) => { all('choir', b.hall, [72, 76, 83], a, held(len + 0.6, 0.12, 0.8, 1)); play('strings', b.hall, 88, a, held(len, 0.06, 1.5, 1.5)); });
      const n = t + at('neptune'); all('strings', b.hall, [40, 47, 62], n, held(6.4, 0.13, 0.5, 4), [[0, 1600], [6.4, 300]]); play('pedal', b.hall, 40, n, held(5, 0.26, 0.4, 3.5)); flow('flute', b.hall, [52, 59, 62, 66], n, n + 2, 0.25, k => 0.2 - k * 0.04); flow('flute', b.far, [59, 62, 66, 71], n + 2, t + end - 0.4, 0.5, k => 0.16 - k * 0.035);
    },
    /** The biggest planet gets the biggest pipe. */
    giant(b, t) {
      hit('impact', b.deep, t, { gain: 1, rate: 0.52 }); play('pedal', b.hall, 33, t, [[0, 0], [0.12, 0.8], [3, 0.6], [7.2, 0.8], [8.2, 0]]); play('pedal', b.hall, 21, t, held(8.2, 0.4, 0.5, 1));
      all('full', b.hall, [45, 52, 57, 60, 64], t, grow(8.3, 0.3, 0.5, 0.25), [[0, 500], [4, 1300], [7.4, 5200], [8.3, 1200]]); all('choir', b.hall, [57, 60, 64], t + 2, grow(6.3, 0.26, 0.6)); all('strings', b.hall, [69, 72], t + 3, grow(5.2, 0.24, 0.4)); air(b.deep, t, 'lowpass', [[0, 90], [7, 260], [8, 90]], held(8, 0.35, 4, 1));
    },
    /** The rush to the next world, loudest just as it flies into view. You feel it more than you hear it. */
    pass(b, t) { air(b.deep, t, 'bandpass', [[0, 90], [0.7, 520], [1.3, 110]], [[0, 0], [0.35, 0.18], [0.7, 0.95], [0.85, 0.7], [1.4, 0]], 0.5); air(b.far, t, 'bandpass', [[0, 500], [0.7, 2400], [1.3, 500]], [[0, 0], [0.4, 0.015], [0.7, 0.075], [1.3, 0]], 0.8); },
    /** The air goes out of the world as time slows. */
    slow(b, t) { air(b.deep, t, 'lowpass', [[0, 1600], [1.6, 60]], [[0, 0], [0.08, 0.5], [1.6, 0]]); hit('impact', b.deep, t + 0.05, { gain: 0.45, rate: 0.4 }); play('pedal', b.hall, 28, t, held(3.2, 0.2, 0.2, 2.6), { bend: -2 }); },
    /** Almost nothing: two notes, hello, and a small radio signal. */
    far(b, t) {
      all('strings', b.hall, [40, 47], t + 0.8, held(6.9, 0.085, 2.4, 1.6), [[0, 420]]); for (const [n, s, g] of [[71, 1.5, 0.5], [76, 2.5, 0.46], [71, 5, 0.4], [78, 6, 0.36]]) key(n, b.hall, t + s, g); play('flute', b.far, 83, t + 2.5, held(4.5, 0.06, 1.5, 2));
      for (const s of [3.5, 4.5, 5.5]) for (const k of [0, 0.125, 0.375]) play('flute', b.dry, 98, t + s + k, held(0.07, 0.022, 0.006, 0.03), { pan: 0.35 }); air(b.deep, t + 7, 'bandpass', [[0, 90], [1.5, 620]], [[0, 0], [0.6, 0.1], [1.35, 0.9], [1.7, 0]]); all('strings', b.hall, [55, 60, 64], t + 6.8, grow(1.9, 0.18, 0.2));
    },
    /** Warm at last: new stars are being born. The answer to the theme. */
    nursery(b, t) {
      ([[0, 3, [36, 48, 55, 64]], [3, 5, [35, 50, 55, 62]], [5, 6.5, [33, 52, 57, 60]], [6.5, 8.6, [41, 53, 57, 60]]] as [number, number, number[]][]).forEach(([x, y, ch]) => { const len = y - x + 0.6; all('strings', b.hall, ch, t + x, held(len, 0.19, 0.5, 0.6), [[0, 2600]]); all('choir', b.hall, ch.slice(1).map(n => n + 12), t + x, held(len, 0.17, 0.6, 0.6)); play('pedal', b.hall, ch[0], t + x, held(len, 0.24, 0.4, 0.5)); });
      sing('strings', b.hall, ANSWER, t, 1, 12, 0.24, { soft: 0.3, last: 1.9, grow: 0.5 }); sing('flute', b.hall, ANSWER, t, 1, 0, 0.3, { last: 1.9 }); [[88, 0.75], [91, 1.25], [84, 2.25], [95, 2.5], [86, 3.75], [91, 4.25], [88, 5.5], [84, 6], [89, 7], [93, 7.25]].forEach(([n, s], i) => play('piano', b.far, n > 92 ? 92 : n, t + s, [[0, 0.3], [2.5, 0.3], [3.5, 0]], { pan: i % 2 ? 0.6 : -0.6 }));
    },
    /** The theme sinks two octaves, the clock slows, everything is pulled in, and then there is nothing. */
    abyss(b, t) {
      const zero = startOf('blackhole'); clock(b, t, zero, zero + 9, s => 0.5 - s * 0.02); hit('impact', b.deep, t + 0.5, { gain: 0.45, rate: 0.5 });
      sing('pedal', b.hall, CALL, t + 0.5, 1, -24, 0.32, { last: 1.6, soft: 0.2, grow: 1.6 }); sing('full', b.hall, CALL, t + 0.5, 1, -12, 0.15, { cut: 620, last: 1.6, soft: 0.3, grow: 1 }); play('pedal', b.hall, 16, t + 0.5, grow(9.55, 0.9));
      all('choir', b.hall, [45, 52], t + 1, grow(9.05, 0.6)); all('choir', b.hall, [57, 58, 64], t + 4, grow(6.05, 0.6)); play('strings', b.hall, 71, t + 3.5, grow(6.55, 0.5), { bend: 1 }); play('strings', b.hall, 83, t + 5, grow(5.05, 0.42), { bend: 1 });
      all('full', b.hall, [40, 47, 52, 59, 64, 66], t + 5.5, grow(4.55, 0.95), [[0, 300], [3, 1400], [4.5, 8000]]); air(b.deep, t, 'lowpass', [[0, 70], [10, 420]], grow(10.1, 1.1), 1.4);
    },
    /** Home. The whole organ, the whole orchestra, the whole theme. Then it falls away behind us. */
    swell(b, t) {
      hit('impact', b.deep, t, { gain: 1.1 }); sing('full', b.hall, CALL.slice(0, 6), t, 1, 12, 0.42, { last: 2 }); sing('full', b.hall, CALL.slice(0, 6), t, 1, 0, 0.36, { last: 2 }); sing('strings', b.hall, CALL.slice(0, 6), t, 1, 12, 0.36, { soft: 0.12, last: 2 });
      ([[0, 2, [40, 52, 59, 64, 67], 28, 1], [2, 4, [36, 52, 60, 64, 67], 24, 0.92], [4, 7, [43, 50, 59, 62, 67], 31, 0.7], [7, 9, [38, 50, 57, 62, 66], 26, 0.4]] as [number, number, number[], number, number][]).forEach(([x, y, ch, low, k]) => { const len = y - x + 0.35; all('full', b.hall, ch, t + x, held(len, 0.27 * k, 0.05, 0.35)); all('pedal', b.hall, [low, low + 12], t + x, held(len, 0.55 * k, 0.06, 0.35)); all('choir', b.hall, ch.slice(2).map(n => n + 12), t + x, held(len, 0.26 * k, 0.15, 0.35)); all('strings', b.hall, ch.slice(1), t + x, held(len, 0.2 * k, 0.1, 0.35)); });
    },
    /** From galaxy to galaxy, each time a new harmony and more stops, up to the edge, and off it. */
    journey(b, t) {
      const zero = startOf('galaxies'); clock(b, t, zero, zero + 16, s => 0.3 + s * 0.016);
      ([[0, 4.5, [45, 52, 59, 60, 64], 0.45], [4.5, 8.5, [41, 53, 57, 60, 64], 0.7], [8.5, 12.5, [43, 55, 60, 64, 67], 1.1], [12.5, 14.5, [42, 54, 57, 62, 66], 1.7], [14.5, 16.15, [35, 52, 55, 59, 64], 2.5]] as [number, number, number[], number][]).forEach(([x, y, ch, k], i) => {
        const len = y - x + (i < 4 ? 0.4 : 0), run_ = ch.slice(1); flow('flute', b.hall, run_, t + x, t + y, 0.25, () => 0.17 + 0.1 * k, undefined, 12); if (i > 1) flow('full', b.hall, run_, t + x, t + y, i > 2 ? 0.125 : 0.25, () => 0.12 * k, 5200, i > 2 ? 12 : 0);
        play('pedal', b.hall, ch[0], t + x, held(len, 0.4 * k, 0.2, 0.3)); all('strings', b.hall, ch, t + x, held(len, 0.15 * k, 0.6, 0.3), [[0, 1200 + i * 1300]]); if (i) all('full', b.hall, ch, t + x, held(len, 0.13 * k, 0.4, 0.3), [[0, 900 + i * 1500]]); if (i > 1) all('choir', b.hall, run_.map(n => n + 12), t + x, held(len, 0.16 * k, 0.5, 0.3));
      });
      sing('full', b.hall, CALL.slice(0, 6), t + 8.5, 1, 12, 0.26, { grow: 1, last: 0.65 }); for (let s = 12.5; s < 16; s += s < 14.5 ? 0.5 : 0.25) hit('drum', b.dry, t + s, { gain: 0.3 + (s - 12.5) * 0.14, rate: 0.95 }); air(b.dry, t + 13, 'bandpass', [[0, 300], [3.1, 6000]], grow(3.15, 0.2));
    },
    /** The invaders hum our theme, wrong. */
    dread(b, t) {
      all('strings', b.hall, [28, 29, 35], t + 0.5, held(10.6, 0.27, 0.6, 1.5), [[0, 260], [10, 620]]); sing('pedal', b.hall, STOLEN, t + 0.5, 1, -24, 0.55, { soft: 0.15, last: 1.5 }); sing('full', b.hall, STOLEN, t + 0.5, 1, -12, 0.26, { cut: 800, soft: 0.2, last: 1.5 }); sing('choir', b.far, STOLEN, t + 0.5, 1, -12, 0.3, { soft: 0.4, last: 1.5 });
      play('strings', b.hall, 74, t + 4, grow(7, 0.13, 0.2), { bend: 1 }); play('strings', b.hall, 75, t + 4, grow(7, 0.13, 0.2), { bend: 1 }); [2.5, 6.5].forEach((d, i) => hit('roar', b.far, t + d, { gain: 0.3, rate: 0.38 + i * 0.04 }));
    },
    blast(b, t) { duck(b, t, 0.5, 0.5); braam(b, t, 28, 3.4, 0.46); hit('impact', b.fx, t, { gain: 0.7, rate: 0.85 }); },
    jump(b, t) { air(b.fx, t, 'bandpass', [[0, 160], [1.45, 3800], [2, 200]], [[0, 0], [0.7, 0.12], [1.45, 0.7], [2, 0]]); hit('impact', b.fx, t + 1.5, { gain: 0.6, rate: 0.7 }); },
    /** Boots, breath and your own heart, faster and faster. Then it stops. */
    inside(b, t) {
      [0.5, 1.5, 2.5, 3.5, 4.5, 5.25, 6, 6.5, 7, 7.5, 7.875].forEach((s, i) => hit('heart', b.fx, t + s, { gain: 0.8 + i * 0.05 })); all('strings', b.hall, [28, 34], t, held(8.5, 0.22, 2, 0.1), [[0, 420]]); all('strings', b.hall, [85, 86, 91], t + 3, grow(5.45, 0.2)); all('choir', b.hall, [45, 46], t + 2, grow(6.45, 0.3)); play('pedal', b.hall, 28, t + 2.5, grow(5.95, 0.6));
      for (let i = 0; i < 12; i++) sample(i % 3 ? 'armor' : 'growl', b.hall, t + 0.5 + i * 0.62 + Math.random() * 0.3, { gain: i % 3 ? 0.07 : 0.17, rate: 0.6 + Math.random() * 0.6, pan: Math.random() * 1.6 - 0.8 });
    },
    charge(b, t) { for (let i = 0; i < 6; i++) { hit('magIn', b.hall, t + i * 0.5, { gain: 0.2, rate: 0.7, pan: i % 2 ? 0.7 : -0.7 }); play('strings', b.hall, 46 + i * 3, t + i * 0.5, held(5.4 - i * 0.5, 0.06, 0.3, 0.6), { bend: 6 }); } },
    eye(b, t) { braam(b, t, 28, 3.6, 0.7); hit('impact', b.fx, t, { gain: 1.1 }); all('strings', b.hall, [80, 81, 85, 86, 91], t, [[0, 0.34], [0.3, 0.22], [1.9, 0]]); hit('growl', b.fx, t + 0.5, { gain: 1, rate: 0.5 }); hit('roar', b.far, t + 1, { gain: 0.4, rate: 0.5 }); },
    /** Into the eye, and through it. */
    fall(b, t) { air(b.fx, t, 'bandpass', [[0, 120], [1.5, 2600], [2.1, 200]], [[0, 0], [0.8, 0.12], [1.5, 0.6], [2.1, 0]]); play('strings', b.hall, 64, t, grow(1.7, 0.3, 0.2), { bend: 12 }); },
    rush(b, t) {
      ([[0, 1.5, [52, 59, 64, 67]], [1.5, 3, [55, 62, 67, 71]], [3, 4.5, [57, 62, 66, 69]]] as [number, number, number[]][]).forEach(([x, y, ch], i) => { flow('flute', b.hall, ch, t + x, t + y, 0.125, s => 0.22 + (x + s) * 0.05); flow('full', b.hall, ch, t + x, t + y, 0.25, s => 0.05 + (x + s) * 0.055, 1500 + i * 2200, 12); play('pedal', b.hall, ch[0] - 24, t + x, held(1.75, 0.4 + i * 0.16, 0.1, 0.25)); all('strings', b.hall, ch, t + x, held(1.8, 0.12 + i * 0.08, 0.2, 0.3)); });
      air(b.deep, t, 'bandpass', [[0, 80], [4.4, 900]], grow(4.6, 1.2, 0.15)); air(b.dry, t + 1.5, 'bandpass', [[0, 300], [3, 5200]], grow(3.02, 0.14)); all('choir', b.hall, [64, 71, 76], t + 1.5, grow(3.1, 0.3, 0.1));
    },
    /** Inside, the world outside is gone: only pressure, voices, and light rushing by. */
    enter(b, t) {
      hit('impact', b.fx, t, { gain: 1.2, rate: 0.75 }); play('pedal', b.hall, 28, t, held(6.1, 0.5, 0.05, 0.5)); all('choir', b.hall, [64, 66, 71, 73], t, held(6.1, 0.24, 0.5, 0.6)); all('choir', b.far, [76, 78], t + 1, held(5, 0.2, 1.5, 1)); all('strings', b.far, [88, 90], t + 0.5, held(5.5, 0.12, 2, 1)); flow('flute', b.far, [64, 66, 71, 73], t + 0.5, t + 6, 0.25, s => 0.2 + s * 0.03, undefined, 12);
      for (let s = 0.5; s < 5.9; s += 0.5) hit('drum', b.deep, t + s, { gain: 0.35 + s * 0.09, rate: 0.7 }); all('full', b.hall, [40, 52, 59, 64, 66], t + 3, grow(3.1, 0.32, 0.12), [[0, 500], [3, 7000]]); air(b.deep, t, 'lowpass', [[0, 120], [5.9, 420]], grow(6.1, 1, 0.1, 0.3));
    },
    drums(b, t) {
      for (let s = 0, i = 0; s < 7.4; i++) { const strong = Math.abs(s - Math.round(s)) < 0.01; hit('drum', b.dry, t + s, { gain: (strong ? 0.75 : 0.4) + s * 0.05, rate: strong ? 0.92 : 1.2 }); s += s < 2 ? 0.5 : s < 6 ? 0.25 : 0.125; } braam(b, t, 28, 2.4, 0.42); braam(b, t + 2, 31, 2.4, 0.42);
      flow('strings', b.hall, [52, 58, 59, 64], t + 1, t + 7.4, 0.125, s => 0.14 + s * 0.03, 3600); all('strings', b.hall, [76, 77, 82], t + 2, grow(5.45, 0.24)); all('choir', b.hall, [52, 58, 64], t + 2, grow(5.45, 0.34)); all('full', b.hall, [40, 46, 52, 58, 64], t + 3.5, grow(3.95, 0.3), [[0, 600], [3.9, 7000]]); play('pedal', b.hall, 28, t + 4, grow(3.45, 0.7));
    },
    burn(b, t) { air(b.fx, t, 'lowpass', [[0, 140], [1.3, 1700], [3.4, 500]], [[0, 0], [0.5, 0.25], [1.3, 1], [2.2, 0.6], [3.55, 0.15], [3.6, 0]], 0.8); hit('collapse', b.fx, t + 0.6, { gain: 0.7, rate: 0.6 }); },
    bolt(b, t) { duck(b, t, 0.35, 0.6); hit('thunder', b.fx, t, { gain: 1.3, rate: 1.05 }); hit('impact', b.fx, t, { gain: 0.9, rate: 1.3 }); },
    /** The city, one ordinary second. The piano starts the theme again. It does not get to finish. */
    silence(b, t) { play('flute', b.dry, 96, t, held(3.7, 0.018, 0.8, 0.1)); key(64, b.hall, t + 1, 0.6); key(71, b.hall, t + 2.5, 0.6); key(40, b.hall, t + 1, 0.4); hit('heart', b.fx, t + 1, { gain: 0.5 }); hit('heart', b.fx, t + 2, { gain: 0.6 }); hit('heart', b.fx, t + 3, { gain: 0.8 }); air(b.fx, t + 2.25, 'bandpass', [[0, 200], [1.5, 3000]], grow(1.55, 0.36)); },
    void(_, t) { close(bus!, t, 0.09); bus = open(); },
    drop(b, t) { hit('impact', b.fx, t, { gain: 1.4, rate: 0.78 }); hit('collapse', b.fx, t, { gain: 1.1 }); braam(b, t, 28, 4.4, 0.75); play('pedal', b.hall, 16, t, held(5, 0.7, 0.05, 3)); hit('roar', b.hall, t + 1, { gain: 0.45, rate: 0.45 }); },
    war(b, t) {
      const hits = [1, 0, 0.5, 0.65, 0.9, 0, 0.7, 0.5]; for (let i = 0; i < 52; i++) if (hits[i % 8]) hit('drum', b.dry, t + i * 0.25, { gain: hits[i % 8], rate: hits[i % 8] > 0.8 ? 0.9 : 1.2 }); ([[2, 29], [4, 28], [6, 31], [8, 29], [11, 28]] as const).forEach(([s, n]) => braam(b, t + s, n, 2.2, 0.38));
      ([[0, 4, [52, 58, 59, 64]], [4, 8, [53, 58, 60, 65]], [8, 11, [55, 61, 62, 67]], [11, 13, [56, 62, 64, 68]]] as [number, number, number[]][]).forEach(([x, y, ch]) => { flow('strings', b.hall, ch, t + x, t + y, 0.125, () => 0.3, 4200); all('choir', b.hall, [ch[0], ch[1], ch[3]], t + x, held(y - x + 0.2, 0.2, 0.3, 0.3)); }); sing('full', b.hall, STOLEN.slice(0, 6), t + 1, 1.5, -12, 0.3, { cut: 1500, last: 2 });
    },
    strike(b, t, at) { const k = Math.max(0, STRIKES.findIndex(s => Math.abs(startOf('attack') + s - at) < 0.01)), pan = STRIKE_SIDE[k] * 1.3; hit('beam', b.fx, t - 0.1, { gain: 0.45, pan }); duck(b, t, 0.4, 0.45); hit('impact', b.fx, t, { gain: 0.5, rate: 1.25, pan }); hit(k % 3 === 1 ? 'collapse' : 'explosion', b.fx, t, { gain: 1.1, pan, rate: 0.8 + Math.random() * 0.3 }); },
    /** Everybody ran. The noise goes far away, and there is only the piano. */
    lone(_, t) { close(bus!, t, 1.2); bus = open(); const n = bus; part = n; play('strings', n.hall, 40, t + 0.3, held(4.9, 0.2, 1.5, 0.6), { cut: [[0, 700]] }); play('flute', n.dry, 95, t, held(3, 0.02, 0.2, 2.4)); sing('piano', n.hall, CALL.slice(0, 3), t + 1, 1, 0, 0.6); key(40, n.hall, t + 1, 0.5); air(n.fx, t, 'bandpass', [[0, 340], [5, 520]], held(5, 0.09, 2, 1), 1.2); hit('explosion', n.deep, t + 1.25, { gain: 0.35, rate: 0.6 }); hit('heart', n.fx, t + 3, { gain: 0.6 }); hit('heart', n.fx, t + 4, { gain: 0.8 }); },
    pump(b, t) { duck(b, t, 0.3, 0.5); hit('pump', b.fx, t, { gain: 1.5, rate: 0.92 }); },
    /** Almost everyone. The hero takes the theme back, with everything we have. */
    rise(b, t) {
      for (let i = 0; i < 18; i++) hit('drum', b.dry, t + i * 0.25, { gain: 0.5 + i * 0.045, rate: i % 2 ? 1.2 : 0.92 }); sing('full', b.hall, CALL, t, 0.5, 12, 0.36, { last: 0.3, grow: 0.7 }); sing('full', b.hall, CALL, t, 0.5, 0, 0.32, { last: 0.3, grow: 0.7 }); sing('strings', b.hall, CALL, t, 0.5, 12, 0.36, { last: 0.3, grow: 0.7 });
      ([[0, 1.5, [40, 52, 59, 64, 67]], [1.5, 2.75, [42, 50, 57, 62, 66]], [2.75, 3.5, [36, 52, 60, 64, 67]], [3.5, 4.5, [35, 50, 55, 62, 67]]] as [number, number, number[]][]).forEach(([x, y, ch], i) => { const k = 0.7 + i * 0.18, len = y - x + 0.15; play('pedal', b.hall, ch[0], t + x, held(len, 0.55 * k, 0.04, 0.15)); all('full', b.hall, ch, t + x, held(len, 0.24 * k, 0.04, 0.15)); all('choir', b.hall, ch.slice(2), t + x, held(len, 0.26 * k, 0.1, 0.15)); flow('strings', b.hall, ch.slice(1), t + x, t + y, 0.125, () => 0.24 * k); }); air(b.dry, t + 2, 'bandpass', [[0, 400], [2.45, 7000]], grow(2.5, 0.2));
    },
    hit(b, t) { hit('impact', b.fx, t, { gain: 1.3 }); all('full', b.hall, [40, 47, 52, 59, 64, 71, 76], t, held(2.9, 0.34, 0.02, 2.4)); all('pedal', b.hall, [28, 40], t, held(2.9, 0.7, 0.02, 2.4)); all('choir', b.hall, [64, 71, 76], t, held(2.9, 0.3, 0.05, 2.4)); },
  };
  return {
    /** Plays one part. `t` is its exact moment on the sound card's clock, `at` its place in the film. */
    cue(q: Cue, t: number, at: number) {
      if (!bus) bus = open(); const b = bus, [m, e] = LEVEL[q] ?? [1, 1], sub = (to: AudioNode, k: number) => { const g = c.createGain(); g.gain.value = k; g.connect(to); return g; };
      part = b; play_[q]({ ...b, dry: sub(b.dry, m), hall: sub(b.hall, m), far: sub(b.far, m), fx: sub(b.fx, e), deep: sub(b.deep, e) }, t, at); part = null;
    },
    /** Call often: makes the notes that are due soon. */
    turn() { if (!later.length) return; const due = c.currentTime + SOON, now = later.filter(x => x.at < due); if (now.length) { later = later.filter(x => x.at >= due); now.forEach(x => x.go()); } },
    /** Fades everything out, for the end of the film or a skip. */
    end(over: number) { if (!bus) return; const b = bus; bus = null; later = []; close(b, c.currentTime, over); const old = [...live]; setTimeout(() => old.forEach(n => { try { n.stop(); } catch { /* already ended */ } }), over * 1000 + 300); },
  };
}
