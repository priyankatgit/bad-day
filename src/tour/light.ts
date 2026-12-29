import { BAR } from './theme';

/**
 * Race a beam of light. One flight without a cut: to the Moon and back in true time, beside the light to the Sun, past the last planet and the farthest thing we ever sent, to the next star, out of our galaxy and to the next one.
 * At the end the light from the day you were born, and the star it has reached by now.
 * Kilometres everywhere, counted from the Earth along the way of the light. Time is counted in bars, so picture and music share one clock.
 */
export const C = 299792.458, AU = 149597871, SUN = 695700, EARTH = 6371, MOON = 384400, MOONLET = 1737.4, YEAR = 31557600, DAY = 86400, LY = C * YEAR;
/** The next star: how far, and how large. Then our galaxy and its neighbour. */
export const NEXT = 4.2465 * LY, DWARF = 0.154 * SUN, ISLE = 50000 * LY, CORE = 26000 * LY, OTHER = 2.5e6 * LY, OTHERS = 76000 * LY, NEPTUNE = 30.07 * AU;
export type Leg = 'home' | 'moon' | 'ride' | 'run' | 'sun' | 'worlds' | 'voyager' | 'night' | 'next' | 'galaxy' | 'other' | 'back' | 'yours';
export const LEGS: readonly [Leg, number][] = [['home', 4], ['moon', 4], ['ride', 7], ['run', 3], ['sun', 3], ['worlds', 3], ['voyager', 3], ['night', 5], ['next', 3], ['galaxy', 5], ['other', 6], ['back', 4], ['yours', 1]];
const FROM = new Map<Leg, number>(); { let n = 0; for (const [l, b] of LEGS) { FROM.set(l, n); n += b; } }
export const startOf = (l: Leg): number => FROM.get(l)!, longOf = (l: Leg): number => LEGS.find(x => x[0] === l)![1] * BAR;
/** Which part it is, how many seconds of it are over, and how much, 0 to 1. The last one never ends. */
export interface Now { leg: Leg; s: number; k: number }
export function nowAt(t: number): Now { const n = Math.max(0, t) / BAR; let leg: Leg = 'home'; for (const [l] of LEGS) if (n >= startOf(l)) leg = l; const s = Math.max(0, t) - startOf(leg) * BAR; return { leg, s, k: Math.min(1, s / longOf(leg)) }; }
export const nextAt = (t: number): number => { const i = LEGS.findIndex(x => x[0] === nowAt(t).leg); return startOf(LEGS[Math.min(LEGS.length - 1, i + 1)][0]) * BAR; };

const clamp = (x: number) => Math.min(1, Math.max(0, x)), mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (x: number): number => { const k = clamp(x); return k * k * k * (k * (k * 6 - 15) + 10); };
/** From one distance to another, many times as far: every second it grows by about the same share. There by m, and after that it only creeps. */
const grow = (a: number, b: number, k: number, m: number, creep: number) => a * (b / a) ** smooth(k / m) * (1 + creep * clamp((k - m) / (1 - m)) ** 2);
/** How far before the Sun, and before the next star, the clock runs true again. */
export const NEAR_SUN = 4.6 * SUN, NEAR_NEXT = 14 * DWARF, PASS_SUN = 1.5 * SUN, PASS_NEXT = 1.75 * DWARF;
/** Where Voyager 1 is: one day of light away. It got there on 18 November 2026. */
export const VOYAGE = DAY * C;
const RIDDEN = EARTH + C * longOf('ride'), AT_SUN = AU - NEAR_SUN, PAST_SUN = AT_SUN + C * longOf('sun'), WORLDS = 33 * AU, PAST_VOYAGER = VOYAGE * 1.05, PAST_NEXT = NEXT - NEAR_NEXT + C * longOf('next'), PAST_ISLE = 1e5 * LY * 1.12;
/** How far the light has come, once it has been sent on. */
export function headAt(t: number): number {
  const { leg, s, k } = nowAt(t);
  switch (leg) {
    case 'home': case 'moon': return EARTH; case 'ride': return EARTH + C * s;
    case 'run': return RIDDEN + C * s + (AT_SUN - RIDDEN - C * longOf('run')) * smooth(k);
    case 'sun': return AT_SUN + C * s; case 'worlds': return grow(PAST_SUN, WORLDS, k, 1, 0); case 'voyager': return grow(WORLDS, VOYAGE, k, 0.5, 0.05);
    /* First the years go by, faster and faster. Then what is still left melts away until the red star is there. */
    case 'night': { const m = 0.7, half = NEXT / 2; return k < m ? PAST_VOYAGER * (half / PAST_VOYAGER) ** ((k / m) ** 1.7) : NEXT - half * (NEAR_NEXT / half) ** (1 - (1 - (k - m) / (1 - m)) ** 1.8); }
    case 'next': return NEXT - NEAR_NEXT + C * s; case 'galaxy': return grow(PAST_NEXT, 1e5 * LY, k, 0.68, 0.12); case 'other': return grow(PAST_ISLE, OTHER * 0.985, k, 0.72, 0.012); default: return OTHER;
  }
}
/** How many times faster than in life the clock runs. */
export const rateAt = (t: number): number => { const a = nowAt(t - 0.04), b = nowAt(t + 0.04); return a.leg !== b.leg || b.leg === 'home' || b.leg === 'moon' ? 1 : (headAt(t + 0.04) - headAt(t - 0.04)) / 0.08 / C; };
/** The first flash: from the ground to the mirror on the Moon, and back again. 0 to 1 is the way between the two. */
export const WAY = MOON - EARTH - MOONLET, THERE = WAY / C;
export function flashAt(s: number): { x: number; /** 1: there, -1: on its way home, 0: it is over. */ way: 1 | -1 | 0 } { return s < THERE ? { x: s / THERE, way: 1 } : s < 2 * THERE ? { x: 2 - s / THERE, way: -1 } : { x: 0, way: 0 }; }

