import type { WorldId } from './worlds';

export type V3 = [number, number, number];
/** One million-kilometre step: from the Earth to the Sun. Light: kilometres a second. */
export const AU = 149597871, LIGHT = 299792.458;
export type RegionId = 'home' | 'trappist' | 'cancri' | 'wasp' | 'andromeda' | 'whirlpool' | 'sombrero' | 'cartwheel' | 'pillars' | 'hole';
export type PlaceId = 'sun' | 'wormhole' | 'pillars' | 'hole' | 'redsun' | 'yellowsun' | 'whitesun' | 'station' | 'webb' | 'belt' | 'comet' | 'voyager' | WorldId;
export type Group = 'solar' | 'suns' | 'wonders' | 'galaxies';
export interface Place {
  id: PlaceId; name: string; where: string; group: Group; region: RegionId; world?: WorldId; kind: 'world' | 'star' | 'wonder' | /** Something that drifts between the worlds. You cannot land there: you go round it, and it tells its story. */ 'thing';
  /** Size on screen, in Earths, squeezed. km: its real radius. */ r: number; km: number;
  /** Moons: their planet, the real way there in km, and the way on screen. */ of?: PlaceId; orbit?: number; out?: number; angle?: number;
  /** Real way from Earth, in words, for places that are not at home. ly: the same in light-years. */ far: string; ly?: number;
}
export interface Spot extends Place { at: V3 }

