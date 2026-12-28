import type { PlaceId } from './map';

export interface Tale { id: string; name: string; story: string }
/** What is told while you are beside something that drifts between the worlds. All of it is true; where something is imagined, it says so. */
export const TALES: Partial<Record<PlaceId, Tale[]>> = {
  station: [
    { id: 'lived', name: 'Always somebody home', story: 'The space station. People have lived here, day and night, since November 2000.' },
    { id: 'sunrise', name: 'Sixteen sunrises', story: 'It goes once round the Earth in 90 minutes. The people inside see 16 sunrises a day.' },
    { id: 'falling', name: 'Falling', story: 'It is 109 metres long, and it is falling. It only moves so fast that it always misses the Earth.' },
  ],
  webb: [
    { id: 'shade', name: 'Hot and cold', story: 'The Webb telescope. The side that faces the Sun is 85 °C. Behind this shield it is minus 233.' },
    { id: 'gold', name: 'The golden mirror', story: 'In the shade stands its mirror: 6.5 metres wide, in 18 pieces, and covered in gold.' },
    { id: 'warmth', name: 'Light you cannot see', story: 'It sees warmth, not colours: old light that has stretched on its long way to us.' },
  ],
  belt: [
    { id: 'million', name: 'A million rocks', story: 'The asteroid belt. More than a million rocks here are wider than a kilometre.' },
    { id: 'apart', name: 'Far apart', story: 'In films they crowd together. In truth they are about a million km apart. We moved these closer for you.' },
    { id: 'light', name: 'Lighter than the Moon', story: 'Put them all together, and they still weigh less than our Moon.' },
  ],
  comet: [
    { id: 'ice', name: 'Ice, dust and rock', story: 'A comet. Ice, dust and rock, a few kilometres wide. This one is imagined. Its kind is real.' },
    { id: 'tail', name: 'Where a tail points', story: 'A tail does not stream behind a comet. The Sun blows it away, so it always points away from the Sun.' },
    { id: 'two', name: 'Two tails', story: 'There are two. The pale one is dust. The straight blue one is gas. Halley’s comet is back in 2061.' },
  ],
  voyager: [
    { id: 'farthest', name: 'The farthest thing we made', story: 'Voyager 1. It left home in 1977, and nothing that people have made is farther away.' },
    { id: 'day', name: 'One light-day', story: 'It is one light-day from home. A hello takes a whole day to get here, and the answer another.' },
    { id: 'record', name: 'The golden record', story: 'It carries a golden record with music, and greetings in 55 languages, for whoever finds it.' },
    { id: 'dot', name: 'One pale dot', story: 'In 1990 it looked back and took a picture of home. One pale dot. Everyone you love is on it.' },
  ],
};
/** Seconds before the first line, for one line, and of silence after it. */
export const PAUSE = 2.2, READ = 7.6, REST = 0.9;
/** Which line is told now. -1: none. t: seconds since you arrived. */
export function telling(id: PlaceId, t: number): number { const n = TALES[id]?.length ?? 0, x = t - PAUSE, i = Math.floor(x / (READ + REST)); return x < 0 || i >= n || x - i * (READ + REST) > READ ? -1 : i; }
/** How long all of it takes. */
export const talesTake = (id: PlaceId): number => PAUSE + (TALES[id]?.length ?? 0) * (READ + REST);
