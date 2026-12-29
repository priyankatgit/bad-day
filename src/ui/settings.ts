/** Which music plays on the tour. auto: it follows the place. */
export type Mood = 'journey' | 'calm' | 'night' | 'dawn' | 'worlds'; const MOOD = ['journey', 'calm', 'night', 'dawn', 'worlds'];
export interface Settings { mood: Mood | 'auto'; volume: number; music: number; sensitivity: number; shake: boolean; flashes: boolean; fullAmmo: boolean; /** Nothing can take your life. */ god: boolean; blood: 'full' | 'reduced' | 'off'; /** What ruined your day. The giant answers to it. */ name: string }
export const DEFAULTS: Settings = { mood: 'auto', volume: 0.8, music: 0.6, sensitivity: 1, shake: true, flashes: true, fullAmmo: true, god: true, blood: 'full', name: 'MONDAY' };
const KEY = 'bad-day-settings';
export const cleanName = (v: unknown): string => (typeof v === 'string' && v.replace(/\s+/g, ' ').trim().toUpperCase().slice(0, 18).trim()) || DEFAULTS.name;
const HTML: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, c => HTML[c]);

export function parseSettings(raw: string | null): Settings {
  let d: Record<string, unknown>;
  try { const v: unknown = JSON.parse(raw ?? ''); if (!v || typeof v !== 'object' || Array.isArray(v)) return { ...DEFAULTS }; d = v as Record<string, unknown>; } catch { return { ...DEFAULTS }; }
  const num = (v: unknown, lo: number, hi: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or);
  return {
    mood: MOOD.includes(d.mood as string) ? d.mood as Mood : 'auto', volume: num(d.volume, 0, 1, DEFAULTS.volume), music: num(d.music, 0, 1, DEFAULTS.music), sensitivity: num(d.sensitivity, 0.2, 3, DEFAULTS.sensitivity),
    shake: typeof d.shake === 'boolean' ? d.shake : DEFAULTS.shake, flashes: typeof d.flashes === 'boolean' ? d.flashes : DEFAULTS.flashes, fullAmmo: typeof d.fullAmmo === 'boolean' ? d.fullAmmo : DEFAULTS.fullAmmo, god: typeof d.god === 'boolean' ? d.god : DEFAULTS.god,
    blood: d.blood === 'full' || d.blood === 'reduced' || d.blood === 'off' ? d.blood : DEFAULTS.blood, name: cleanName(d.name),
  };
}
export const loadSettings = (): Settings => { try { return parseSettings(localStorage.getItem(KEY)); } catch { return { ...DEFAULTS }; } };
export const saveSettings = (s: Settings): void => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: play on without saving */ } };
