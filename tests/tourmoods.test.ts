import { describe, expect, it } from 'vitest';
import { BREATH, breathing, CALM_BAR, createPiece, moodFor, MOODS, noteOf, SEVEN, type Mood, type Moment, type Sheet } from '../src/tour/moods';
import { DEFAULTS, parseSettings } from '../src/ui/settings';

const seeded = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const play = (m: Mood, n: number, heat = 0.1, seed = 7) => { const p = createPiece(m, seeded(seed)), out: (Sheet & { from: number })[] = []; let t = 0; for (let i = 0; i < n; i++) { const s = p.next(heat); out.push({ ...s, from: t }); t += s.long; } return out; };
const at = (m: Partial<Moment>): Moment => ({ choice: 'auto', stage: 'space', region: 'home', place: null, phase: '', heat: 0.1, still: false, visits: 0, ...m });

describe('every piece of music', () => {
  it.each(MOODS.map(m => m.id))('%s: is made of whole bars, and keeps every note inside its reach', m => {
    for (const b of play(m, 60, 0.3)) { expect(b.long).toBeGreaterThan(1.5); expect(b.long).toBeLessThan(12); for (const n of b.notes) { expect(n.at).toBeGreaterThanOrEqual(0); expect(n.at).toBeLessThan(b.long); expect(n.note).toBeGreaterThan(20); expect(n.note).toBeLessThan(100); expect(n.peak).toBeGreaterThan(0); expect(n.peak).toBeLessThanOrEqual(0.6); expect(n.len).toBeGreaterThan(0.5); expect(n.up + n.down).toBeLessThanOrEqual(n.len + 0.6); } }
  });
  it.each(MOODS.map(m => m.id))('%s: has no clock in it', m => {
    // A tick is something struck again and again at even steps. What swells softly is a wave.
    const hits = play(m, 40, 0.05).flatMap(b => b.notes.filter(n => n.up < 0.2).map(n => b.from + n.at)).sort((a, b) => a - b), gaps = hits.slice(1).map((x, i) => x - hits[i]).filter(g => g > 0.05); let run = 1, most = 1; for (let i = 1; i < gaps.length; i++) { run = Math.abs(gaps[i] - gaps[i - 1]) < 0.02 && gaps[i] < 2 ? run + 1 : 1; most = Math.max(most, run); } expect(most).toBeLessThan(4);
  });
  it('they are told apart by name, and each has a few plain words', () => { expect(new Set(MOODS.map(m => m.name)).size).toBe(MOODS.length); for (const m of MOODS) expect(m.name).not.toMatch(/[\u2013\u2014]/); });
  it('only the calm, the night and the seven worlds stay soft whatever happens', () => { for (const m of ['calm', 'night', 'worlds'] as const) for (const b of play(m, 40, 1)) for (const n of b.notes) expect(n.peak).toBeLessThanOrEqual(0.26); });
});

describe('the calm', () => {
  it('breathes six times a minute: longer out than in', () => { expect(CALM_BAR).toBe(10); expect(BREATH.in + BREATH.out).toBe(CALM_BAR); expect(BREATH.out).toBeGreaterThan(BREATH.in); for (const b of play('calm', 20)) expect(b.long).toBe(CALM_BAR); });
  it('its chords open while you breathe in and close while you breathe out', () => { const held = play('calm', 20).flatMap(b => b.notes).filter(n => n.len > 6); expect(held.length).toBeGreaterThan(40); for (const n of held) { expect(n.at + n.up).toBeGreaterThan(BREATH.in * 0.75); expect(n.at + n.up).toBeLessThan(BREATH.in * 1.35); } });
  it('has only friendly notes: a major key without its two sharp corners in the tune', () => { for (const b of play('calm', 60)) for (const n of b.notes) expect([2, 4, 6, 7, 9, 11, 1]).toContain(n.note % 12); });
  it('never plays two bars alike, and is never empty', () => { const b = play('calm', 30).map(x => x.notes.map(n => `${n.note}@${n.at.toFixed(2)}`).join()); expect(new Set(b).size).toBe(30); });
  it('on foot in another world it leaves room for the wind', () => { const b = play('calm', 60, 0.05), quiet = b.filter(x => !x.notes.length).length; expect(quiet).toBeGreaterThan(25); expect(quiet).toBeLessThan(45); });
  it('the ring that shows it grows for the first four seconds and then shrinks, without a jump', () => { expect(breathing(0).k).toBeCloseTo(0); expect(breathing(0.4).k).toBeCloseTo(1); expect(breathing(0.2).into).toBe(true); expect(breathing(0.7).into).toBe(false); let was = 0; for (let i = 0; i <= 200; i++) { const k = breathing(i / 200).k; expect(Math.abs(k - was)).toBeLessThan(0.03); was = k; } expect(was).toBeCloseTo(0, 1); });
});

