import { HOLE, type GunId } from '../data/guns';
import { ASCENT, type AscentShot } from '../cinema/ascent';
import type { FlightEvent } from '../sim/flight';
import type { SpaceEvent } from '../sim/space';
import type { Boss } from '../sim/boss';
import type { Game, GameEvent } from '../sim/game';
import type { Vec3 } from '../sim/types';
import type { Settings } from '../ui/settings';
import type { Cue } from '../cinema/timeline';
import type { Story } from './finale';
import { ENDING } from '../sim/space';
import { RATE, type SoundId } from './foundry';
import type { Voice } from './orchestra';
import { createScore, type Note } from './score';

const MAX_VOICES = 44;
/** The last stage: the limiter lifts everything a little, so bring it back, and round off whatever is still too loud instead of tearing it. */
export function softly(c: BaseAudioContext, from: AudioNode): AudioNode {
  const g = c.createGain(), w = c.createWaveShaper(), k = new Float32Array(2049); for (let i = 0; i < k.length; i++) { const x = Math.abs(i / 1024 - 1) * 2, y = x < 0.75 ? x : 0.75 + 0.24 * Math.tanh((x - 0.75) / 0.24); k[i] = i < 1024 ? -y : y; }
  g.gain.value = 0.5 * 0.72; w.curve = k; from.connect(g); g.connect(w); return w;
}
export interface Ear { pos: Vec3; yaw: number }

