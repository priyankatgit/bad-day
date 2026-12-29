import { expect, it, vi } from 'vitest';
import { createBand, type Note } from '../src/audio/band';
import { createEar, hearing } from '../src/audio/ear';
import { ORDER, ZONES } from '../src/audio/orchestra';
import { swell } from '../src/tour/film';
import { BAR, createTheme } from '../src/tour/theme';

/** A sound card that runs only once it is allowed to. */
class Card extends EventTarget { state = 'suspended'; asked = 0; constructor(public free: () => boolean) { super(); } resume() { this.asked++; return new Promise<void>(ok => { if (this.free()) { this.state = 'running'; this.dispatchEvent(new Event('statechange')); ok(); } }); } }
const set = (free: boolean) => { const page = new EventTarget(), s = { free, made: 0 }, ear = createEar(page, () => { s.made++; return new Card(() => s.free) as unknown as AudioContext; }); return { page, s, ear }; };

it('is on by itself wherever the browser allows it', () => { const { s, ear } = set(true); ear.wait(); expect(s.made).toBe(0); ear.open(); expect(ear.runs).toBe(true); expect(s.made).toBe(1); });
it('begins with the first touch, wherever it lands, also before anything is there to be heard', () => {
  for (const sign of ['pointerup', 'touchend', 'click', 'keydown']) { const { page, s, ear } = set(false), told = vi.fn(); ear.wait(); ear.on(told); page.dispatchEvent(new Event('scroll')); expect(s.made).toBe(0); s.free = true; page.dispatchEvent(new Event(sign)); expect(ear.runs, sign).toBe(true); expect(told).toHaveBeenCalled(); const c = ear.context; expect(ear.open()).toBe(c); expect(s.made).toBe(1); }
});
it('asks again with every touch until it is heard, and then no more', () => {
  const { page, s, ear } = set(false); ear.wait(); const c = ear.open() as unknown as Card; expect(ear.runs).toBe(false); page.dispatchEvent(new Event('keydown')); expect(ear.runs).toBe(false); s.free = true; page.dispatchEvent(new Event('click')); expect(ear.runs).toBe(true); const n = c.asked; /* The page sleeps on purpose: a touch does not wake it. */ c.state = 'suspended'; page.dispatchEvent(new Event('click')); expect(c.asked).toBe(n);
});
it('can be turned off and on again, as loud as before, and the choice is kept', () => {
  const { s, ear } = set(false), settings = { volume: 0.5 }, keep = vi.fn(), open = vi.fn(() => { ear.open(); }), h = hearing(ear, settings, keep, open); expect(h.state()).toBe('waiting'); s.free = true; h.open(); expect(h.state()).toBe('on'); expect(keep).not.toHaveBeenCalled();
  h.turn(); expect(h.state()).toBe('off'); expect(settings.volume).toBe(0); expect(keep).toHaveBeenCalledTimes(1); h.turn(); expect(h.state()).toBe('on'); expect(settings.volume).toBe(0.5); expect(keep).toHaveBeenCalledTimes(2);
});
it('stays off for whoever turned it off last time, and one touch brings it back', () => { const { s, ear } = set(true), settings = { volume: 0 }, h = hearing(ear, settings, () => {}, () => { ear.open(); }); expect(h.state()).toBe('off'); h.turn(); expect(settings.volume).toBe(0.8); expect(h.state()).toBe('on'); expect(s.made).toBe(1); });
it('calls the orchestra in once, early, and no note is lost', () => {
  const hired: { onmessage: ((e: MessageEvent<Note>) => void) | null }[] = [], band = createBand(() => { const w = { onmessage: null }; hired.push(w); return w; }), note = (pitch: number) => ({ data: { voice: 'pedal', pitch } }) as MessageEvent<Note>, got: number[] = []; band.call(); band.call(); expect(hired.length).toBe(1);
  hired[0].onmessage!(note(16)); hired[0].onmessage!(note(20)); band.play(n => got.push(n.pitch)); expect(got).toEqual([16, 20]); hired[0].onmessage!(note(24)); expect(got).toEqual([16, 20, 24]); expect(hired.length).toBe(1);
  const late = createBand(() => { const w = { onmessage: null }; hired.push(w); return w; }); late.play(() => {}); expect(hired.length).toBe(2);
});
it('makes first what the film begins with', () => {
  expect([...ORDER.space].sort()).toEqual(Object.keys(ZONES).sort()); expect([...ORDER.city].sort()).toEqual(Object.keys(ZONES).sort()); const theme = createTheme(() => 0.5), first = new Set<string>(); for (let t = 0; t < 12; t += BAR) for (const n of theme.bar(swell(t))) first.add(n.voice); expect(new Set(ORDER.space.slice(0, first.size))).toEqual(first);
});
