import { distanceText, PLACE, type PlaceId } from './map';
import { WORLDS } from './worlds';

const THINGS: Partial<Record<PlaceId, [string, string][]>> = {
  station: [['Long', '109 m'], ['Height', 'About 400 km'], ['Speed', '28,000 km/h'], ['People', 'Always, since 2000']], webb: [['Mirror', '6.5 m, gold'], ['From the Earth', '1.5 million km'], ['Sunny side', '85 C'], ['In the shade', '-233 C'], ['Launched', '25 December 2021']],
  belt: [['Kind', 'Rocks'], ['Over 1 km wide', 'More than a million'], ['Apart', 'About a million km'], ['All together', 'Lighter than our Moon']], comet: [['Kind', 'Ice, dust and rock'], ['Tails', 'Two'], ['They point', 'Away from the Sun'], ['This one', 'Imagined']], voyager: [['Launched', '5 September 1977'], ['Speed', '17 km a second'], ['Light needs', 'One day'], ['Carries', 'A golden record']],
};
/** What the ship's screen says about a place while you fly toward it. */
export function placeCard(id: PlaceId): [string, string][] {
  const p = PLACE[id], w = p.world && WORLDS[p.world];
  if (THINGS[id]) return THINGS[id]!; if (!w) { if (p.kind === 'star') return [['Across', distanceText(p.km * 2)], ['Kind', id === 'redsun' ? 'Small red star' : id === 'whitesun' ? 'White star' : 'Yellow star'], ['Surface', id === 'redsun' ? '2,300 C' : id === 'whitesun' ? 'Hotter than our Sun' : id === 'sun' ? '5,500 C' : '4,900 C'], ['Ground', 'None, only fire']]; return id === 'wormhole' ? [['Kind', 'Bent space'], ['Leads to', 'Four other galaxies'], ['Seen by anyone', 'Never. We imagined it']] : id === 'hole' ? [['Kind', 'A star that fell in'], ['Way back', 'None, except for you'], ['Time near it', 'Runs slower']] : [['Kind', 'Gas and dust'], ['Height', '4 to 5 light-years'], ['Inside', 'New stars']]; }
  const g = w.g / 9.81, [a, b] = w.temp.map(t => Math.round(t)), warm = Math.abs(a - b) < 8 ? `${b} C` : `${a} to ${b} C`;
  const l: [string, string][] = [['Across', distanceText(w.radius * 2)], ['Your weight', `${g.toFixed(2)} times`], ['Warmth', warm], ['Air', w.gas], ['One day', w.dayText ?? `${Math.round(w.day)} hours`]]; if (!w.ground) l.push(['Ground', 'None, only gas']); else if (w.imagined) { l[3] = ['World', 'Imagined']; } return l;
}