/** Radii are squeezed so that the Earth is not a speck beside Jupiter. Their order stays true. */
const size = (km: number) => (km / 6371) ** 0.6;
const at = (id: PlaceId, name: string, where: string, km: number, x: Partial<Place> = {}): Place => ({ id, name, where, km, r: size(km), group: 'solar', region: 'home', kind: 'world', world: id as WorldId, far: '', ...x });
const other = (world: WorldId, name: string, where: string, region: RegionId, km: number, ly: number, far: string, group: Group): Place => ({ id: world, name, where, group, region, world, kind: 'world', km, r: size(km), far, ly });
const thing = (id: PlaceId, name: string, where: string, km: number, r: number, x: Partial<Place> = {}): Place => ({ id, name, where, km, r, group: 'wonders', region: 'home', kind: 'thing', far: '', ...x });
export const PLACES: Place[] = [
  at('sun', 'The Sun', 'Fly through its outer fire', 695700, { kind: 'star', world: undefined, r: 11 }),
  at('mercury', 'Mercury', 'The smallest planet, and the fastest', 2439.7), at('venus', 'Venus', 'Hotter than an oven, under yellow clouds', 6051.8), at('earth', 'Earth', 'Home', 6371),
  at('moon', 'The Moon', 'The only other place people have stood', 1737.4, { of: 'earth', orbit: 384400, out: 3.4, angle: 0.9 }), at('mars', 'Mars', 'The red desert', 3389.5),
  at('jupiter', 'Jupiter', 'The giant. No ground, only clouds', 69911), at('io', 'Io', 'Moon of Jupiter. Volcanoes everywhere', 1821.6, { of: 'jupiter', orbit: 421700, out: 7.4, angle: 2.5 }), at('europa', 'Europa', 'Moon of Jupiter. Ice over an ocean', 1560.8, { of: 'jupiter', orbit: 671000, out: 9.6, angle: 4.4 }),
  at('saturn', 'Saturn', 'The one with the rings', 58232), at('titan', 'Titan', 'Moon of Saturn. Rivers of gas', 2574.7, { of: 'saturn', orbit: 1221870, out: 13.4, angle: 0.7 }), at('enceladus', 'Enceladus', 'Moon of Saturn. Fountains of ice', 252.1, { of: 'saturn', orbit: 238040, out: 10.2, angle: 3.6, r: 0.24 }),
  at('uranus', 'Uranus', 'The planet that rolls on its side', 25362), at('neptune', 'Neptune', 'The fastest winds of all', 24622), at('pluto', 'Pluto', 'Small, far, and with a heart', 1188.3),
  { id: 'trappist', name: 'TRAPPIST-1e', where: 'A different Earth, by a red sun', group: 'suns', region: 'trappist', world: 'trappist', kind: 'world', km: 5861, r: size(5861), far: '41 light-years', ly: 40.7 },
  { id: 'redsun', name: 'TRAPPIST-1', where: 'A small red sun with seven planets', group: 'suns', region: 'trappist', kind: 'star', km: 82900, r: 5, far: '41 light-years', ly: 40.7 },
  { id: 'cancri', name: '55 Cancri e', where: 'A world of lava', group: 'suns', region: 'cancri', world: 'cancri', kind: 'world', km: 11945, r: size(11945), far: '41 light-years', ly: 41 },
  { id: 'yellowsun', name: '55 Cancri', where: 'A sun like ours, very close', group: 'suns', region: 'cancri', kind: 'star', km: 656000, r: 9, far: '41 light-years', ly: 41 },
  { id: 'wasp', name: 'WASP-17 b', where: 'Crystals of quartz in the clouds', group: 'suns', region: 'wasp', world: 'wasp', kind: 'world', km: 131083, r: size(131083), far: '1,300 light-years', ly: 1300 },
  { id: 'whitesun', name: 'WASP-17', where: 'A star hotter than ours', group: 'suns', region: 'wasp', kind: 'star', km: 1043000, r: 10, far: '1,300 light-years', ly: 1300 },
  { id: 'wormhole', name: 'The wormhole', where: 'The door to other galaxies. Imagined', group: 'wonders', region: 'home', kind: 'wonder', km: 2000, r: 3, far: 'Beyond Neptune' },
  thing('station', 'The space station', 'Somebody is always at home', 0.0545, 0.15, { of: 'earth', orbit: 6771, out: 1.95 }), thing('webb', 'The Webb telescope', 'A golden mirror in the shade', 0.0106, 0.3, { of: 'earth', orbit: 1.5e6, out: 6.6 }),
  thing('comet', 'A comet', 'Its tail always points away from the Sun', 4, 0.55), thing('belt', 'The asteroid belt', 'A million rocks, very far apart', 8, 1.1), thing('voyager', 'Voyager 1', 'The farthest thing we ever made', 0.0065, 0.32),
  { id: 'pillars', name: 'The Pillars', where: 'Where new stars are born', group: 'wonders', region: 'pillars', kind: 'wonder', km: 0, r: 1, far: '7,000 light-years', ly: 7000 },
  { id: 'hole', name: 'The black hole', where: 'Circle it. Then fall in', group: 'wonders', region: 'hole', kind: 'wonder', km: 0, r: 1, far: '1,500 light-years', ly: 1500 },
  other('amber', 'Amber', 'A desert under Andromeda. Imagined', 'andromeda', 5100, 2.5e6, '2.5 million light-years', 'galaxies'), other('coral', 'Coral', 'Towers under the Whirlpool. Imagined', 'whirlpool', 5600, 31e6, '31 million light-years', 'galaxies'),
  other('mirror', 'Mirror', 'Still water under the Sombrero. Imagined', 'sombrero', 6000, 28e6, '28 million light-years', 'galaxies'), other('ember', 'Ember', 'Snow under the Cartwheel. Imagined', 'cartwheel', 4300, 500e6, '500 million light-years', 'galaxies'),
];
export const PLACE = Object.fromEntries(PLACES.map(p => [p.id, p])) as Record<PlaceId, Place>;
export const REGIONS: Record<RegionId, { name: string; /** Reached through the wormhole. */ worm: boolean; /** Colour and size of its star. */ sun: [number, number, number]; galaxy?: 'andromeda' | 'whirlpool' | 'sombrero' | 'cartwheel'; title: string; sub: string }> = {
  home: { name: 'Our solar system', worm: false, sun: [1, 0.95, 0.86], title: 'The solar system', sub: 'The planets stand where they really stand today' }, trappist: { name: 'TRAPPIST-1', worm: false, sun: [1, 0.42, 0.18], title: 'TRAPPIST-1', sub: '41 light-years from home' }, cancri: { name: '55 Cancri', worm: false, sun: [1, 0.88, 0.66], title: '55 Cancri', sub: '41 light-years from home' }, wasp: { name: 'WASP-17', worm: false, sun: [1, 0.96, 0.9], title: 'WASP-17', sub: '1,300 light-years from home' },
  andromeda: { name: 'Andromeda', worm: true, sun: [1, 0.76, 0.5], galaxy: 'andromeda', title: 'Andromeda', sub: '2.5 million light-years from home' }, whirlpool: { name: 'The Whirlpool', worm: true, sun: [0.86, 0.92, 1], galaxy: 'whirlpool', title: 'The Whirlpool', sub: '31 million light-years from home' }, sombrero: { name: 'The Sombrero', worm: true, sun: [1, 0.82, 0.64], galaxy: 'sombrero', title: 'The Sombrero', sub: '28 million light-years from home' }, cartwheel: { name: 'The Cartwheel', worm: true, sun: [0.8, 0.88, 1], galaxy: 'cartwheel', title: 'The Cartwheel', sub: '500 million light-years from home' },
  pillars: { name: 'The Pillars', worm: false, sun: [1, 0.9, 0.8], title: 'The Pillars of Creation', sub: '7,000 light-years from home' }, hole: { name: 'The black hole', worm: false, sun: [1, 0.7, 0.4], title: 'A black hole', sub: 'The nearest one we know is 1,500 light-years away' },
};
export const regionOf = (id: PlaceId): RegionId => PLACE[id].region;