/** When each part of the climb's music begins. */
const CLIMB: [number, Story][] = [[0, 'adrift'], [ASCENT.leap, 'leap'], [ASCENT.seat, 'waking'], [ASCENT.climb, 'ascend'], [11.5, 'above']];
const SHOTS = { shotgun: 4, minigun: 4, sniper: 4 };
/** Real gun recordings on top of sounds built in the foundry. */
export function createSounds() {
  let ac: AudioContext | null = null, master: GainNode, world: GainNode, dull: BiquadFilterNode, music: GainNode, echo: ConvolverNode, noise: AudioBuffer, crush: WaveShaperNode;
  let voices = 0, spinOsc: OscillatorNode, spinGain: GainNode, holeGain: GainNode, holeTone: OscillatorNode, holeAir: BiquadFilterNode, nextBeat = 0, step = 0, beat = 0, slow = false, sky: { all: GainNode; tone: BiquadFilterNode; saw: OscillatorNode; whine: GainNode; hum: OscillatorNode; wind: GainNode } | null = null, skyHeat = -1, turn = 0, alarmAt = 0, passAt = 0, ship: { all: GainNode; low: OscillatorNode; high: OscillatorNode; air: GainNode; tone: BiquadFilterNode } | null = null, hull: BiquadFilterNode, orbit = false, bars = 0, climbed = 99, breathAt = 0, ended = 0, felled = 0, giant: Boss | null = null;

  const bank = new Map<string, AudioBuffer[]>(), last = new Map<string, number>(), add = (id: string, b: AudioBuffer) => { const l = bank.get(id); if (l) l.push(b); else bank.set(id, [b]); };
  let ambient: GainNode, filmGain: GainNode, score: ReturnType<typeof createScore> | null = null, rainLevel = 1;
  if (typeof Worker !== 'undefined') {
    const w = new Worker(new URL('./forge.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ id: SoundId; data: Float32Array<ArrayBuffer> }>) => { const b = new AudioBuffer({ length: e.data.data.length, sampleRate: RATE, numberOfChannels: 1 }); b.copyToChannel(e.data.data, 0); add(e.data.id, b); };
    const decode = new OfflineAudioContext(1, 1, RATE);
    for (const [gun, n] of Object.entries(SHOTS)) for (let i = 0; i < n; i++) void fetch(`${import.meta.env.BASE_URL}sounds/${gun}${i}.wav`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then(b => decode.decodeAudioData(b)).then(b => add(`real-${gun}`, b)).catch(e => console.warn(`Recording ${gun}${i} missing, using the built sound`, e));
  }
  // The orchestra. It plays the film, and it is there again for the last chapter.
  const notes = new Map<string, Note>(), pitches = new Map<Voice, number[]>();
  if (typeof Worker !== 'undefined') {
    const w = new Worker(new URL('./orchestra.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ voice: Voice; pitch: number; rate: number; left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer>; loop: [number, number] | null }>) => {
      const m = e.data;
      const b = new AudioBuffer({ length: m.left.length, sampleRate: m.rate, numberOfChannels: 2 }); b.copyToChannel(m.left, 0); b.copyToChannel(m.right, 1); notes.set(m.voice + m.pitch, { buffer: b, pitch: m.pitch, loop: m.loop && [m.loop[0] / m.rate, m.loop[1] / m.rate] }); pitches.set(m.voice, [...(pitches.get(m.voice) ?? []), m.pitch]);
    };
  }
  const band = { note(v: Voice, n: number): Note | null { const l = pitches.get(v); if (!l) return null; const p = l.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)); return Math.abs(p - n) > 7 ? null : notes.get(v + p) ?? null; } };
  let zero = 0, clockAt = -1, movedAt = 0;
  /** Plays one take, never the same one twice in a row, each time at a slightly different pitch. */
  const sample = (id: string, out: AudioNode, at: number, o: { gain?: number; rate?: number; pan?: number } = {}) => {
    const l = bank.get(id); if (!l?.length || !ac) return; let k = Math.floor(Math.random() * l.length); if (k === last.get(id)) k = (k + 1) % l.length; last.set(id, k);
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = l[k]; s.playbackRate.value = (o.rate ?? 1) * (0.96 + Math.random() * 0.08); g.gain.value = o.gain ?? 1; s.connect(g); if (o.pan) { const p = ac.createStereoPanner(); p.pan.value = o.pan; g.connect(p); p.connect(out); } else g.connect(out); s.start(at); track(s, at + l[k].duration / s.playbackRate.value + 0.02);
  };

  const setup = () => {
    ac = new AudioContext(); const c = ac;
    const limit = c.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 9; limit.attack.value = 0.002; limit.release.value = 0.16; softly(c, limit).connect(c.destination);
    master = c.createGain(); master.connect(limit);
    dull = c.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 20000; dull.connect(master);
    world = c.createGain(); world.connect(dull); ambient = c.createGain(); ambient.connect(dull); ambient.gain.value = rainLevel; filmGain = c.createGain(); filmGain.connect(master); music = c.createGain(); music.gain.value = 0; music.connect(dull);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) { const t = i / c.sampleRate; x[i] = (Math.random() * 2 - 1) * Math.exp(-t * 2.6) * 0.5; } for (const at of [0.19, 0.41, 0.73]) { const o = Math.floor((at + ch * 0.03) * c.sampleRate); for (let i = 0; i < 2600; i++) x[o + i] += (Math.random() * 2 - 1) * (1 - i / 2600) * 0.9 * (1 - at); } }
    echo = c.createConvolver(); echo.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.34; echo.connect(wet); wet.connect(dull);
    crush = c.createWaveShaper(); const cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) cv[i] = Math.tanh((i / 512 - 1) * 3.6); crush.curve = cv; crush.connect(world); const send = c.createGain(); send.gain.value = 0.55; crush.connect(send); send.connect(echo);
    // Rain and distant city, always on.
    const r = c.createBufferSource(); r.buffer = noise; r.loop = true; const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 5200; hp.Q.value = 0.4; const rg = c.createGain(); rg.gain.value = 0.035; r.connect(hp); hp.connect(rg); rg.connect(ambient); r.start();
    const h = c.createBufferSource(); h.buffer = noise; h.loop = true; h.playbackRate.value = 0.3; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 130; const hg = c.createGain(); hg.gain.value = 0.3; h.connect(lp); lp.connect(hg); hg.connect(ambient); h.start();
    spinOsc = c.createOscillator(); spinOsc.type = 'sawtooth'; spinOsc.frequency.value = 40; const sf = c.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 900; sf.Q.value = 0.8; spinGain = c.createGain(); spinGain.gain.value = 0; spinOsc.connect(sf); sf.connect(spinGain); spinGain.connect(world); spinOsc.start();
    // A black hole holding its breath: two low notes rubbing together, and air rushing round.
    holeGain = c.createGain(); holeGain.gain.value = 0; holeGain.connect(world); const hl = c.createBiquadFilter(); hl.type = 'lowpass'; hl.frequency.value = 210; hl.connect(holeGain); holeTone = c.createOscillator(); holeTone.type = 'sawtooth'; holeTone.frequency.value = 33; const h2 = c.createOscillator(); h2.type = 'sawtooth'; h2.frequency.value = 33.7; holeTone.connect(hl); h2.connect(hl); holeTone.start(); h2.start();
    const hn = c.createBufferSource(); hn.buffer = noise; hn.loop = true; holeAir = c.createBiquadFilter(); holeAir.type = 'bandpass'; holeAir.frequency.value = 300; holeAir.Q.value = 2.2; const ha = c.createGain(); ha.gain.value = 0.9; hn.connect(holeAir); holeAir.connect(ha); ha.connect(holeGain); hn.start();
    // The helicopter: every blade slaps the air, a turbine sings above it, wind rushes past the open doors.
    const all = c.createGain(); all.gain.value = 0; all.connect(world); const slap = c.createGain(), saw = c.createOscillator(), pulse = c.createWaveShaper(), pc = new Float32Array(513); for (let i = 0; i <= 512; i++) { const x = i / 512; pc[i] = x < 0.04 ? x / 0.04 : Math.exp(-(x - 0.04) * 5.2); } pulse.curve = pc; saw.type = 'sawtooth'; saw.frequency.value = 13; saw.connect(pulse); slap.gain.value = 0.1; pulse.connect(slap.gain); saw.start();
    const rn = c.createBufferSource(); rn.buffer = noise; rn.loop = true; const rl = c.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 700; rl.Q.value = 0.8; const thump = c.createOscillator(); thump.frequency.value = 52; const tg = c.createGain(); tg.gain.value = 0.9; rn.connect(rl); rl.connect(slap); thump.connect(tg); tg.connect(slap); const sg = c.createGain(); sg.gain.value = 0.5; slap.connect(sg); sg.connect(all); rn.start(); thump.start();
    const whine = c.createGain(), hum = c.createOscillator(), h3 = c.createOscillator(), wf = c.createBiquadFilter(); whine.gain.value = 0.02; hum.type = 'sawtooth'; hum.frequency.value = 640; h3.type = 'triangle'; h3.frequency.value = 1283; wf.type = 'bandpass'; wf.frequency.value = 1150; wf.Q.value = 1.4; hum.connect(wf); h3.connect(wf); wf.connect(whine); whine.connect(all); hum.start(); h3.start();
    const wn = c.createBufferSource(); wn.buffer = noise; wn.loop = true; wn.playbackRate.value = 0.7; const wb = c.createBiquadFilter(); wb.type = 'bandpass'; wb.frequency.value = 760; wb.Q.value = 0.5; const wind = c.createGain(); wind.gain.value = 0; wn.connect(wb); wb.connect(wind); wind.connect(all); wn.start(); sky = { all, tone: rl, saw, whine, hum, wind };
    // The stolen ship: two low notes that lean on each other, and a throat of fire behind you. There is no air out there, so the battle comes in through the hull.
    const sa = c.createGain(), low = c.createOscillator(), low2 = c.createOscillator(), high = c.createOscillator(), hiG = c.createGain(), st = c.createBiquadFilter(), en = c.createBufferSource(), ef = c.createBiquadFilter(), eg = c.createGain(); sa.gain.value = 0; sa.connect(world); low.type = low2.type = 'sawtooth'; low.frequency.value = 43; low2.frequency.value = 43.4; st.type = 'lowpass'; st.frequency.value = 160; st.Q.value = 1.4; low.connect(st); low2.connect(st); st.connect(sa); high.type = 'triangle'; high.frequency.value = 172; hiG.gain.value = 0.05; high.connect(hiG); hiG.connect(sa); en.buffer = noise; en.loop = true; en.playbackRate.value = 0.5; ef.type = 'lowpass'; ef.frequency.value = 330; eg.gain.value = 0.2; en.connect(ef); ef.connect(eg); eg.connect(sa); low.start(); low2.start(); high.start(); en.start(); ship = { all: sa, low, high, air: eg, tone: st };
    hull = c.createBiquadFilter(); hull.type = 'lowpass'; hull.frequency.value = 460; hull.Q.value = 0.6; const hg2 = c.createGain(); hg2.gain.value = 1.5; hull.connect(hg2); hg2.connect(world);
    const hits = c.createGain(); hits.gain.value = 0.7; hits.connect(master); score = createScore(c, filmGain, hits, sample, band);
  };
  const track = (n: AudioScheduledSourceNode, end: number) => { voices++; n.onended = () => { voices--; }; n.stop(end); };
  const env = (g: GainNode, at: number, peak: number, attack: number, len: number) => { g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + attack + len); };
  const hiss = (out: AudioNode, at: number, type: BiquadFilterType, f0: number, f1: number, q: number, peak: number, len: number, attack = 0.001) => {
    const c = ac!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + attack + len); env(g, at, peak, attack, len); s.connect(f); f.connect(g); g.connect(out); s.start(at, Math.random() * 1.5); track(s, at + attack + len + 0.02);
  };
  const tone = (out: AudioNode, at: number, type: OscillatorType, f0: number, f1: number, peak: number, len: number, attack = 0.001) => {
    const c = ac!, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + attack + len); env(g, at, peak, attack, len); o.connect(g); g.connect(out); o.start(at); track(o, at + attack + len + 0.02);
  };
  /** Quieter with distance, and placed left or right of where the player looks. */
  const place = (p: Vec3, ear: Ear, reach: number, wet = 0.2, out: AudioNode = world): AudioNode => {
    const c = ac!, dx = p.x - ear.pos.x, dz = p.z - ear.pos.z, dist = Math.hypot(dx, dz), g = c.createGain(), pan = c.createStereoPanner(), e = c.createGain();
    g.gain.value = 1 / (1 + (dist / reach) ** 2); pan.pan.value = dist < 0.5 ? 0 : (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / dist * 0.8; e.gain.value = wet; g.connect(pan); pan.connect(out); if (wet) { pan.connect(e); e.connect(echo); } return g;
  };
  /** Recording for the crack and air, built layers for the weight in the chest. */
  const shot = (gun: 'shotgun' | 'minigun' | 'sniper', t: number, real: number, low: number) => { const has = !!bank.get(`real-${gun}`)?.length; sample(`real-${gun}`, world, t, { gain: real }); sample(gun, world, t, { gain: has ? low : 1 }); };
  const guns: Record<GunId, (t: number) => void> = {
    shotgun(t: number) { shot('shotgun', t, 0.95, 0.75); sample('pump', world, t + 0.24, { gain: 0.5 }); sample('casing', world, t + 0.62, { gain: 0.1, rate: 0.7 }); },
    minigun(t: number) { shot('minigun', t, 0.5, 0.42); if (Math.random() < 0.35) sample('casing', world, t + 0.35, { gain: 0.07, pan: 0.4 }); },
    sniper(t: number) { shot('sniper', t, 1.1, 0.95); hiss(echo, t + 0.05, 'bandpass', 900, 300, 0.6, 0.5, 0.5); sample('bolt', world, t + 0.42, { gain: 0.45 }); sample('casing', world, t + 1, { gain: 0.12 }); },
    rocket(t: number) { sample('launch', world, t, { gain: 1 }); sample('launch', echo, t + 0.05, { gain: 0.25 }); sample('pump', world, t + 0.4, { gain: 0.35, rate: 0.7 }); },
    lightning(t: number) { sample('zap', world, t, { gain: 0.5 }); if (Math.random() < 0.3) sample('zap', echo, t, { gain: 0.3 }); },
    plasma(t: number) { sample('pulse', world, t, { gain: 0.55 }); },
    railgun(t: number) { sample('rail', world, t, { gain: 0.95 }); sample('impact', world, t, { gain: 0.45, rate: 1.3 }); sample('bolt', world, t + 0.34, { gain: 0.3, rate: 0.8 }); },
    blackhole(t: number) { sample('beam', world, t, { gain: 0.35, rate: 0.45 }); sample('impact', world, t, { gain: 0.6, rate: 1.2 }); },
  };

  const seq = (game: Game, on: boolean) => {
    const c = ac!, foe = game.boss; if (!on || (foe && foe.phase !== 'fight')) { nextBeat = 0; return; } if (nextBeat < c.currentTime) nextBeat = c.currentTime + 0.05;
    const heat = skyHeat >= 0 ? skyHeat : foe ? 0.4 + foe.act * 0.25 : Math.min(1, game.creatures.length / 16), tick = 60 / 132 / 4;
    while (nextBeat < c.currentTime + 0.12) {
      const t = nextBeat, s = step % 16, bar = Math.floor(step / 16) % 4; if (orbit && s === 0 && heat > 0.25) score?.cue('gallop', t, bars++); if (foe && s === 0) score?.cue('hunted', t, bars++ + foe.act * 1000); const root = [41.2, 41.2, 49, 36.7][bar];
      if (s % 4 === 0) { sample('drum', music, t, { gain: s % 8 ? 0.55 : 0.8 }); hiss(music, t, 'highpass', 3000, 5000, 0.5, 0.1, 0.012); }
      if (heat > 0.12 && (s === 4 || s === 12)) hiss(music, t, 'bandpass', 1700, 1100, 0.7, 0.42, 0.12);
      if (heat > 0.05 && s % 2 === 0) hiss(music, t, 'highpass', 8000, 9000, 0.7, s % 4 === 2 ? 0.13 : 0.06, 0.03);
      if ([0, 3, 6, 8, 11, 14].includes(s)) { const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = root * (s === 14 ? 1.5 : s === 6 ? 2 : 1); f.type = 'lowpass'; f.Q.value = 7; f.frequency.setValueAtTime(220 + heat * 1500, t); f.frequency.exponentialRampToValueAtTime(110, t + 0.16); env(g, t, 0.42, 0.004, 0.17); o.connect(f); f.connect(g); g.connect(music); o.start(t); track(o, t + 0.2); }
      if (heat > 0.6 && s % 2 === 1) tone(music, t, 'square', root * [8, 9.51, 11.99, 9.51][(step >> 1) % 4], root * 8, 0.035, 0.08);
      step++; nextBeat += tick;
    }
  };

  return {
    /** Sound for the opening film. */
    film: {
      cue(q: Cue, at: number) { if (ac) score?.cue(q, Math.max(ac.currentTime + 0.005, zero + at), at); }, end(over: number) { score?.end(over); },
      /** The film is at this second now. */
      start(at: number) { if (!ac) return; zero = ac.currentTime + 0.05 - at; clockAt = -1; movedAt = performance.now(); },
      /** The second of the film the listener hears right now, or null while there is no sound. `film` is where the picture is. */
      heard(film: number): number | null {
        score?.turn(); if (ac?.state !== 'running') return null; const now = performance.now(); if (ac.currentTime !== clockAt) { if (now - movedAt > 500) zero = ac.currentTime - film; clockAt = ac.currentTime; movedAt = now; }
        return now - movedAt > 500 ? null : ac.currentTime - zero - (ac.outputLatency || 0);
      },
      /** 0 in space, 1 in the rainy city. */
      rain(level: number) { if (level === rainLevel) return; rainLevel = level; if (ac) ambient.gain.setTargetAtTime(level, ac.currentTime, 0.4); },
      hold(on: boolean) { if (ac) void (on ? ac.suspend() : ac.resume()); },
    },
    /** The helicopter chapter. */
    air: {
      start() { skyHeat = 0; }, stop() { skyHeat = -1; if (ac && sky) sky.all.gain.setTargetAtTime(0, ac.currentTime, 0.15); },
      /** near 0 to 1: how loud. load 0 to 1: how hard it works. */
      rotor(near: number, load: number, inside: boolean) { if (!ac || !sky) return; const t = ac.currentTime; sky.all.gain.setTargetAtTime(near * 0.62, t, 0.08); sky.tone.frequency.setTargetAtTime((inside ? 520 : 1500) + load * 500, t, 0.15); sky.saw.frequency.setTargetAtTime(12.4 + load * 1.8, t, 0.4); sky.hum.frequency.setTargetAtTime(610 + load * 90, t, 0.5); sky.whine.gain.setTargetAtTime(inside ? 0.022 : 0.05, t, 0.2); sky.wind.gain.setTargetAtTime(inside ? load * load * 0.5 : 0.1, t, 0.2); },
      /** Something tears past the open door. */
      pass(k: number) { if (!ac || k < 0.25 || ac.currentTime < passAt) return; const t = ac.currentTime; passAt = t + 0.6; hiss(world, t, 'bandpass', 2600, 240, 1.1, 0.8 * k, 0.5, 0.09); tone(world, t, 'sawtooth', 420, 90, 0.12 * k, 0.55, 0.08); },
      play(events: FlightEvent[], ear: Ear, state: { hp: number; heat: number }) {
        skyHeat = state.heat; if (!ac) return; const t = ac.currentTime; let small = 0;
        if (state.hp > 0 && state.hp < 35 && t > alarmAt) { alarmAt = t + 0.9; for (const k of [0, 0.16]) tone(world, t + k, 'square', 1480, 1480, 0.055, 0.09, 0.004); }
        for (const e of events) {
          if (e.type === 'shot') { if (turn++ % 2 === 0) shot('minigun', t, 0.34, 0.5); if (e.hit === 'foe' && Math.random() < 0.4) sample('armor', world, t + 0.05, { gain: 0.16, rate: 0.8 }); continue; }
          if (e.type === 'salvo') { for (let i = 0; i < 6; i++) sample('launch', world, t + i * 0.055, { gain: 0.42, rate: 1.15 + i * 0.05, pan: i % 2 ? 0.6 : -0.6 }); continue; }
          if (e.type === 'heliHit') { sample('armor', world, t, { gain: 0.7, rate: 0.6 }); sample('hurt', world, t, { gain: 0.55 }); continue; }
          if (e.type === 'crashed') { sample('explosion', world, t, { gain: 1.2, rate: 0.8 }); sample('collapse', world, t + 0.2, { gain: 0.8 }); sample('heart', world, t + 1, { gain: 0.9, rate: 0.8 }); continue; }
          if (e.type === 'down') { const p = place(e.pos, ear, 90, 0.5); if (e.kind === 'carrier') { sample('explosion', p, t, { gain: 1.3, rate: 0.6 }); sample('collapse', p, t + 0.25, { gain: 1.2, rate: 0.7 }); sample('collapse', p, t + 1.1, { gain: 0.9, rate: 0.9 }); sample('impact', master, t, { gain: 0.8, rate: 0.8 }); sample('roar', p, t + 0.4, { gain: 0.7, rate: 0.55 }); } else { sample('explosion', p, t, { gain: 1, rate: 0.95 + Math.random() * 0.25 }); hiss(p, t + 0.1, 'bandpass', 1900, 260, 2, 0.4, 1.3, 0.15); } continue; }
          if (voices > MAX_VOICES || small > 3) continue;
          if (e.type === 'boom') { small++; sample('explosion', place(e.pos, ear, 80, 0.5), t, { gain: 0.8, rate: 1.1 + Math.random() * 0.2 }); }
          else if (e.type === 'foeFired') { small++; sample('beam', place(e.pos, ear, 60, 0.3), t, { gain: 0.4, rate: 1.35 + Math.random() * 0.3 }); }
          else if (e.type === 'scrape') { sample('armor', world, t, { gain: 1, rate: 0.45 }); sample('armor', world, t + 0.07, { gain: 0.7, rate: 0.6 }); sample('impact', world, t, { gain: 0.35, rate: 1.3 }); }
          else if (e.type === 'airWave') { sample('roar', world, t, { gain: 0.6, rate: 0.6 }); sample('impact', world, t, { gain: 0.6 }); for (const [k, f] of [55, 82.4, 110].entries()) tone(crush, t + k * 0.02, 'sawtooth', f, f * 0.97, 0.22, 1.5, 0.12); }
          else if (e.type === 'airClear' || e.type === 'won') (e.type === 'won' ? [220, 330, 440, 554, 659, 880] : [220, 277, 330, 440]).forEach((f, i) => tone(world, t + i * 0.12, 'triangle', f, f, 0.22, e.type === 'won' ? 1.6 : 0.6, 0.01));
        }
      },
    },
    /** The last chapter. */
    space: {
      /** climb: begin with the way up. Otherwise straight into the battle. */
      start(climb: boolean) { skyHeat = 0; orbit = !climb; bars = ended = 0; step = 0; climbed = climb ? -1 : 99; breathAt = 0; score?.end(0.4); if (!climb) { this.quiet(0); if (ac) { const t = ac.currentTime; sample('roar', hull, t + 0.1, { gain: 0.8, rate: 0.55 }); sample('impact', world, t, { gain: 0.55 }); } } },
      /** ring: let the last notes sound. */
      stop(ring = false) { skyHeat = -1; orbit = false; climbed = 99; if (!ring) { score?.end(0.6); this.quiet(1); } if (!ac) return; const t = ac.currentTime; ship?.all.gain.setTargetAtTime(0, t, 0.3); sky?.all.gain.setTargetAtTime(0, t, 0.15); },
      /** Rain and city: 1 down there, 0 where there is no air. */
      quiet(level: number) { if (Math.abs(level - rainLevel) < 0.02 && level !== 0 && level !== 1) return; if (level === rainLevel) return; rainLevel = level; if (ac) ambient.gain.setTargetAtTime(level, ac.currentTime, 0.3); },
      /** push 0 to 1: how hard it pulls. */
      engine(level: number, push: number) { if (!ac || !ship) return; const t = ac.currentTime; ship.all.gain.setTargetAtTime(level * (0.2 + 0.3 * push), t, 0.12); ship.low.frequency.setTargetAtTime(41 + 17 * push, t, 0.3); ship.high.frequency.setTargetAtTime(164 + 100 * push, t, 0.35); ship.tone.frequency.setTargetAtTime(130 + 330 * push, t, 0.2); ship.air.gain.setTargetAtTime(0.12 + 0.75 * push * push, t, 0.2); },
      climb(t: number, a: AscentShot) {
        if (!ac) return; const now = ac.currentTime + 0.01; score?.turn(); for (const [at, q] of CLIMB) if (t >= at && climbed < at) score?.cue(q, now, at); climbed = t;
        this.quiet(a.space ? Math.min(1, a.air) * 0.6 : 1); this.engine(Math.max(0, Math.min(1, (t - 6.8) / 0.8)), a.push);
        if (sky) { const gone = Math.max(0, 1 - Math.max(0, t - ASCENT.leap) / 1.6), sick = Math.max(0, Math.min(1, (t - 2) / 3.6)); sky.all.gain.setTargetAtTime(0.62 * gone * (1 - 0.35 * sick * Math.random()), ac.currentTime, 0.05); sky.saw.frequency.setTargetAtTime(13 - 6.5 * sick, ac.currentTime, 0.25); sky.hum.frequency.setTargetAtTime(640 - 330 * sick, ac.currentTime, 0.3); sky.wind.gain.setTargetAtTime(t < ASCENT.seat ? 0.12 : 0, ac.currentTime, 0.2); }
        if (t > 2.4 && t < ASCENT.leap && ac.currentTime > alarmAt) { alarmAt = ac.currentTime + 0.9; for (const k of [0, 0.16]) tone(world, ac.currentTime + k, 'square', 1480, 1480, 0.04, 0.09, 0.004); }
      },
      pass(k: number) { if (!ac || k < 0.3 || ac.currentTime < passAt) return; const t = ac.currentTime; passAt = t + 0.6; hiss(hull, t, 'bandpass', 700, 130, 0.9, 1.1 * k, 0.5, 0.09); sample('creak', world, t, { gain: 0.12 * k }); },
      play(events: SpaceEvent[], ear: Ear, state: { hp: number; heat: number; speed: number; end: number }) {
        skyHeat = state.heat; if (!ac) return; const t = ac.currentTime; let small = 0; score?.turn(); this.engine(state.hp <= 0 ? 0 : state.end ? 0.55 : 1, state.hp <= 0 ? 0 : Math.min(1, Math.max(0, state.speed - 0.15)));
        // You hear yourself breathe when it is quiet, or when it hurts.
        if (state.hp > 0 && !state.end && (state.hp < 35 || state.heat < 0.2) && t > breathAt) { const bad = state.hp < 35; breathAt = t + (bad ? 1.5 : 3.6); sample('breath', world, t, { gain: bad ? 0.5 : 0.26, rate: bad ? 1.3 : 1 }); }
        if (state.end && !ended) { ended = 1; orbit = false; score?.end(0.25); score?.cue('undone', t + 0.3, ENDING.shut - 0.3); } if (ended === 1 && state.end >= ENDING.shut) { ended = 2; score?.end(0.05); score?.cue('shut', t + 0.02, 0); } if (ended === 2 && state.end >= ENDING.dawn) { ended = 3; score?.cue('tuesday', t + 0.05, 0); }
        for (const e of events) {
          if (e.type === 'shot') { if (turn++ % 2 === 0) sample('lance', world, t, { gain: 0.5, pan: e.side * 0.35 }); if (e.hit && Math.random() < 0.3) sample('armor', hull, t + 0.05, { gain: 0.5, rate: 0.7 }); continue; }
          if (e.type === 'salvo') { for (let i = 0; i < 6; i++) sample('launch', world, t + i * 0.05, { gain: 0.32, rate: 1.4 + i * 0.05, pan: i % 2 ? 0.6 : -0.6 }); continue; }
          if (e.type === 'craftHit') { sample('hurt', world, t, { gain: 0.7 }); sample('armor', world, t, { gain: 0.5, rate: 0.55 }); if (Math.random() < 0.6) sample('creak', world, t + 0.06, { gain: 0.4, pan: -0.4 }); continue; }
          if (e.type === 'bump') { sample('impact', world, t, { gain: 0.7, rate: 1.2 }); sample('armor', world, t, { gain: 1, rate: 0.4 }); sample('creak', world, t + 0.1, { gain: 0.6 }); continue; }
          if (e.type === 'lost') { sample('explosion', world, t, { gain: 1.2, rate: 0.8 }); sample('collapse', hull, t + 0.2, { gain: 1 }); sample('creak', world, t + 0.3, { gain: 0.8, rate: 0.7 }); sample('heart', world, t + 1, { gain: 0.9, rate: 0.8 }); score?.end(1); orbit = false; continue; }
          if (e.type === 'down') { const p = place(e.pos, ear, e.kind === 'darter' ? 150 : 500, 0, hull); if (e.kind === 'darter') { sample('explosion', p, t, { gain: 1.1, rate: 0.75 + Math.random() * 0.3 }); continue; } sample('explosion', p, t, { gain: 1.5, rate: 0.55 }); sample('collapse', p, t + 0.2, { gain: 1.4, rate: 0.6 }); sample('impact', master, t, { gain: 0.9, rate: 0.75 }); if (e.kind === 'heart') sample('roar', p, t + 0.3, { gain: 1.3, rate: 0.45 }); if (!state.end) score?.cue('triumph', t + 0.12, e.kind === 'heart' ? 0.4 + 0.2 * felled++ : 0.15 * felled++); continue; }
          if (e.type === 'clear') { orbit = false; score?.cue('above', t + 1.4, 0); continue; }
          if (e.type === 'part') { orbit = true; bars = 0; felled = 0; sample('roar', hull, t, { gain: 1, rate: 0.45 }); score?.cue('bent', t + 0.1, 0); continue; }
          if (voices > MAX_VOICES || small > 3) continue;
          if (e.type === 'boom') { small++; sample('explosion', place(e.pos, ear, 130, 0, hull), t, { gain: 0.9, rate: 1.05 + Math.random() * 0.2 }); }
          else if (e.type === 'foeFired') { small++; sample('beam', place(e.pos, ear, 90, 0, hull), t, { gain: 0.7, rate: 1 + Math.random() * 0.3 }); }
        }
      },
    },
    /** Builds the mixing desk early, still silent, so the first click does not stutter. */
    prepare() { try { if (!ac) setup(); } catch { ac = null; } },
    /** Browsers allow sound only after a click. */
    unlock() { try { if (!ac) setup(); void ac!.resume(); } catch { ac = null; } },
    slowMotion(on: boolean) { if (!ac || on === slow) return; slow = on; const t = ac.currentTime; dull.frequency.cancelScheduledValues(t); dull.frequency.setTargetAtTime(on ? 260 : 20000, t, on ? 0.12 : 0.03); if (on) { hiss(master, t, 'bandpass', 2600, 160, 1.2, 0.35, 1.1, 0.02); beat = t + 0.15; } else hiss(master, t, 'lowpass', 300, 9000, 0.7, 0.4, 0.1, 0.08); },
    /** The bullet arriving, heard over everything. */
    impact() { if (!ac) return; const t = ac.currentTime; sample('impact', master, t, { gain: 1.1 }); sample('gore', master, t + 0.02, { gain: 0.9, rate: 0.8 }); },
    thunder() { if (!ac) return; sample('thunder', ambient, ac.currentTime + 0.5 + Math.random(), { gain: 0.7 }); },
    play(events: GameEvent[], ear: Ear) {
      if (!ac) return; const t = ac.currentTime; let hits = 0;
      for (const e of events) {
        if (e.type === 'fired') { guns[e.gun](t); continue; }
        if (e.type === 'playerHit') { sample('hurt', world, t, { gain: 0.95 }); continue; }
        // The giant.
        if (e.type === 'bossStep') { const k = 0.35 + e.step * 0.17; sample('tread', world, t, { gain: k }); sample('tread', echo, t + 0.05, { gain: k * 0.4 }); sample('creak', world, t + 0.25, { gain: 0.05 + 0.03 * e.step, rate: 0.6, pan: Math.random() - 0.5 }); continue; }
        if (e.type === 'bossAct') { sample('titan', world, t, { gain: 1 }); sample('titan', echo, t + 0.04, { gain: 0.35 }); sample('impact', world, t, { gain: 0.6 }); bars = 0; step = 0; continue; }
        if (e.type === 'bossEye') { const p = place(e.pos, ear, 90, 0.35); sample('burst', p, t, { gain: 1.3 }); sample('gore', p, t + 0.03, { gain: 0.8, rate: 0.7 }); sample('titan', p, t + 0.12, { gain: 0.6, rate: 1.7 }); continue; }
        if (e.type === 'bossReel') { score?.end(0.5); sample('titan', world, t + 0.35, { gain: 1.15, rate: 0.92 }); sample('titan', echo, t + 0.4, { gain: 0.5, rate: 0.92 }); sample('shriek', echo, t + 0.6, { gain: 0.35, rate: 0.45 }); continue; }
        if (e.type === 'bossDead') { score?.end(0.4); score?.cue('timber', t + 0.05, 0); sample('titan', world, t + 0.1, { gain: 1.1, rate: 0.72 }); for (let i = 0; i < 9; i++) sample('explosion', place({ x: Math.random() * 90 - 45, y: 60, z: -110 }, ear, 90, 0.6), t + 0.3 + i * 0.55 + Math.random() * 0.4, { gain: 0.5 + Math.random() * 0.3, rate: 0.6 + Math.random() * 0.25 }); for (const k of [2.6, 3.5, 4.4]) sample('creak', world, t + k, { gain: 0.5, rate: 0.3 }); continue; }
        if (e.type === 'bossFell') { sample('tread', master, t, { gain: 1.4, rate: 0.72 }); sample('explosion', world, t, { gain: 1, rate: 0.5 }); sample('collapse', world, t + 0.15, { gain: 1.1, rate: 0.55 }); sample('collapse', echo, t + 0.5, { gain: 0.6, rate: 0.7 }); hiss(world, t + 0.7, 'bandpass', 180, 620, 0.5, 0.6, 2.6, 0.9); score?.end(0.15); score?.cue('fallen', t + 0.25, 0); continue; }
        if (e.type === 'beamFire') { sample('sear', world, t, { gain: 0.95 }); sample('sear', echo, t, { gain: 0.25 }); continue; }
        if (e.type === 'claw') { const p = place(e.pos, ear, 16, 0.4); sample('tread', p, t, { gain: 1.3, rate: 1.45 }); sample('collapse', p, t + 0.03, { gain: 0.6, rate: 1.2 }); sample('armor', p, t, { gain: 0.8, rate: 0.35 }); continue; }
        if (e.type === 'beamWarn') { sample('stare', place(e.pos, ear, 90, 0.3), t, { gain: 0.9 }); continue; }
        if (e.type === 'clawWarn') { sample('swing', place(e.pos, ear, 22, 0.3), t + 0.24, { gain: 1.1 }); continue; }
        if (voices > MAX_VOICES) continue;
        if (e.type === 'bossSpit') { const p = place(e.pos, ear, 60, 0.4); sample('growl', p, t, { gain: 0.9, rate: 0.5 }); sample('gore', p, t + 0.1, { gain: 0.6, rate: 0.8 }); }
        else if (e.type === 'bossHit' && hits++ < 2) { const p = place(e.pos, ear, 60, 0.15); if (e.eye >= 0) sample('flesh', p, t + 0.02, { gain: 0.9, rate: 0.7 }); else sample('armor', p, t + 0.02, { gain: 0.35, rate: 0.6 }); }
        else if (e.type === 'hit' && hits++ < 2) { const p = place(e.pos, ear, 14, 0.08); sample('flesh', p, t + 0.01, { gain: e.weak ? 0.9 : 0.6, rate: 0.9 + Math.random() * 0.25 }); if (e.weak) sample('armor', p, t, { gain: 0.35 }); }
        else if (e.type === 'killed') { const p = place(e.pos, ear, 18, 0.25), small = e.kind === 'splitterling'; if (e.fell) { sample('squeal', p, t, { gain: 0.8, rate: 0.8 }); continue; } sample('gore', p, t, { gain: small ? 0.6 : 1, rate: small ? 1.35 : 1 }); sample(e.kind === 'stalker' ? 'growl' : 'squeal', p, t, { gain: 0.55, rate: small ? 1.5 : e.kind === 'screamer' ? 0.8 : 1 }); }
        else if (e.type === 'blast') {
          if (e.gun === 'plasma') { sample('sizzle', place(e.pos, ear, 16, 0.2), t, { gain: 0.65 }); continue; }
          const p = place(e.pos, ear, 60, 0.55), hole = e.gun === 'blackhole'; sample('explosion', p, t, { gain: hole ? 1 : 1.15, rate: hole ? 0.62 : 1 }); sample('impact', p, t, { gain: hole ? 1.1 : 0.55 }); if (!hole) sample('collapse', p, t + 0.12, { gain: 0.3, rate: 1.3 });
        } else if (e.type === 'opened') { sample('hollow', place(e.pos, ear, 60, 0.5), t, { gain: 1.1 }); }
        else if (e.type === 'scream') sample('shriek', place(e.pos, ear, 60, 0.7), t, { gain: 1 });
        else if (e.type === 'reloadStart') sample('magOut', world, t + 0.08, { gain: 0.6 });
        else if (e.type === 'reloadEnd') sample('magIn', world, t, { gain: 0.65 });
        else if (e.type === 'switched') sample('draw', world, t, { gain: 0.5 });
        else if (e.type === 'overheated') hiss(world, t, 'highpass', 2500, 5200, 1, 0.35, 0.9, 0.05);
        else if (e.type === 'waveStart' && !giant) { sample('roar', world, t, { gain: 0.6, rate: 0.7 }); sample('impact', world, t, { gain: 0.6 }); for (const [k, f] of [55, 82.4, 110].entries()) tone(crush, t + k * 0.02, 'sawtooth', f, f * 0.97, 0.22, 1.5, 0.12); }
        else if (e.type === 'waveCleared') [220, 277, 330, 440].forEach((f, i) => tone(world, t + i * 0.09, 'triangle', f, f, 0.22, 0.6, 0.01));
        else if (e.type === 'playerDied') { if (giant) score?.end(1.2); sample('impact', world, t, { gain: 1 }); sample('heart', world, t + 0.7, { gain: 0.9, rate: 0.8 }); }
      }
    },
    update(game: Game, set: Settings, playing: boolean) {
      if (!ac) return; const t = ac.currentTime; master.gain.setTargetAtTime(set.volume, t, 0.05); filmGain.gain.setTargetAtTime(0.75 * Math.min(1.4, set.music / 0.6), t, 0.1); music.gain.setTargetAtTime(playing && !slow ? set.music * 0.5 : 0, t, playing ? 0.15 : 0.4);
      const w = game.guns.minigun, rail = game.current === 'railgun', spin = !playing ? 0 : rail ? game.guns.railgun.spin : game.current === 'minigun' ? w.spin : 0; spinOsc.frequency.setTargetAtTime(rail ? 120 + spin * spin * 1500 : 40 + spin * 210, t, 0.04); spinGain.gain.setTargetAtTime(spin * 0.16, t, 0.05);
      const h = game.holes[0], k = h ? Math.min(1, h.age / 0.5) : 0, end = h ? (h.age / HOLE.seconds) ** 3 : 0; holeGain.gain.setTargetAtTime(playing && h ? 0.5 * k / (1 + (Math.hypot(h.pos.x - game.player.pos.x, h.pos.z - game.player.pos.z) / 34) ** 2) : 0, t, h ? 0.08 : 0.02); holeTone.frequency.setTargetAtTime(33 + end * 40, t, 0.05); holeAir.frequency.setTargetAtTime(280 + end * 1900 + 90 * Math.sin(t * 9), t, 0.05);
      // Its music begins the moment it is there, and stops with it.
      if (game.boss !== giant) { if (giant && !game.boss && game.phase !== 'won') score?.end(0.6); giant = game.boss; bars = 0; if (giant && playing) { score?.end(0.6); if (!giant.short) score?.cue('looming', t + 0.05, 0); } }
      if (giant || game.phase === 'won') score?.turn(); seq(game, playing && set.music > 0);
      if (slow && t >= beat) { beat = t + 0.68; sample('heart', master, t, { gain: 1 }); }
    },
  };
}
