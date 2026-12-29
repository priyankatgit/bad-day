import { DEFAULTS } from '../ui/settings';

/** The way to your ears. Where a browser lets a page make sound by itself, it is on from the start. Everywhere else it begins with the first touch, click or key, wherever that lands. */
export type Hearing = 'waiting' | 'on' | 'off';
export interface Ear { /** From now on the first touch counts, also while the page is still loading. */ wait(): void; /** Asks for sound now. */ open(): AudioContext; readonly context: AudioContext | null; readonly runs: boolean; /** Is told whenever it begins or stops. */ on(f: () => void): void }
const SIGNS = ['pointerup', 'touchend', 'click', 'keydown'], EARLY = { capture: true };
export function createEar(page: EventTarget, make: () => AudioContext): Ear {
  let ac: AudioContext | null = null; const told: (() => void)[] = [], runs = () => ac?.state === 'running';
  const open = () => { if (!ac) { ac = make(); ac.addEventListener('statechange', () => { if (runs()) for (const s of SIGNS) page.removeEventListener(s, open, EARLY); for (const f of told) f(); }); } if (!runs()) ac.resume().catch(() => { /* Not yet. The next touch asks again. */ }); return ac; };
  return { wait() { for (const s of SIGNS) page.addEventListener(s, open, EARLY); }, open, get context() { return ac; }, get runs() { return runs(); }, on(f) { told.push(f); } };
}
/** What the button in the film shows and does. Off is no sound at all, kept with the other settings. */
export const hearing = (ear: Ear, settings: { volume: number }, keep: () => void, open: () => void) => { let loud = settings.volume || DEFAULTS.volume; return { state: (): Hearing => settings.volume <= 0 ? 'off' : ear.runs ? 'on' : 'waiting', open, turn() { if (settings.volume > 0) { loud = settings.volume; settings.volume = 0; } else { settings.volume = loud; open(); } keep(); } }; };
export type Sounds = ReturnType<typeof hearing>;
/** The one everybody shares. On a phone it also plays while the switch at its side is on silent. */
export const ear = createEar(globalThis as unknown as EventTarget, () => { const c = new AudioContext(), talk = (navigator as { audioSession?: { type: string } }).audioSession; if (talk) talk.type = 'playback'; return c; });