describe('the song for the night', () => {
  it('sings for a while and then lets the night be heard', () => { const b = play('night', 200), silent = b.map(x => x.notes.length === 0); expect(silent.filter(Boolean).length).toBeGreaterThan(30); expect(silent.filter(x => !x).length).toBeGreaterThan(30); expect(silent[0]).toBe(false); });
  it('slows down at the end of a line, as a singer does', () => { const l = play('night', 16).map(b => b.long); expect(Math.max(...l)).toBeGreaterThan(Math.min(...l) * 1.05); });
});

describe('the song of the seven worlds', () => {
  it('knows their real years, in days', () => { expect(SEVEN.map(w => w.days)).toEqual([1.51, 2.42, 4.05, 6.1, 9.21, 12.35, 18.77]); });
  it('each sounds once in its own year, the outermost as often as it goes round', () => {
    const b = play('worlds', 60), hits = b.flatMap(x => x.notes.filter(n => n.world !== undefined && !n.far).map(n => ({ w: n.world!, t: x.from + n.at }))), long = b.at(-1)!.from + b.at(-1)!.long;
    SEVEN.forEach((w, i) => { const mine = hits.filter(h => h.w === i).map(h => h.t), gap = w.days / SEVEN[0].days * 4; expect(Math.abs(mine.length - long / gap)).toBeLessThan(1.6); for (let j = 1; j < mine.length; j++) expect(mine[j] - mine[j - 1]).toBeCloseTo(gap, 3); });
  });
  it('a longer year is a lower note, and each one and its neighbour are nearly a pure interval', () => {
    const n = SEVEN.map((_, i) => noteOf(i)); for (let i = 1; i < 7; i++) expect(n[i]).toBeLessThan(n[i - 1]); const steps = [8 / 5, 5 / 3, 3 / 2, 3 / 2, 4 / 3, 3 / 2]; steps.forEach((r, i) => expect(Math.abs(n[i] - n[i + 1] - 12 * Math.log2(r))).toBeLessThan(0.25));
  });
});

describe('which music is played', () => {
  it('follows the place by itself', () => {
    expect(moodFor(at({ stage: 'tonight' }))).toBe('night'); expect(moodFor(at({ still: true }))).toBe('calm'); expect(moodFor(at({ stage: 'rooms' }))).toBe('calm'); expect(moodFor(at({ region: 'trappist' }))).toBe('worlds'); expect(moodFor(at({ stage: 'visit', region: 'trappist', place: 'trappist', phase: 'walk' }))).toBe('worlds'); expect(moodFor(at({ stage: 'outside' }))).toBe('dawn'); expect(moodFor(at({ stage: 'launch', heat: 0.8 }))).toBe('journey'); expect(moodFor(at({ stage: 'pad' }))).toBe('journey');
  });
  it('changes from time to time while you travel', () => { const all = [0, 1, 2, 3, 4, 5, 6, 7].map(visits => moodFor(at({ visits }))); expect(new Set(all).size).toBeGreaterThan(2); for (let i = 1; i < all.length; i++) expect(all[i]).not.toBe(all[i - 1]); });
  it('what is fast or dangerous is never sung to sleep', () => { for (const visits of [0, 1, 2, 3, 4, 5]) for (const stage of ['space', 'leap', 'worm', 'dive', 'visit']) expect(['journey', 'dawn']).toContain(moodFor(at({ stage, heat: 0.7, visits }))); });
  it('whoever has chosen is listened to, and only the launch keeps its own', () => { for (const c of MOODS.map(m => m.id)) { expect(moodFor(at({ choice: c }))).toBe(c); expect(moodFor(at({ choice: c, stage: 'tonight' }))).toBe(c); expect(moodFor(at({ choice: c, stage: 'launch', heat: 0.8 }))).toBe('journey'); } });
  it('the choice is kept, and anything odd becomes "by itself"', () => { expect(DEFAULTS.mood).toBe('auto'); expect(parseSettings('{"mood":"calm"}').mood).toBe('calm'); expect(parseSettings('{"mood":"polka"}').mood).toBe('auto'); expect(parseSettings('{}').mood).toBe('auto'); });
});