// Where the planets are: numbers of NASA's Jet Propulsion Laboratory (approximate positions, 1800 to 2050). Pluto's from its older table.
// au, mean longitude, degrees a century, longitude of the closest point, eccentricity.
const ORBITS: Partial<Record<PlaceId, [number, number, number, number, number]>> = {
  mercury: [0.38709927, 252.2503235, 149472.67411175, 77.45779628, 0.20563593], venus: [0.72333566, 181.9790995, 58517.81538729, 131.60246718, 0.00677672], earth: [1.00000261, 100.46457166, 35999.37244981, 102.93768193, 0.01671123], mars: [1.52371034, -4.55343205, 19140.30268499, -23.94362959, 0.0933941],
  jupiter: [5.202887, 34.39644051, 3034.74612775, 14.72847983, 0.04838624], saturn: [9.53667594, 49.95424423, 1222.49362201, 92.59887831, 0.05386179], uranus: [19.18916464, 313.23810451, 428.48202785, 170.9542763, 0.04725744], neptune: [30.06992276, -55.12002969, 218.45945325, 44.96476227, 0.00859048], pluto: [39.48211675, 238.92903833, 145.20780515, 224.06891629, 0.2488273],
};
const turn = (d: number) => ((d % 360) + 360) % 360, rad = Math.PI / 180;
/** Degrees round the Sun on that day, seen from the north. */
export function longitude(id: PlaceId, day: Date): number { const o = ORBITS[id]; if (!o) return 0; const T = (day.getTime() / 86400000 + 2440587.5 - 2451545) / 36525, l = turn(o[1] + o[2] * T), m = turn(l - o[3]) * rad, e = o[4]; let E = m; for (let i = 0; i < 8; i++) E = m + e * Math.sin(E); return turn(2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2)) / rad + o[3]); }
/** Where a planet really is on that day, seen from the north, in steps from the Earth to the Sun. */
export function placeAt(id: PlaceId, day: Date): [number, number] { const o = ORBITS[id]; if (!o) return [0, 0]; const l = longitude(id, day) * rad, r = o[0] * (1 - o[4] ** 2) / (1 + o[4] * Math.cos(l - o[3] * rad)); return [Math.cos(l) * r, Math.sin(l) * r]; }
/** Distances from the Sun are squeezed with a square root: Neptune is thirty times as far as Earth, on screen five and a half. */
export const squeeze = (au: number): number => 44 * Math.sqrt(au); export const unsqueeze = (u: number): number => (u / 44) ** 2;
const LIFT: Partial<Record<PlaceId, number>> = { mercury: 2.2, venus: -1.2, mars: 1, jupiter: -2, saturn: 3.4, uranus: -2.6, neptune: 2, pluto: 14 };
const far = (id: PlaceId, au: number, day: Date): V3 => { const a = longitude(id, day) * rad, d = squeeze(au); return [Math.cos(a) * d, LIFT[id] ?? 0, -Math.sin(a) * d]; };
/** Where the drifting things are: degrees round the Sun, how far, and how high. The comet and our piece of the belt are put where they are easy to find. Voyager 1 is where it really is: 17 h 14.6 min and 12.4 degrees in the sky, 173 times as far as the Sun. */
const DRIFT: Partial<Record<PlaceId, (day: Date) => V3>> = { comet: day => { const a = (longitude('earth', day) + 34) * rad, d = squeeze(1.42); return [Math.cos(a) * d, 6.5, -Math.sin(a) * d]; }, belt: day => { const a = (longitude('mars', day) + 24) * rad, d = squeeze(2.62); return [Math.cos(a) * d, -1.5, -Math.sin(a) * d]; },
  voyager: () => { const ra = 17.243 * 15 * rad, de = 12.4 * rad, tip = 23.4393 * rad, x = Math.cos(de) * Math.cos(ra), y = Math.cos(de) * Math.sin(ra), z = Math.sin(de), d = squeeze(173.14); return [x * d, (z * Math.cos(tip) - y * Math.sin(tip)) * d, -(y * Math.cos(tip) + z * Math.sin(tip)) * d]; } };