/** Where the lens is: the point it goes round, how far from it, and from which side. Round 0: ahead of the light, looking back. 90: beside it. 180: behind it, looking ahead. */
export interface Pose { at: number; far: number; round: number; up: number }
/** From one to the other in one clean pull. The lens turns as the picture opens, so what lies far behind stays in sight. */
export function between(a: Pose, b: Pose, k: number): Pose { const far = a.far * (b.far / a.far) ** k, m = Math.abs(b.far / a.far - 1) < 0.01 ? k : (far - a.far) / (b.far - a.far); return { at: a.at + (b.at - a.at) * m, far, round: mix(a.round, b.round, m), up: mix(a.up, b.up, m) }; }
/** Half of the short side of the picture, seen from one kilometre away. */
export const OPEN = 0.268;
/** How far the lens stands back so that something this long fills the long side. long: how many times longer that side is. */
const fit = (x: number, long: number) => x / (OPEN * Math.min(1.9, long));
/** The age for which the last picture is drawn. */
export const YOUNG = 1, OLD = 100, FIRST = 30;
const bubble = (age: number): Pose => ({ at: 0, far: Math.max(4, age) * 5.5 * LY, round: 72, up: 20 });
export function poseAt(t: number, long: number, age = FIRST): Pose {
  const { leg, s, k } = nowAt(t), L = headAt(t), beside: Pose = { at: MOON / 2, far: fit(0.57 * MOON, long), round: 90, up: 7 }, ride = (far: number, round: number): Pose => ({ at: L, far, round, up: 9 }), map = (f = 0.46): Pose => ({ at: f * L, far: fit(0.66 * L, long), round: 66, up: 30 });
  switch (leg) {
    case 'home': return between({ at: 0, far: 3.5 * EARTH, round: 128, up: 12 }, beside, smooth(k / 0.72)); case 'moon': return beside;
    case 'ride': return s < 2.6 ? between(beside, ride(34000, 13), smooth(s / 2.6)) : ride(34000, mix(13, 167, smooth((s - 7.4) / 5.4)));
    case 'run': return ride(34000 * (420000 / 34000) ** smooth(k), 167); case 'sun': return ride(420000, 167); /* First it looks back at the Sun, then it rises over all the worlds. */ case 'worlds': return k < 0.3 ? ride(420000 * 12 ** smooth(k / 0.3), mix(167, 24, smooth(k / 0.3))) : between(ride(420000 * 12, 24), map(), smooth((k - 0.3) / 0.42)); case 'voyager': return map();
    case 'night': return k < 0.24 ? between(map(), ride(60000, 13), smooth(k / 0.24)) : ride(60000, mix(13, 167, smooth((k - 0.46) / 0.2)));
    case 'next': return ride(60000, mix(167, 13, smooth((s - 4.2) / 2.6))); case 'galaxy': return between(ride(60000, 13), map(0.36), smooth(k / 0.34));
    case 'other': return between(map(mix(0.36, 0.5, smooth(k / 0.4))), { at: L, far: fit(1.5 * OTHERS, 1.3), round: 148, up: 24 }, smooth((k - 0.3) / 0.5));
    /* The space between two galaxies is empty. So it first draws back until both of them stand in the picture, and then falls into ours. */ case 'back': { const both: Pose = { ...map(0.5), at: 0.5 * OTHER }; return k < 0.36 ? between({ at: L, far: fit(1.5 * OTHERS, 1.3), round: 148, up: 24 }, both, smooth(k / 0.36)) : between(both, bubble(age), smooth((k - 0.36) / 0.64)); } default: return { ...bubble(age), round: 72 + s * 0.9 };
  }
}
/** Where that is, in kilometres: x along the light, y up, z towards us. */
export const eyeOf = (p: Pose): [number, number, number] => { const a = p.round * Math.PI / 180, b = p.up * Math.PI / 180; return [p.at + p.far * Math.cos(a) * Math.cos(b), p.far * Math.sin(b), p.far * Math.sin(a) * Math.cos(b)]; };

