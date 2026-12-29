import { RELICS } from './finds';
import { sightsOf } from './home';
import { PLACE, PLACES, type PlaceId } from './map';
import { OUTSIDE } from './outing';
import { INSIDE } from './rooms';
import { TALES } from './tales';

/** Where you have been, and what you were told there. It never leaves this device. */
export type Log = Partial<Record<PlaceId, { day: string; told: string[] }>>;
const KEY = 'bad-day-logbook', MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], known: Partial<Record<PlaceId, { id: string; name: string; story: string }[]>> = {};
/** All that can be found at a place: what hangs in its sky, and what people left on its ground. */
export function storiesOf(id: PlaceId, day: Date): { id: string; name: string; story: string }[] { const w = PLACE[id].world; return w ? known[id] ??= [...(RELICS[w] ?? []), ...sightsOf(w, day)].map(s => ({ id: s.id, name: s.name, story: s.story })) : id === 'station' ? known[id] ??= [...TALES.station!, ...OUTSIDE, ...INSIDE].map(({ id, name, story }) => ({ id, name, story })) : TALES[id] ?? []; }
export const keepVisit = (l: Log, id: PlaceId, day: string): boolean => { if (l[id]) return false; l[id] = { day, told: [] }; return true; };
export const keepStory = (l: Log, id: PlaceId, story: string, day: string): boolean => { keepVisit(l, id, day); const p = l[id]!; if (p.told.includes(story)) return false; p.told.push(story); return true; };
export const writeLog = (l: Log): string => JSON.stringify(l);
/** Reads it back. What makes no sense is left out, never shown. */
export function parseLog(text: string | null): Log {
  const out: Log = {}; try { const raw = JSON.parse(text ?? '{}') as Record<string, { day?: unknown; told?: unknown }>; if (raw && typeof raw === 'object' && !Array.isArray(raw)) for (const [k, v] of Object.entries(raw)) { const id = k as PlaceId; if (!Object.hasOwn(PLACE, id) || !v || typeof v.day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v.day) || !Array.isArray(v.told)) continue; const real = new Set(storiesOf(id, new Date()).map(s => s.id)); out[id] = { day: v.day, told: [...new Set(v.told.filter((s): s is string => typeof s === 'string' && real.has(s)))] }; } } catch { /* A torn page: begin a new book. */ } return out;
}
export function tally(l: Log, day: Date) { let stories = 0, ofStories = 0, places = 0; for (const p of PLACES) { const all = storiesOf(p.id, day).length; ofStories += all; if (l[p.id]) { places++; stories += Math.min(all, l[p.id]!.told.length); } } return { places, ofPlaces: PLACES.length, stories, ofStories }; }
export const dayText = (d: string): string => { const [y, m, n] = d.split('-').map(Number); return `${n} ${MONTHS[m - 1]} ${y}`; };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** The book itself, kept between journeys. */
export function openLog() {
  let l: Log = {}; try { l = parseLog(localStorage.getItem(KEY)); } catch { /* A private window: it lasts as long as the journey. */ } const save = () => { try { localStorage.setItem(KEY, writeLog(l)); } catch { /* The same. */ } };
  return { get pages() { return l; }, been(id: PlaceId) { if (keepVisit(l, id, today())) save(); }, heard(id: PlaceId, story: string) { if (keepStory(l, id, story, today())) save(); } };
}
export type Logbook = ReturnType<typeof openLog>;