/** The station flies over the day side, and Webb stands straight behind the Earth. The moons stay where they are easy to tell apart. */
const roundAt = (p: Place, day: Date): number => (p.id === 'station' ? (longitude('earth', day) + 180 - 34) * rad : p.id === 'webb' ? longitude('earth', day) * rad : p.angle!);
/** Everything that can be flown to in one region, with its place on screen. The star stands in the middle. */
export function placesFor(region: RegionId, day: Date): Spot[] {
  const list = PLACES.filter(p => p.region === region), out: Spot[] = [], find = (id: PlaceId) => out.find(o => o.id === id)!; if (region === 'home') {
    for (const p of list) { const o = ORBITS[p.id]; if (p.id === 'sun') out.push({ ...p, at: [0, 0, 0] }); else if (p.id === 'wormhole') { const a = (longitude('neptune', day) - 38) * rad, d = squeeze(34); out.push({ ...p, at: [Math.cos(a) * d, 9, -Math.sin(a) * d] }); } else if (DRIFT[p.id]) out.push({ ...p, at: DRIFT[p.id]!(day) }); else if (o) out.push({ ...p, at: far(p.id, o[0], day) }); }
    for (const p of list) if (p.of) { const m = find(p.of), a = roundAt(p, day); out.push({ ...p, at: [m.at[0] + Math.cos(a) * p.out!, m.at[1] + p.out! * 0.09, m.at[2] - Math.sin(a) * p.out!] }); } return out;
  }
  for (const p of list) out.push({ ...p, at: p.kind === 'star' ? [0, 0, 0] : region === 'cancri' ? [22, 0.6, 9] : region === 'wasp' ? [33, 0.8, -12] : region === 'trappist' ? [17, 0.4, -14] : [15, 1, 12] }); return out;
}
const gap = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), real = (p: V3): V3 => { const d = Math.hypot(...p) || 1e-9, k = unsqueeze(d) / d; return [p[0] * k, p[1] * k, p[2] * k]; };
const soft = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
/** The real way from here to the ground of a place, in kilometres. Close by it counts height, far away it counts the true road between the planets. */
export function kmTo(p: V3, b: Spot, all: Spot[]): number {
  const d = gap(p, b.at), high = Math.max(0, d / b.r - 1) * b.km; if (b.region !== 'home') return high * (1 + 30 * soft((d / b.r - 3) / 20)); const m = b.of ? all.find(o => o.id === b.of) : undefined, between = m ? b.orbit! / b.out! * d : 0;
  /* From far away a moon is as far as its planet. */ let wide = Math.max(high, gap(real(p), real((m ?? b).at)) * AU); if (b.kind === 'star') wide = Math.max(high, unsqueeze(d) * AU - b.km); if (m) { const near1 = 1 - soft((gap(p, m.at) - b.out! * 1.4) / (b.out! * 3)); wide = Math.exp(Math.log(Math.max(wide, between, 1)) * (1 - near1) + Math.log(Math.max(between, 1)) * near1); }
  const k = b.kind === 'star' ? soft((d / b.r - 2.08) / 0.36) : soft((d / b.r - 2.2) / (m ? Math.max(1, b.out! * 0.95 / b.r - 2.2) : 14)); return Math.exp(Math.log(Math.max(high, 1e-3)) * (1 - k) + Math.log(Math.max(wide, high, 1e-3)) * k);
}
export const lightTime = (km: number): number => km / LIGHT;
const three = (n: number) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(n, 1))) - 2); return Math.round(n / p) * p; }, comma = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 0 });
export function timeText(s: number): string { if (s < 1) return 'less than a second'; if (s < 90) return `${s < 10 ? s.toFixed(1) : Math.round(s)} seconds`; const m = Math.floor(s / 60); if (m < 60) return `${m} min ${Math.round(s - m * 60)} s`; const all = Math.round(s / 60), h = Math.floor(all / 60); if (h < 48) return `${h} h ${all - h * 60} min`; return `${comma(h / 24)} days`; }
export function distanceText(km: number): string { if (km < 0.95) return `${Math.max(10, Math.round(km * 100) * 10)} m`; if (km < 10) return `${km.toFixed(1)} km`; if (km < 1e6) return `${comma(three(km))} km`; const m = km / 1e6; if (m < 1000) return `${m < 10 ? m.toFixed(1) : Math.round(m)} million km`; return `${(m / 1000).toFixed(1)} billion km`; }
/** Kilometres in a light-year. */
export const LY = LIGHT * 86400 * 365.25;
/** How long the way takes at the speed you have now. The true time, which is why people have stayed so near. */
export function tripText(km: number, kmh: number): string { const s = km / Math.max(kmh, 1e-6) * 3600, y = s / 86400 / 365.25; if (y < 2) return timeText(s); const n = (v: number) => (v < 10 ? v.toFixed(1).replace('.0', '') : comma(three(v))); return y < 1e6 ? `${y < 10 ? n(y) : comma(three(y))} years` : y < 1e9 ? `${n(y / 1e6)} million years` : `${n(y / 1e9)} billion years`; }
/** Light-years, as people say them. */
export function lyText(ly: number): string { return ly >= 1e6 ? `${(ly / 1e6).toFixed(ly < 1e7 ? 1 : 0)} million light-years` : `${comma(ly < 100 ? Math.round(ly) : three(ly))} light-years`; }
export function speedText(kmh: number): string { const c = kmh / 3600 / LIGHT; if (c < 0.05) return `${comma(three(kmh))} km/h`; if (c < 0.995) return `${Math.round(c * 100)}% of light speed`; if (c < 1.5) return 'light speed'; return `${comma(three(c))} × light speed`; }

