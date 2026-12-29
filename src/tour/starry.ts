import { FIGURES, PACKED } from './starlist';
import type { V3 } from './map';

/** The real stars. All that the bare eye can see, the brightest first. */
export const STARS = (() => {
  const s = atob(PACKED), n = s.length / 6, ra = new Float32Array(n), dec = new Float32Array(n), mag = new Float32Array(n), bv = new Float32Array(n), at = new Float32Array(n * 3), D = Math.PI / 180, b = (i: number) => s.charCodeAt(i);
  for (let i = 0; i < n; i++) { const o = i * 6; ra[i] = (b(o) | b(o + 1) << 8) / 65536 * 360; dec[i] = (b(o + 2) | b(o + 3) << 8) / 65535 * 180 - 90; mag[i] = b(o + 4) / 25 - 2; bv[i] = b(o + 5) / 100 - 0.5; at[i * 3] = Math.cos(dec[i] * D) * Math.cos(ra[i] * D); at[i * 3 + 1] = Math.cos(dec[i] * D) * Math.sin(ra[i] * D); at[i * 3 + 2] = Math.sin(dec[i] * D); } return { n, ra, dec, mag, bv, at };
})();
/** From how blue or red a star was measured to the colour of its light. A little stronger than the eye sees it, as on a photograph. */
export function colourOf(bv: number): V3 { const t = Math.max(0, Math.min(1, (bv + 0.3) / 2.1)), k = [[0, 0.62, 0.76, 1.24], [0.14, 0.8, 0.9, 1.16], [0.3, 1, 0.99, 1], [0.46, 1.08, 0.98, 0.84], [0.7, 1.2, 0.86, 0.56], [1, 1.32, 0.68, 0.36]]; let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; const a = k[i], b = k[i + 1], q = (t - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(j => a[j] + (b[j] - a[j]) * q) as V3; }
/** Every line of every figure: from star to star, and which figure it belongs to. */
export const LINES: { a: number; b: number; of: number }[] = FIGURES.flatMap(([, chains], of) => chains.flatMap(c => c.slice(1).map((b, i) => ({ a: c[i], b, of }))));
/** The middle of each figure, where its name stands. */
export const HEARTS: { name: string; at: V3 }[] = FIGURES.map(([name, chains]) => { const all = [...new Set(chains.flat())], v: V3 = [0, 0, 0]; for (const i of all) for (let k = 0; k < 3; k++) v[k] += STARS.at[i * 3 + k]; const l = Math.hypot(...v); return { name, at: v.map(x => x / l) as V3 }; });

export interface Named { id: string; name: string; ra: number; dec: number; /** Light-years. 0: nobody knows well enough, or the story tells it. */ ly: number; story: string; /** Not a single star but a soft spot. */ soft?: boolean }
/** Those with a name and a story. Many carry an old name in India, where the Moon has a home among the stars for every night. */
export const NAMED: Named[] = [
  { id: 'sirius', name: 'Sirius', ra: 101.287, dec: -16.716, ly: 8.6, story: 'The brightest star of the night. In India it is Lubdhaka, the hunter.' },
  { id: 'canopus', name: 'Canopus', ra: 95.988, dec: -52.696, ly: 310, story: 'Spacecraft have steered by it. In India it carries the name of the sage Agastya.' },
  { id: 'arcturus', name: 'Arcturus', ra: 213.915, dec: 19.182, ly: 37, story: 'A giant, 25 times as wide as the Sun. In India it is Swati.' },
  { id: 'alphacen', name: 'Alpha Centauri', ra: 219.9, dec: -60.835, ly: 4.4, story: 'The nearest of all: two suns like ours, and a small red one beside them.' },
  { id: 'vega', name: 'Vega', ra: 279.235, dec: 38.784, ly: 25, story: 'It turns so fast that it is flat at its poles. In India it is Abhijit.' },
  { id: 'capella', name: 'Capella', ra: 79.172, dec: 45.998, ly: 43, story: 'It looks like one star, and it is four. In India it is the heart of Brahma.' },
  { id: 'rigel', name: 'Rigel', ra: 78.634, dec: -8.202, ly: 860, story: 'A blue giant, many thousand times brighter than the Sun.' },
  { id: 'procyon', name: 'Procyon', ra: 114.825, dec: 5.225, ly: 11.5, story: 'One of our nearest neighbours. Its small partner is a star that has burned out.' },
  { id: 'betelgeuse', name: 'Betelgeuse', ra: 88.793, dec: 7.407, ly: 550, story: 'A red giant near its end. One day it will blow up, and shine by day. In India it is Ardra.' },
  { id: 'achernar', name: 'Achernar', ra: 24.429, dec: -57.237, ly: 139, story: 'It turns so fast that it bulges: one of the flattest stars we know.' },
  { id: 'altair', name: 'Altair', ra: 297.696, dec: 8.868, ly: 17, story: 'It turns round in less than ten hours. The Sun needs 25 days. In India it is Shravana.' },
  { id: 'aldebaran', name: 'Aldebaran', ra: 68.98, dec: 16.509, ly: 65, story: 'The eye of the Bull. In India it is Rohini, whom the Moon loves most.' },
  { id: 'antares', name: 'Antares', ra: 247.352, dec: -26.432, ly: 550, story: 'So big that Mars could go round inside it. In India it is Jyeshtha, the eldest.' },
  { id: 'spica', name: 'Spica', ra: 201.298, dec: -11.161, ly: 250, story: 'Two stars that go round each other in four days. In India it is Chitra, the bright one.' },
  { id: 'pollux', name: 'Pollux', ra: 116.329, dec: 28.026, ly: 34, story: 'The nearest of all giant stars. With Castor beside it, it is Punarvasu in India.' },
  { id: 'castor', name: 'Castor', ra: 113.65, dec: 31.888, ly: 51, story: 'It looks like one star, and it is six.' },
  { id: 'fomalhaut', name: 'Fomalhaut', ra: 344.413, dec: -29.622, ly: 25, story: 'Rings of dust lie round it, as they once lay round our Sun.' },
  { id: 'deneb', name: 'Deneb', ra: 310.358, dec: 45.28, ly: 0, story: 'So far away that nobody can say it exactly. Its light is somewhere between 1,300 and 2,600 years old.' },
  { id: 'regulus', name: 'Regulus', ra: 152.093, dec: 11.967, ly: 79, story: 'If it turned much faster, it would fly apart. In India it is Magha, the mighty.' },
  { id: 'polaris', name: 'The pole star', ra: 37.955, dec: 89.264, ly: 430, story: 'The whole sky turns round it. In India it is Dhruva, the boy who would not be moved.' },
  { id: 'mizar', name: 'Mizar and Alcor', ra: 200.981, dec: 54.925, ly: 83, story: 'Look closely: there are two. In India they are the sage Vasishtha and Arundhati, his wife.' },
  { id: 'algol', name: 'Algol', ra: 47.042, dec: 40.956, ly: 90, story: 'It winks. Every three days a darker star passes in front of it.' },
  { id: 'acrux', name: 'Acrux', ra: 186.65, dec: -63.099, ly: 320, story: 'The foot of the Southern Cross. Follow the Cross downwards, and you find south.' },
  { id: 'pleiades', name: 'The Seven Sisters', ra: 56.87, dec: 24.11, ly: 444, story: 'The Pleiades: a thousand young stars that were born together. In India they are Krittika.', soft: true },
  { id: 'orion', name: 'The Orion Nebula', ra: 83.82, dec: -5.39, ly: 1340, story: 'A cloud in which stars are being born, right now.', soft: true },
  { id: 'andromeda', name: 'The Andromeda Galaxy', ra: 10.68, dec: 41.27, ly: 0, story: 'The farthest thing most eyes will ever see. Its light is two and a half million years old.', soft: true },
];
/** When the light set out that arrives tonight. year: with its part, as 2026.99 for the end of December. */
export function lightLine(s: Named, year: number): string { if (!s.ly) return ''; const y = year - s.ly; return s.ly < 100 ? `Its light set out in ${Math.floor(y)}.` : `Its light set out around the year ${Math.round(y / 10) * 10}.`; }
