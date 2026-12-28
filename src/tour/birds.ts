import { placesFor, PLACE, REGIONS, type PlaceId, type RegionId, type V3 } from './map';

/** The numbers behind the bird's eye view: which way, how far, and where the other suns and galaxies really stand.
 *  The map lies in the plane of the planets. North is up on it: space itself has no north. */
const D = Math.PI / 180, len = (v: readonly number[]) => Math.hypot(v[0], v[1], v[2]), sub = (a: readonly number[], b: readonly number[]): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, round = (d: number) => ((d % 360) + 360) % 360, half = (d: number) => round(d + 180) - 180;
export interface Bearing { /** Degrees from north over east. */ deg: number; /** Degrees over the plane of the planets. */ up: number }
export function bearing(from: readonly number[], to: readonly number[]): Bearing { const d = sub(to, from), flat = Math.hypot(d[0], d[2]); return { deg: round(Math.atan2(d[0], -d[2]) / D), up: Math.atan2(d[1], flat) / D }; }
const NAMES = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const compassName = (deg: number): string => NAMES[Math.round(round(deg) / 45) % 8];
/** Where it is, as the pilot would say it. */
export function turnTo(yaw: number, pitch: number, b: Bearing): string { const side = half(b.deg - yaw / D), high = b.up - pitch / D; if (Math.abs(side) < 12 && Math.abs(high) < 12) return 'Straight ahead'; if (Math.abs(high) > 35 && Math.abs(high) > Math.abs(side) * 0.8) return high > 0 ? 'Above you' : 'Below you'; if (Math.abs(side) > 135) return 'Behind you'; return Math.abs(side) < 12 ? (high > 0 ? 'Above you' : 'Below you') : side > 0 ? 'To your right' : 'To your left'; }
/** Its place on the band of the compass, -1 to 1. wide: degrees from the middle to the end. */
export function onStrip(yaw: number, deg: number, wide: number): { x: number; out: boolean } { const d = half(deg - yaw / D) / wide; return { x: Math.min(1, Math.max(-1, d)), out: Math.abs(d) > 1 }; }
/** Its place on the small round map, -1 to 1, with the nose of the ship up. reach: what still fits on the glass. */
export function blip(p: readonly number[], yaw: number, at: readonly number[], reach: number): { x: number; y: number; up: number } { const d = sub(at, p), l = Math.hypot(d[0], d[2]), a = Math.atan2(d[0], -d[2]) - yaw, r = Math.min(1, Math.log1p(l / 5) / Math.log1p(reach / 5)); return { x: Math.sin(a) * r, y: -Math.cos(a) * r, up: d[1] }; }