export interface Speed { name: string; kmh: number; /** How fast the picture goes, in Earths a second. */ units: number; note: string }
const C = LIGHT * 3600;
/** The steps of the throttle. All real numbers; past light speed nobody knows how, and the ship says so. */
export const STEPS: Speed[] = [
  { name: 'Holding', kmh: 0, units: 0, note: 'Engines off' }, { name: 'Orbit speed', kmh: 28000, units: 0.35, note: 'Once round the Earth in 90 minutes' }, { name: 'Escape speed', kmh: 40270, units: 0.9, note: 'Fast enough to leave the Earth for good' }, { name: 'Probe speed', kmh: 700000, units: 2.2, note: 'The fastest machine people have built, near the Sun' },
  { name: 'A tenth of light', kmh: C * 0.1, units: 5, note: 'Around the Earth in 1.3 seconds' }, { name: 'Half of light', kmh: C * 0.5, units: 10, note: 'The stars begin to crowd in front of you' }, { name: 'Light speed', kmh: C, units: 20, note: 'Nothing we know can go faster' }, { name: 'Beyond light', kmh: C * 100, units: 38, note: 'Nobody knows how. The ship does not mind' }, { name: 'Far beyond light', kmh: C * 100000, units: 70, note: 'Imagined, all of it' },
];
export const stepNear = (units: number): number => { let best = 0; STEPS.forEach((s, i) => { if (Math.abs(s.units - units) < Math.abs(STEPS[best].units - units)) best = i; }); return best; };
export const kmhAt = (units: number): number => { let i = 0; while (i < STEPS.length - 2 && units > STEPS[i + 1].units) i++; const a = STEPS[i], b = STEPS[i + 1], t = Math.min(1, Math.max(0, (units - a.units) / (b.units - a.units))); return i === 0 ? b.kmh * t : a.kmh * (b.kmh / a.kmh) ** t; };
/** No long dashes and no strange signs in what people read. */
export const clean = (s: string): boolean => !/[\u2013\u2014]/.test(s);