/** Real stars near home that bare eyes can see, but for the very first: where they stand in the sky in degrees, how far, and how hot. The nearest first. */
export interface Near { name: string; ra: number; dec: number; ly: number; heat: number }
export const NEAR: readonly Near[] = ([['Proxima Centauri', 217.43, -62.68, 4.25, 3000], ['Alpha Centauri', 219.9, -60.84, 4.37, 5800], ['Sirius', 101.29, -16.72, 8.6, 9900], ['Epsilon Eridani', 53.23, -9.46, 10.5, 5080], ['Procyon', 114.83, 5.23, 11.5, 6500], ['Tau Ceti', 26.02, -15.94, 11.9, 5340], ['Altair', 297.7, 8.87, 16.7, 7700], ['Eta Cassiopeiae', 12.28, 57.82, 19.3, 5900], ['Vega', 279.23, 38.78, 25, 9600], ['Fomalhaut', 344.41, -29.62, 25.1, 8600], ['Chara', 188.44, 41.36, 27.5, 5900], ['Pollux', 116.33, 28.03, 33.8, 4800], ['Denebola', 177.26, 14.57, 35.9, 8500], ['Arcturus', 213.92, 19.18, 36.7, 4290], ['Capella', 79.17, 46, 42.9, 5000], ['Rasalhague', 263.73, 12.56, 48.6, 8000], ['Alderamin', 319.64, 62.59, 49, 7700], ['Castor', 113.65, 31.89, 51, 10000], ['Caph', 2.29, 59.15, 54.7, 6900], ['Aldebaran', 68.98, 16.51, 65.3, 3900], ['Hamal', 31.79, 23.46, 65.8, 4480], ['Alphecca', 233.67, 26.71, 75, 9700], ['Regulus', 152.09, 11.97, 79.3, 12000], ['Alioth', 193.51, 55.96, 82.6, 9000], ['Gacrux', 187.79, -57.11, 88.6, 3600], ['Algol', 47.04, 40.96, 90, 12000], ['Diphda', 10.9, -17.99, 96.3, 4800]] as [string, number, number, number, number][]).map(([name, ra, dec, ly, heat]) => ({ name, ra, dec, ly, heat }));
/** Which star the light of so many years has just reached: not farther off than the word just allows. Otherwise the last one behind it, and the next one before it. */
export function reached(age: number): { here: Near | null; past: Near | null; ahead: Near | null } { const all = NEAR.slice().sort((a, b) => Math.abs(a.ly - age) - Math.abs(b.ly - age)), here = Math.abs(all[0].ly - age) <= 0.75 ? all[0] : null; return { here, past: NEAR.filter(n => n.ly <= age).at(-1) ?? null, ahead: NEAR.find(n => n.ly > age) ?? null }; }
export function ageLine(age: number, calm: number): string { const { here, past, ahead } = reached(age); return here ? (calm > 6 ? `And the light you see from ${here.name} tonight set out about when you were born.` : `The light from the day you were born is reaching ${here.name} just now.`) : !past ? 'The light from the day you were born is still on its way to the first star.' : ahead ? `The light from the day you were born has passed ${past.name}. Next comes ${ahead.name}.` : `The light from the day you were born has passed ${past.name}.`; }

