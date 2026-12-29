import { BAR } from './theme';

/**
 * How big is it? Twelve of them in a row, from the Moon to one of the largest stars we know, each beside the one before, all in true size.
 * The lens only ever moves back. Everything is counted in bars of music, so the picture and the sound share one clock.
 */
export type BigId = 'moon' | 'earth' | 'neptune' | 'saturn' | 'jupiter' | 'trappist' | 'sun' | 'sirius' | 'arcturus' | 'rigel' | 'betelgeuse' | 'giant';
export interface Big { id: BigId; name: string; /** From its middle to its edge, in kilometres. */ km: number; /** How far its rings reach. */ reach?: number; /** Under its name. */ sub: string; /** A second later, for those that need a word more. */ line?: string; /** Stars: how hot, in kelvin. */ heat?: number; /** Stars: how fine the grain of their skin is, and how far they are from round. */ grain?: number; lump?: number; bars: number; /** Whose ways round our Sun would fit into it. */ ways?: ('earth' | 'jupiter')[] }
export const SUN = 695700, EARTH = 6371, AU = 149597871;
export const ROW: readonly Big[] = [
  { id: 'moon', name: 'The Moon', km: 1737.4, sub: 'A quarter as wide as the Earth', bars: 3 },
  { id: 'earth', name: 'The Earth', km: EARTH, sub: 'Here you are', bars: 3 },
  { id: 'neptune', name: 'Neptune', km: 24622, sub: 'Four Earths side by side', bars: 2 },
  { id: 'saturn', name: 'Saturn', km: 58232, reach: 140000, sub: 'Nine Earths side by side, without the rings', bars: 2 },
  { id: 'jupiter', name: 'Jupiter', km: 69911, sub: 'Eleven Earths side by side', bars: 2 },
  { id: 'trappist', name: 'TRAPPIST-1', km: 82900, sub: 'A real star, hardly larger than Jupiter', heat: 2566, grain: 1.1, bars: 2 },
  { id: 'sun', name: 'The Sun', km: SUN, sub: '109 Earths side by side', line: 'More than a million Earths would fit into it.', heat: 5772, grain: 1, bars: 3 },
  { id: 'sirius', name: 'Sirius', km: 1.71 * SUN, sub: 'The brightest star in our night', heat: 9900, grain: 1.2, bars: 2 },
  { id: 'arcturus', name: 'Arcturus', km: 25.4 * SUN, sub: '25 Suns side by side', line: 'A star that has grown old. Ours will swell like this too.', heat: 4290, grain: 0.7, bars: 3 },
  { id: 'rigel', name: 'Rigel', km: 78.9 * SUN, sub: 'Nearly 80 Suns side by side', heat: 12100, grain: 0.9, bars: 2 },
  { id: 'betelgeuse', name: 'Betelgeuse', km: 764 * SUN, sub: 'About 760 Suns side by side', line: 'If it stood where our Sun is, the Earth would be deep inside it.', heat: 3600, grain: 0.3, lump: 0.07, ways: ['earth'], bars: 4 },
  { id: 'giant', name: 'WOH G64', km: 1500 * SUN, sub: '1,500 to 2,000 Suns side by side', line: 'Even Jupiter would be inside. A plane would need more than 800 years to fly round it once.', heat: 3400, grain: 0.22, lump: 0.095, ways: ['earth', 'jupiter'], bars: 5 },
];
/** How far from the Sun they go round, in kilometres. */
export const WAYS = { earth: AU, mars: 1.524 * AU, jupiter: 5.203 * AU } as const;
/** After the last one: all the way back, without a sound, and then only the Earth. */
export const BACK = 3, HOME = 5;
export const STARTS: readonly number[] = ROW.reduce<number[]>((l, b) => [...l, l.at(-1)! + b.bars], [0]), UP = STARTS[ROW.length], BARS = UP + BACK + HOME, LONG = BARS * BAR;

