import { NAME } from '../brand';
import { face } from './chart';
import type { PlaceId } from './map';

/** Where the front page can bring you without a launch. */
export const FRONT: [PlaceId, string][] = [['earth', 'Above the Earth'], ['station', 'A spacewalk'], ['moon', 'The Moon'], ['mars', 'Mars'], ['jupiter', 'Jupiter'], ['saturn', 'Saturn'], ['hole', 'A black hole'], ['amber', 'Another galaxy']];
/** The first page: the rocket waits beside it. */
export const front = (thumbs: boolean, film = false): string => `<h1>${NAME.replace(/ (?=\S+$)/, ' <br>')}</h1><p>One rocket. Twenty-one worlds. Four other galaxies. You are the astronaut, and nothing can go wrong.</p>
  <div class="buttons"><button class="main" data-to="launch" disabled>Fuelling</button><button data-to="lean" disabled>Lean back and watch</button><button class="sky" data-to="tonight" disabled>Tonight’s sky<span> over your home</span></button><button class="all" data-to="all" disabled>See everything</button></div>
  <h2>Or go straight to</h2><nav class="row">${FRONT.map(([id, name]) => `<button data-go="${id}" data-id="${id}" class="${id === 'saturn' ? 'ring' : id === 'jupiter' ? 'bands' : id === 'hole' ? 'hole' : id === 'station' ? 'thing' : id === 'amber' ? 'isle' : ''}" disabled>${face(id, 44)}<span>${name}</span></button>`).join('')}</nav>
  <footer>${film ? '<button class="tiny" data-to="film">Watch the film</button>' : ''}<button class="tiny" data-to="home">Bad Day <span>A small monster game</span></button><small>${thumbs ? 'Best with headphones.' : 'Best in the dark, with headphones.'} <span class="copy"></span></small></footer>`;
