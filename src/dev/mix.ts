import * as F from '../audio/foundry';
import { take, ZONES, type Voice } from '../audio/orchestra';
import { createScore, type Note } from '../audio/score';
import { softly } from '../audio/sounds';
import type { Story } from '../audio/finale';
import { CUES, type Cue } from '../cinema/timeline';

const R = 44100, bank = new Map<string, AudioBuffer[]>(), notes = new Map<string, Note>();
const buf = (rate: number, ...d: Float32Array[]) => { const b = new AudioBuffer({ length: d[0].length, sampleRate: rate, numberOfChannels: d.length }); d.forEach((x, k) => b.copyToChannel(x as Float32Array<ArrayBuffer>, k)); return b; };
/** Plays part of the film's sound faster than real time: music, effects and the finished mix on three tracks. */
export async function mix(from: number, to: number, cues: { at: number; cue: Cue | Story; note?: number }[] = CUES): Promise<AudioBuffer> {
  if (!notes.size) { for (const id of Object.keys(F.BANK) as F.SoundId[]) bank.set(id, [0, 1].slice(0, F.BANK[id].takes).map(k => buf(F.RATE, F.render(id, k)))); for (const v of Object.keys(ZONES) as Voice[]) for (const n of ZONES[v]) { const t = take(v, n); notes.set(v + n, { buffer: buf(t.rate, t.left, t.right), pitch: n, loop: t.loop && [t.loop[0] / t.rate, t.loop[1] / t.rate] }); } }
  const c = new OfflineAudioContext(3, Math.ceil((to - from + 0.5) * R), R), m = c.createChannelMerger(3), mono = (n: AudioNode, k: number) => { const g = c.createGain(); g.channelCount = 1; g.channelCountMode = 'explicit'; n.connect(g); g.connect(m, 0, k); };
  const film = c.createGain(), fx = c.createGain(), lim = c.createDynamicsCompressor(); film.gain.value = 0.75; fx.gain.value = 0.7; lim.threshold.value = -14; lim.ratio.value = 9; lim.attack.value = 0.002; lim.release.value = 0.16; film.connect(lim); fx.connect(lim); mono(film, 0); mono(fx, 1); mono(softly(c, lim), 2); m.connect(c.destination);
  const score = createScore(c as unknown as AudioContext, film, fx, (id, out, at, o = {}) => { const l = bank.get(id)!, s = c.createBufferSource(), g = c.createGain(); s.buffer = l[Math.floor(Math.random() * l.length)]; s.playbackRate.value = o.rate ?? 1; g.gain.value = o.gain ?? 1; s.connect(g); g.connect(out); s.start(Math.max(0, at)); }, { note: (v, n) => { const p = ZONES[v].reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)); return Math.abs(p - n) > 7 ? null : notes.get(v + p)!; } });
  const due = new Map<number, typeof cues>(); for (const q of cues) if (q.at >= from - 0.001 && q.at < to) { const k = Math.max(0, Math.floor((q.at - from - 0.3) * R / 128) * 128 / R); due.set(k, [...(due.get(k) ?? []), q]); }
  for (let s = 0.5; s < to - from; s += 0.5) { const k = Math.floor(s * R / 128) * 128 / R; if (!due.has(k)) due.set(k, []); }
  const fire = (l: typeof cues) => l.forEach(q => score.cue(q.cue, Math.max(c.currentTime, q.at - from), q.note ?? q.at));
  for (const [k, l] of due) if (k === 0) fire(l); else void c.suspend(k).then(() => { score.turn(); fire(l); void c.resume(); });
  return c.startRendering();
}
const db = (x: number) => (x < 1e-6 ? -99 : Math.round(20 * Math.log10(x)));
/** Loudness as the ear hears it, one row for every `step` seconds: music, effects, mix, and the highest peak. */
export function levels(b: AudioBuffer, from: number, step: number): string {
  // The two standard loudness filters: a lift for the bright part, and less of the very lowest.
  const weigh = (d: Float32Array) => { const o = new Float32Array(d.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, u1 = 0, u2 = 0, v1 = 0, v2 = 0; for (let i = 0; i < d.length; i++) { const x = d[i], y = 1.5308 * x - 2.6510 * x1 + 1.1691 * x2 + 1.6636 * y1 - 0.7125 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; const v = y - 2 * u1 + u2 + 1.98917 * v1 - 0.98920 * v2; u2 = u1; u1 = y; v2 = v1; v1 = v; o[i] = v; } return o; };
  const ch = [0, 1, 2].map(k => weigh(b.getChannelData(k))), rows: string[] = []; for (let s = 0; (s + step) * R <= b.length; s += step) { const a = Math.floor(s * R), e = Math.floor((s + step) * R), v = ch.map(d => { let q = 0; for (let i = a; i < e; i++) q += d[i] * d[i]; return db(Math.sqrt(q / (e - a))); }); let p = 0; const raw = b.getChannelData(2); for (let i = a; i < e; i++) p = Math.max(p, Math.abs(raw[i])); rows.push(`${(from + s).toFixed(1)}:${v.join('/')}/${p.toFixed(1)}`); } return rows.join(' ');
}