/** Where they stand in the sky of the Earth: hours, degrees, light-years. The numbers every star catalogue gives. */
export const FAR_SKY: Partial<Record<RegionId, [number, number, number]>> = { trappist: [23.1082, -5.0414, 40.7], cancri: [8.8766, 28.3308, 41], wasp: [15.9975, -28.0617, 1300], pillars: [18.3133, -13.8167, 7000], hole: [17.4781, -0.5811, 1560], andromeda: [0.7123, 41.269, 2.5e6], whirlpool: [13.498, 47.1952, 31e6], sombrero: [12.6665, -11.6231, 28e6], cartwheel: [0.6281, -33.7164, 500e6] };
/** Stars everybody can see from a garden, so that the map feels like home. */
export const KNOWN: [string, number, number, number][] = [['Proxima, the nearest', 14.4953, -62.6795, 4.24], ['Sirius', 6.7525, -16.7161, 8.6], ['Vega', 18.6156, 38.7837, 25], ['Arcturus', 14.261, 19.1824, 37], ['Aldebaran', 4.5987, 16.5093, 65], ['Betelgeuse', 5.9195, 7.4071, 550], ['Rigel', 5.2423, -8.2016, 860], ['The pole star', 2.5303, 89.2641, 433], ['Antares', 16.4901, -26.432, 550]];
/** From hours and degrees to a way on the map. The axis of the Earth leans 23.4 degrees against the plane of the planets. */
export function farDirection(hours: number, degrees: number): V3 { const a = hours * 15 * D, d = degrees * D, e = 23.4393 * D, x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d); return [x, z * Math.cos(e) - y * Math.sin(e), -(y * Math.cos(e) + z * Math.sin(e))]; }
/** Straight up out of the disk of the Milky Way, and the way to its middle. */
export const galacticPole = (): V3 => farDirection(12.8573, 27.128); export const CORE: [number, number, number] = [17.7611, -29.0078, 26000];
/** Light-years on the map: squeezed, or nothing would fit on it. Farther stays farther. */
export const outThere = (ly: number): number => 1100 * (ly / 4.24) ** 0.25;
const real = (r: RegionId): V3 => { const s = FAR_SKY[r]; if (!s) return [0, 0, 0]; const d = farDirection(s[0], s[1]); return [d[0] * s[2], d[1] * s[2], d[2] * s[2]]; };
export const lightYears = (a: RegionId, b: RegionId): number => (a === b ? 0 : len(sub(real(a), real(b))));
/** Where the star of a region stands on the whole map. Our Sun is the middle. */
export function starOf(r: RegionId): V3 { const s = FAR_SKY[r]; if (!s) return [0, 0, 0]; const d = farDirection(s[0], s[1]), k = outThere(s[2]); return [d[0] * k, d[1] * k, d[2] * k]; }
/** Any place of the tour on the whole map. */
export function spotOf(id: PlaceId, day: Date): V3 { const p = PLACE[id], o = starOf(p.region); if (REGIONS[p.region] && (p.region === 'pillars' || p.region === 'hole')) return o; const s = placesFor(p.region, day).find(x => x.id === id)!.at; return [o[0] + s[0], o[1] + s[1], o[2] + s[2]]; }
/** The way to look from one region to another. */
export function skyTo(from: RegionId, to: RegionId, day: Date): V3 { void day; const a = real(from), b = real(to), d = sub(b, a), l = len(d) || 1; return [d[0] / l, d[1] / l, d[2] / l]; }

/** How far the lens stands from what it looks at, step by step. */
export const LEVELS: { name: string; far: number }[] = [{ name: 'Ship', far: 60 }, { name: 'Planets', far: 620 }, { name: 'Suns', far: 11500 }, { name: 'Milky Way', far: 42000 }, { name: 'Galaxies', far: 230000 }];
export const levelAt = (far: number): number => { let best = 0; LEVELS.forEach((l, i) => { if (Math.abs(Math.log(far / l.far)) < Math.abs(Math.log(far / LEVELS[best].far))) best = i; }); return best; };
/** What the lens looks at. Close by it is the ship, then its star, and from very far away our own Sun. */
export function centreFor(ship: V3, star: V3, far: number): V3 { const a = 1 - S(Math.log(110), Math.log(560), Math.log(far)), l = len(star), b = l > 1 ? S(Math.log(l * 0.9), Math.log(l * 3), Math.log(far)) : 0, o = star.map(v => v * (1 - b)) as V3; return [o[0] + (ship[0] - star[0]) * a, o[1] + (ship[1] - star[1]) * a, o[2] + (ship[2] - star[2]) * a]; }
/** The way up: slow beside the ship, then faster and faster. */
export function riseTo(o: V3, k: number): V3 { const l = len(o); if (k <= 0 || l < 1e-6) return [0, 0, 0]; const m = Math.expm1(Math.min(1, k) * Math.log1p(l)) / l; return [o[0] * m, o[1] * m, o[2] * m]; }
/** How wide the view opens: the ship and the place it flies to, both in the picture. */
export const opened = (ship: V3, goal: V3 | null): number => Math.min(900, Math.max(230, goal ? len(sub(goal, ship)) * 1.7 : 60 + len(ship) * 2.6));
/** How far the map turns, and how high the lens must stand, so that a place you have chosen is in the picture: ahead of the ship, not behind the lens. */
export function bringIn(ship: V3, at: V3, yaw: number, far: number): { turn: number; far: number } { const x = at[0] - ship[0], z = at[2] - ship[2], d = Math.hypot(x, at[1] - ship[1], z), off = half((Math.atan2(x, -z) - yaw) / D) * D, most = 0.75; return { turn: Math.abs(off) > most ? off - Math.sign(off) * most : 0, far: Math.max(far, d * 1.55) }; }