const smooth = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * k * (k * (k * 6 - 15) + 10); }, reach = (b: Big) => b.reach ?? b.km;
/** Where the middle of each one lies on the line, in kilometres from the Earth. Between two of them there is a little night, but never more than fits the smaller one. */
export const PLACES: readonly number[] = (() => { const at = [0]; for (let i = 1; i < ROW.length; i++) at.push(at[i - 1] + reach(ROW[i - 1]) + Math.min(2.2 * reach(ROW[i - 1]), 0.35 * ROW[i].km) + reach(ROW[i])); return at.map(x => x - at[1]); })();
/** Half of the short side of the picture, in kilometres, and which point of the line lies in its middle. */
export interface View { half: number; at: number }
const share = (upright: boolean) => (upright ? 0.74 : 0.6), past = (upright: boolean) => (upright ? 0.05 : 0.15), CREEP = 1.045;
/** Each one at rest: it fills most of the picture, a little past the middle, so that the last one still has room. */
export function restOf(i: number, upright: boolean): View { let half = 0; for (let k = 0; k <= i; k++) half = Math.max(half * 1.07, ROW[k].km / share(upright), reach(ROW[k]) / 0.96); return { half, at: PLACES[i] - past(upright) * half }; }
/** From one view to another. One point of the picture stays where it is, so it is one clean pull of the lens and never a slide. */
function between(a: View, b: View, k: number): View { const half = a.half * (b.half / a.half) ** k, r = b.half / a.half; return { half, at: a.at + (b.at - a.at) * (Math.abs(r - 1) < 1e-3 ? k : (half - a.half) / (b.half - a.half)) }; }
/** How long the lens needs to reach number i, in seconds. */
export const moveOf = (i: number): number => (i === 0 ? 4.6 : Math.min(3.3, 2.2 + 0.26 * Math.log(ROW[i].km / ROW[i - 1].km)));
export type Part = 'up' | 'back' | 'home';
export interface Now { part: Part; /** Which one, counted from the Moon. */ i: number; /** Seconds since its turn began. */ since: number; /** 0 to 1: how far the lens is on its way there. */ k: number }
export function nowAt(t: number): Now { const s = Math.max(0, t), n = s / BAR; if (n >= UP + BACK) return { part: 'home', i: 1, since: s - (UP + BACK) * BAR, k: 1 }; if (n >= UP) return { part: 'back', i: ROW.length - 1, since: s - UP * BAR, k: (n - UP) / BACK }; let i = 0; while (n >= STARTS[i + 1]) i++; const since = s - STARTS[i] * BAR; return { part: 'up', i, since, k: Math.min(1, since / moveOf(i)) }; }
/** The Earth at the end: small, and nothing else near it. */
const homeOf = (upright: boolean): View => ({ half: EARTH / (upright ? 0.36 : 0.27), at: 0 });
export function viewAt(t: number, upright: boolean): View {
  const n = nowAt(t), slow = (v: View, i: number, k: number): View => { const half = v.half * (1 + (CREEP - 1) * k); return { half, at: PLACES[i] - past(upright) * half }; }, held = (i: number) => (STARTS[i + 1] - STARTS[i]) * BAR - moveOf(i);
  if (n.part === 'home') { const v = homeOf(upright); return { half: v.half * (1 + 0.012 * Math.min(12, n.since)), at: 0 }; }
  if (n.part === 'back') { const i = ROW.length - 1; return between(slow(restOf(i, upright), i, 1), homeOf(upright), smooth(n.k)); }
  const rest = restOf(n.i, upright), /* It begins close over the plains of the Moon. */ from: View = n.i ? slow(restOf(n.i - 1, upright), n.i - 1, 1) : { half: rest.half * 0.2, at: PLACES[0] + 0.2 * ROW[0].km };
  return n.k < 1 ? between(from, rest, smooth(n.k)) : slow(rest, n.i, (n.since - moveOf(n.i)) / held(n.i));
}
/** How fast the lens flies: how often the picture grows by e in a second. */
export const paceAt = (t: number, upright: boolean): number => Math.abs(Math.log(viewAt(t + 0.05, upright).half / viewAt(Math.max(0, t - 0.05), upright).half)) / 0.1;
/** The moment at which its name may appear. */
export const namedAt = (i: number): number => moveOf(i) * 0.62;
/** Where the next one begins. */
export const nextAt = (t: number): number => { const n = nowAt(t); return n.part === 'up' ? STARTS[n.i + 1] * BAR : (UP + BACK) * BAR; };
export function lineAt(t: number): string {
  const n = nowAt(t); if (n.part === 'back') return ''; if (n.part === 'home') return n.since > 1.2 && n.since < 5.6 ? 'And this is us.' : n.since > 6.4 && n.since < 13 ? 'Of all that you have just seen, the only one where anybody is known to live.' : '';
  const b = ROW[n.i], from = namedAt(n.i) + 1.6, to = b.bars * BAR - 0.25; return b.line && n.since > from && n.since < to ? b.line : '';
}
const comma = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ','), two = (n: number) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; };
/** How wide it is, and how often the Earth or the Sun fits across it. */
export function dialsOf(i: number): [string, string][] {
  const b = ROW[i], d = b.km * 2, wide = d < 1e6 ? `${comma(d < 2e4 ? d : Math.round(d / 100) * 100)} km` : d < 1e9 ? `${d < 1e7 ? (d / 1e6).toFixed(1) : comma(two(d / 1e6))} million km` : `${(d / 1e9).toFixed(1)} billion km`;
  const out: [string, string][] = [['Across', wide]], e = b.km / EARTH, s = b.km / SUN; if (b.id !== 'earth' && s <= 1) out.push(['Earths across', e < 10 ? e.toFixed(1) : comma(e)]); if (s > 1) out.push(['Suns across', s < 10 ? s.toFixed(1) : comma(s < 100 ? s : two(s))]); return out;
}
