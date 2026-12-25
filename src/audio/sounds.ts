import type { Game, GameEvent } from '../sim/game';
import type { Vec3 } from '../sim/types';
import type { Settings } from '../ui/settings';

const MAX_VOICES = 24;
export interface Ear { pos: Vec3; yaw: number }

/** Every sound is generated here: no recordings. */
export function createSounds() {
  let ac: AudioContext | null = null, master: GainNode, world: GainNode, dull: BiquadFilterNode, music: GainNode, echo: ConvolverNode, noise: AudioBuffer, crush: WaveShaperNode;
  let voices = 0, spinOsc: OscillatorNode, spinGain: GainNode, nextBeat = 0, step = 0, beat = 0, slow = false;

  const setup = () => {
    ac = new AudioContext(); const c = ac;
    const limit = c.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 9; limit.attack.value = 0.002; limit.release.value = 0.16; limit.connect(c.destination);
    master = c.createGain(); master.connect(limit);
    dull = c.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 20000; dull.connect(master);
    world = c.createGain(); world.connect(dull); music = c.createGain(); music.gain.value = 0; music.connect(dull);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) { const t = i / c.sampleRate; x[i] = (Math.random() * 2 - 1) * Math.exp(-t * 2.6) * 0.5; } for (const at of [0.19, 0.41, 0.73]) { const o = Math.floor((at + ch * 0.03) * c.sampleRate); for (let i = 0; i < 2600; i++) x[o + i] += (Math.random() * 2 - 1) * (1 - i / 2600) * 0.9 * (1 - at); } }
    echo = c.createConvolver(); echo.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.34; echo.connect(wet); wet.connect(dull);
    crush = c.createWaveShaper(); const cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) cv[i] = Math.tanh((i / 512 - 1) * 3.6); crush.curve = cv; crush.connect(world); const send = c.createGain(); send.gain.value = 0.55; crush.connect(send); send.connect(echo);
    // Rain and distant city, always on.
    const r = c.createBufferSource(); r.buffer = noise; r.loop = true; const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 5200; hp.Q.value = 0.4; const rg = c.createGain(); rg.gain.value = 0.035; r.connect(hp); hp.connect(rg); rg.connect(world); r.start();
    const h = c.createBufferSource(); h.buffer = noise; h.loop = true; h.playbackRate.value = 0.3; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 130; const hg = c.createGain(); hg.gain.value = 0.3; h.connect(lp); lp.connect(hg); hg.connect(world); h.start();
    spinOsc = c.createOscillator(); spinOsc.type = 'sawtooth'; spinOsc.frequency.value = 40; const sf = c.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 900; sf.Q.value = 0.8; spinGain = c.createGain(); spinGain.gain.value = 0; spinOsc.connect(sf); sf.connect(spinGain); spinGain.connect(world); spinOsc.start();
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
  const place = (p: Vec3, ear: Ear, reach: number, wet = 0.2): AudioNode => {
    const c = ac!, dx = p.x - ear.pos.x, dz = p.z - ear.pos.z, dist = Math.hypot(dx, dz), g = c.createGain(), pan = c.createStereoPanner(), e = c.createGain();
    g.gain.value = 1 / (1 + (dist / reach) ** 2); pan.pan.value = dist < 0.5 ? 0 : (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / dist * 0.8; e.gain.value = wet; g.connect(pan); pan.connect(world); pan.connect(e); e.connect(echo); return g;
  };
  const guns = {
    shotgun(t: number) { tone(crush, t, 'sine', 170, 34, 1.5, 0.34); hiss(crush, t, 'lowpass', 7000, 260, 0.6, 1.3, 0.3); hiss(world, t, 'highpass', 3000, 5000, 0.5, 0.5, 0.05); tone(world, t, 'triangle', 62, 28, 0.9, 0.5); hiss(world, t + 0.27, 'bandpass', 1500, 900, 3, 0.4, 0.05); hiss(world, t + 0.42, 'bandpass', 2300, 1500, 4, 0.5, 0.045); tone(world, t + 0.42, 'square', 210, 120, 0.09, 0.03); },
    minigun(t: number) { const r = 0.92 + Math.random() * 0.16; tone(crush, t, 'sine', 210 * r, 52, 0.62, 0.075); hiss(crush, t, 'lowpass', 5200 * r, 700, 0.7, 0.55, 0.065); hiss(world, t, 'highpass', 4500, 7000, 0.5, 0.18, 0.025); },
    sniper(t: number) { hiss(world, t, 'highpass', 1800, 6500, 0.4, 1.3, 0.055); tone(crush, t, 'sine', 330, 30, 1.7, 0.5); hiss(crush, t, 'lowpass', 9500, 160, 0.5, 1.4, 0.55); tone(world, t, 'sine', 52, 26, 1, 0.9); hiss(echo, t + 0.05, 'bandpass', 900, 300, 0.6, 0.9, 0.5); hiss(world, t + 0.4, 'bandpass', 2600, 1800, 5, 0.35, 0.04); hiss(world, t + 0.72, 'bandpass', 1900, 2700, 5, 0.4, 0.04); },
  };
  const voice = (out: AudioNode, t: number, f: number, len: number, peak: number) => { const c = ac!, o = c.createOscillator(), m = c.createOscillator(), mg = c.createGain(), b = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; m.type = 'square'; m.frequency.value = 33 + Math.random() * 40; mg.gain.value = f * 0.45; m.connect(mg); mg.connect(o.frequency); o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f * 0.4, t + len); b.type = 'bandpass'; b.frequency.value = f * 3; b.Q.value = 1.5; env(g, t, peak, 0.01, len); o.connect(b); b.connect(g); g.connect(out); o.start(t); m.start(t); m.stop(t + len + 0.05); track(o, t + len + 0.05); };

  const seq = (game: Game, on: boolean) => {
    const c = ac!; if (!on) { nextBeat = 0; return; } if (nextBeat < c.currentTime) nextBeat = c.currentTime + 0.05;
    const heat = Math.min(1, game.creatures.length / 16), tick = 60 / 132 / 4;
    while (nextBeat < c.currentTime + 0.12) {
      const t = nextBeat, s = step % 16, bar = Math.floor(step / 16) % 4, root = [41.2, 41.2, 49, 36.7][bar];
      if (s % 4 === 0) { tone(music, t, 'sine', 140, 42, 0.8, 0.17); hiss(music, t, 'highpass', 3000, 5000, 0.5, 0.1, 0.012); }
      if (heat > 0.12 && (s === 4 || s === 12)) hiss(music, t, 'bandpass', 1700, 1100, 0.7, 0.42, 0.12);
      if (heat > 0.05 && s % 2 === 0) hiss(music, t, 'highpass', 8000, 9000, 0.7, s % 4 === 2 ? 0.13 : 0.06, 0.03);
      if ([0, 3, 6, 8, 11, 14].includes(s)) { const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = root * (s === 14 ? 1.5 : s === 6 ? 2 : 1); f.type = 'lowpass'; f.Q.value = 7; f.frequency.setValueAtTime(220 + heat * 1500, t); f.frequency.exponentialRampToValueAtTime(110, t + 0.16); env(g, t, 0.42, 0.004, 0.17); o.connect(f); f.connect(g); g.connect(music); o.start(t); track(o, t + 0.2); }
      if (heat > 0.6 && s % 2 === 1) tone(music, t, 'square', root * [8, 9.51, 11.99, 9.51][(step >> 1) % 4], root * 8, 0.035, 0.08);
      step++; nextBeat += tick;
    }
  };

  return {
    /** Browsers allow sound only after a click. */
    unlock() { try { if (!ac) setup(); void ac!.resume(); } catch { ac = null; } },
    slowMotion(on: boolean) { if (!ac || on === slow) return; slow = on; const t = ac.currentTime; dull.frequency.cancelScheduledValues(t); dull.frequency.setTargetAtTime(on ? 260 : 20000, t, on ? 0.12 : 0.03); if (on) { hiss(master, t, 'bandpass', 2600, 160, 1.2, 0.35, 1.1, 0.02); beat = t + 0.15; } else hiss(master, t, 'lowpass', 300, 9000, 0.7, 0.4, 0.1, 0.08); },
    /** The bullet arriving, heard over everything. */
    impact() { if (!ac) return; const t = ac.currentTime; tone(master, t, 'sine', 95, 24, 1.5, 0.9); hiss(master, t, 'lowpass', 2600, 140, 0.8, 0.8, 0.4); hiss(master, t + 0.02, 'bandpass', 700, 220, 2, 0.8, 0.35); },
    thunder() { if (!ac) return; const t = ac.currentTime + 0.5 + Math.random(); hiss(world, t, 'lowpass', 420, 55, 0.6, 0.55, 2.6, 0.06); hiss(echo, t, 'lowpass', 800, 90, 0.5, 0.5, 1.2, 0.03); },
    play(events: GameEvent[], ear: Ear) {
      if (!ac) return; const t = ac.currentTime; let hits = 0;
      for (const e of events) {
        if (e.type === 'fired') { guns[e.gun](t); continue; }
        if (e.type === 'playerHit') { tone(world, t, 'sine', 130, 48, 1, 0.22); hiss(world, t, 'lowpass', 1400, 200, 1, 0.7, 0.14); continue; }
        if (voices > MAX_VOICES) continue;
        if (e.type === 'hit' && hits++ < 2) { const p = place(e.pos, ear, 14, 0.05); hiss(p, t + 0.01, 'bandpass', 900 + Math.random() * 500, 260, 1.4, e.weak ? 0.9 : 0.5, 0.09); if (e.weak) tone(world, t, 'triangle', 1500, 900, 0.16, 0.07); }
        else if (e.type === 'killed') { const p = place(e.pos, ear, 18, 0.25); if (e.fell) { voice(p, t, 420, 0.9, 0.7); continue; } hiss(p, t, 'lowpass', 1700, 160, 1.4, 1, 0.24); tone(p, t, 'sine', 150, 42, 0.7, 0.16); voice(p, t, e.kind === 'splitterling' ? 620 : e.kind === 'stalker' ? 130 : 270, 0.32, 0.5); }
        else if (e.type === 'scream') { const p = place(e.pos, ear, 60, 0.7); voice(p, t, 880, 1.2, 0.9); voice(p, t, 935, 1.1, 0.7); }
        else if (e.type === 'reloadStart') { hiss(world, t + 0.08, 'bandpass', 1500, 900, 4, 0.4, 0.05); hiss(world, t + 0.5, 'bandpass', 1100, 700, 3, 0.35, 0.06); }
        else if (e.type === 'reloadEnd') { hiss(world, t, 'bandpass', 2400, 1500, 5, 0.6, 0.05); tone(world, t, 'square', 240, 130, 0.1, 0.04); }
        else if (e.type === 'switched') hiss(world, t, 'bandpass', 1900, 1200, 3, 0.3, 0.07);
        else if (e.type === 'overheated') hiss(world, t, 'highpass', 2500, 5200, 1, 0.35, 0.9, 0.05);
        else if (e.type === 'waveStart') { for (const [k, f] of [55, 82.4, 110].entries()) tone(crush, t + k * 0.02, 'sawtooth', f, f * 0.97, 0.22, 1.5, 0.12); }
        else if (e.type === 'waveCleared') [220, 277, 330, 440].forEach((f, i) => tone(world, t + i * 0.09, 'triangle', f, f, 0.22, 0.6, 0.01));
        else if (e.type === 'playerDied') { tone(world, t, 'sawtooth', 160, 22, 0.8, 1.8); }
      }
    },
    update(game: Game, set: Settings, playing: boolean) {
      if (!ac) return; const t = ac.currentTime; master.gain.setTargetAtTime(set.volume, t, 0.05); music.gain.setTargetAtTime(playing && !slow ? set.music * 0.5 : 0, t, playing ? 0.15 : 0.4);
      const w = game.guns.minigun, spin = playing && game.current === 'minigun' ? w.spin : 0; spinOsc.frequency.setTargetAtTime(40 + spin * 210, t, 0.04); spinGain.gain.setTargetAtTime(spin * 0.16, t, 0.05);
      seq(game, playing && set.music > 0);
      if (slow && t >= beat) { beat = t + 0.62; tone(master, t, 'sine', 62, 38, 0.9, 0.13); tone(master, t + 0.17, 'sine', 54, 34, 0.6, 0.13); }
    },
  };
}
