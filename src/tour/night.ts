import { ballAt, moonAt, planetAt, rise, SEEN, stand, sunAt, type SkyId } from './heavens';
import type { Home } from './homes';
import { AU, distanceText, timeText } from './map';

/** One night over one town: from a little before sunset to a little after sunrise. */
export interface Night { from: Date; to: Date; down: Date; up: Date; /** The moment you arrive in it. */ start: Date; /** That moment is now. */ now: boolean }
const H = 36e5, height = (id: SkyId, d: Date, h: Home) => stand(ballAt(id, d), d, h.lat, h.lon).up, at = (t: number) => new Date(t);
export function nightOf(now: Date, h: Home): Night {
  // The middle of the night: when the Sun is lowest. The nearest one that is not over yet.
  const t0 = now.getTime(); let low = t0, least = 99; for (let i = -4; i < 24; i += 0.25) { const u = height('sun', at(t0 + i * H), h); if (u < least) { least = u; low = t0 + i * H; } } const day = 24 * H; if (low - t0 > 0) { /* Perhaps we are still in the night that began yesterday. Once the morning is bright, the next one counts. */ const before = low - day; if (before > t0 - 13 * H && height('sun', now, h) < -4 && t0 - before < 12 * H && rise(sunAt, at(before), (t0 - before) / H, h.lat, h.lon, -0.833).up === null) low = before; } else if (height('sun', now, h) > -4) low += day;
  const e = rise(sunAt, at(low - 12 * H), 12, h.lat, h.lon, -0.833), m = rise(sunAt, at(low), 12, h.lat, h.lon, -0.833), down = e.down ? e.down.getTime() : low - (least < -0.8 ? 11 : 3) * H, up = m.up ? m.up.getTime() : low + (least < -0.8 ? 11 : 3) * H, from = down - 0.45 * H, to = up + 0.45 * H, isNow = t0 >= from && t0 <= to && height('sun', now, h) < -4;
  let start = t0; if (!isNow) { start = low; for (let t = from; t < low; t += H / 12) if (height('sun', at(t), h) < -7) { start = t; break; } } return { from: at(from), to: at(to), down: at(down), up: at(up), start: at(start), now: isNow };
}
/** The Sun stays up all night, as it does in the far north in June. */
export const whiteNight = (n: Night, h: Home): boolean => height('sun', at((n.from.getTime() + n.to.getTime()) / 2), h) > -0.8;
/** 0 to 1: how dark it is, by how far the Sun stands under the horizon. */
export const darkness = (up: number): number => { const t = Math.min(1, Math.max(0, (-1.5 - up) / 14)); return t * t * (3 - 2 * t); };
/** Small singers sit in the grass only where the night is mild: near the equator always, farther off only in summer. */
export function grassSings(lat: number, d: Date): number { const day = (d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5, warm = 25 - 0.008 * lat * lat + 0.28 * lat * Math.cos((day - 200) / 365.25 * 2 * Math.PI), t = Math.min(1, Math.max(0, (warm - 11) / 8)); return t * t * (3 - 2 * t); }
/** The order from the Sun outwards, after the Moon. */
export const ROWS: SkyId[] = ['moon', ...SEEN]; export const TITLES: Record<SkyId, string> = { sun: 'The Sun', moon: 'The Moon', mercury: 'Mercury', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptune' };
export interface Row { id: SkyId; name: string; /** From when to when it is up, as parts of the night. */ spans: [number, number][]; /** The bare eye can find it. */ eye: boolean }
const LOW = 1.2;
export function rowsOf(n: Night, h: Home): Row[] { const a = n.from.getTime(), long = n.to.getTime() - a, N = 96; return ROWS.map(id => { const spans: [number, number][] = [], up = Array.from({ length: N + 1 }, (_, i) => height(id, at(a + long * i / N), h) - LOW); let s = up[0] > 0 ? 0 : -1; for (let i = 1; i <= N; i++) { const c = (i - 1 + up[i - 1] / (up[i - 1] - up[i])) / N; if (up[i] > 0 && s < 0) s = c; else if (up[i] <= 0 && s >= 0) { spans.push([s, c]); s = -1; } } if (s >= 0 && s < 1) spans.push([s, 1]); return { id, name: TITLES[id], spans, eye: id !== 'uranus' && id !== 'neptune' }; }); }
/** When it stands best: high up, and the sky dark. null: it does not show itself tonight. */
export function best(id: SkyId, n: Night, h: Home): Date | null { const a = n.from.getTime(), long = n.to.getTime() - a; let top = 0, t: number | null = null; for (let i = 0; i <= 120; i++) { const d = at(a + long * i / 120), u = height(id, d, h), s = height('sun', d, h); if (u < 3 || s > -4) continue; const v = Math.min(u, 55) / 55 + 0.9 * darkness(s) + 0.05; if (v > top) { top = v; t = d.getTime(); } } return t === null ? null : at(t); }

const FACT: Partial<Record<SkyId, string>> = { mercury: 'You are lucky: many people never see it.', venus: 'After the Sun and the Moon, nothing up there is brighter.', mars: 'Robots are driving there right now.', jupiter: 'Through the telescope you see its four big moons.', saturn: 'Look through the telescope. You will not forget it.', uranus: 'Only the telescope shows it: a small green dot, and a world.', neptune: 'Only the telescope finds it. The farthest planet of all.' };
/** What is true of it tonight. */
export function storyOf(id: SkyId, d: Date): string {
  if (id === 'moon') { const m = moonAt(d), old = moonAt(new Date(d.getTime() - 3 * H)).lit, grows = m.lit > old, k = m.lit, face = k < 0.03 ? 'New Moon' : k > 0.97 ? 'Full Moon' : k > 0.44 && k < 0.56 ? 'Half Moon' : k < 0.5 ? 'A thin Moon' : 'More than half a Moon'; return `${face}${k < 0.03 || k > 0.97 ? '' : grows ? ', and it is growing' : ', and it is getting smaller'}. ${distanceText(Math.round(m.au * AU / 1000) * 1000)} away. Twelve people have walked on it.`; }
  if (id === 'sun') return ''; const p = planetAt(id, d), km = p.au * AU; return `${distanceText(km)} away tonight. Its light needs ${timeText(Math.round(km / 299792.458 / 60) * 60).replace(/ 0 s$/, '')}. ${FACT[id] ?? ''}`;
}