const comma = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ','), sig = (n: number, d = 2) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - d + 1); return Math.floor(n / p) * p; }, some = (n: number, one: string) => `${comma(n)} ${one}${n === 1 ? '' : 's'}`;
/** How long the light has been under way. */
export function clockText(sec: number): string {
  if (sec < 10) return `${sec.toFixed(1)} s`; if (sec < 60) return `${Math.floor(sec)} s`; if (sec < 3600) return `${Math.floor(sec / 60)} min ${Math.floor(sec % 60)} s`; if (sec < DAY * 0.995) return `${Math.floor(sec / 3600)} h ${Math.floor(sec % 3600 / 60)} min`;
  const d = Math.round(sec / DAY), y = sec / YEAR; if (d < 61) return some(d, 'day'); const all = Math.round(y * 12); if (all < 12) return some(all, 'month'); if (y < 10) { const m = all % 12; return some(Math.floor(all / 12), 'year') + (m ? ` ${some(m, 'month')}` : ''); } return y < 1e6 ? `${comma(sig(y))} years` : `${(y / 1e6).toFixed(1).replace('.0', '')} million years`;
}
export function rateText(r: number): string { if (r < 1.2) return 'Real time'; const n = sig(r, 1); return `${n < 1e6 ? comma(n) : n < 1e9 ? `${comma(n / 1e6)} million` : n < 1e12 ? `${comma(n / 1e9)} billion` : `${comma(n / 1e12)} trillion`} times faster`; }
/** Whole years since Voyager 1 was launched, on 5 September 1977. */
export const voyaged = (day: Date): number => Math.floor((day.getTime() - Date.UTC(1977, 8, 5)) / 1000 / YEAR);
/** A name, large, in the moment it appears: which part, how many seconds into it, what, and how long the light needed. */
export const TITLES: Partial<Record<Leg, [number, string, string]>> = { sun: [0.5, 'The Sun', '8 minutes and 19 seconds'], worlds: [6.2, 'Neptune', '4 hours'], voyager: [3.4, 'Voyager 1', 'One day'], next: [0.3, 'Proxima Centauri', '4 years and 3 months'], galaxy: [7.6, 'The Milky Way', '100,000 years from edge to edge'], other: [9.6, 'Andromeda', '2.5 million years'] };
export function lineAt(t: number, day: Date): string {
  const { leg, s, k } = nowAt(t), on = (a: number, b: number, x: string) => (s > a && s < b ? x : '');
  switch (leg) {
    case 'home': return on(7, 11.4, 'This is how far away the Moon really is.'); case 'moon': return on(3, 11.2, '1.3 seconds there, 1.3 seconds back. Astronauts left a mirror up there for this.');
    case 'ride': return on(2.6, 7.4, 'Nobody can fly beside the light. Here you can.') || on(13.4, 19.9, 'Nothing is faster. And yet nothing seems to move.'); case 'sun': return on(2.4, 8.4, 'The sunlight on your face is always eight minutes old.');
    case 'voyager': return on(4.4, 8.5, `We needed ${voyaged(day)} years to get this far. Nothing we ever made is farther away.`); case 'night': return k > 0.26 && k < 0.47 ? 'That star back there is the Sun.' : k > 0.52 && k < 0.78 ? 'The years go by. There is nothing here.' : '';
    case 'next': return on(2.2, 8.4, 'The next star after our Sun. All the others are farther.'); case 'galaxy': return on(9.4, 14.2, 'Every star you ever saw with bare eyes is in here.'); case 'other': return on(11.4, 17.1, 'Bare eyes can see it. Its light set out when the first humans lived.'); default: return '';
  }
}
/** What the button says: always the next step of the light. */
export const ACTS: Partial<Record<Leg, string>> = { home: 'Send the light', moon: 'On to the Sun', ride: 'Let time run', sun: 'Farther', worlds: 'Farther', voyager: 'Farther', night: 'Farther', next: 'Farther', galaxy: 'Farther', other: 'Back home' };
