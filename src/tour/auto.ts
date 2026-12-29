import type { PlaceId } from './map';
import { TALES, talesTake } from './tales';
import type { Hands, Phase } from './visit';

/** Where a real machine waits, a short walk away. */
const WAITS: PlaceId[] = ['moon', 'mars', 'venus', 'titan'];
/** Where a hammer and a feather are dropped. */
export const DROPS: PlaceId[] = ['moon', 'earth'];
/** The whole tour in one order: outwards from the Sun, then other suns, the wonders, the other galaxies, and home. */
export const ROUTE: PlaceId[] = ['station', 'moon', 'webb', 'sun', 'mercury', 'venus', 'comet', 'mars', 'belt', 'jupiter', 'io', 'europa', 'saturn', 'titan', 'enceladus', 'uranus', 'neptune', 'pluto', 'voyager', 'trappist', 'cancri', 'wasp', 'pillars', 'hole', 'amber', 'coral', 'mirror', 'ember', 'earth'];
export interface Seen { stage: 'space' | 'visit' | 'pillars' | 'hole' | 'other'; /** Where the ship is now. */ place: PlaceId | null; phase: Phase | null; /** Seconds since this began. */ t: number; arrived: boolean; /** Something is going on that has to finish by itself. */ busy: boolean }
export interface Wish { hands: Partial<Hands>; go: boolean; travel?: PlaceId; view: boolean; over: boolean }
/** Flies the tour while you lean back. It only says what hands would do; the ship does the rest. */
export function createAuto(route: PlaceId[] = ROUTE) {
  let i = 0, sent: PlaceId | null = null, did = '', viewed = 0, /** The life of a star: 1 asked for, 2 seen. */ lived = 0, sunk = false, homed = false, walked = false, /** The hammer and the feather. */ dropped = false; const once = (k: string) => { if (did === k) return false; did = k; return true; };
  return {
    get next(): PlaceId | null { return route[i] ?? null; },
    /** The player went somewhere on their own: carry on from there. */ skip(to: PlaceId) { const k = route.indexOf(to); if (k >= 0) { i = k; sent = to; did = ''; } },
    /** Takes over in open space. here: the place beside the ship or ahead of it, done: you have just been there. */ join(here: PlaceId | null, done: boolean) { const k = here ? route.indexOf(here) : -1; if (k >= 0) i = done ? (k + 1) % route.length : k; sent = null; did = ''; },
    step(_dt: number, s: Seen): Wish {
      const w: Wish = { hands: {}, go: false, view: false, over: false }, id = route[i]; if (!id) { w.over = true; return w; } if (s.busy || s.stage === 'other') return w; const leave = () => { i++; sent = null; did = ''; };
      if (s.stage === 'visit') {
        if (s.phase === 'fall') { if (s.t > 1) { viewed = 0; sunk = homed = walked = dropped = false; } return w; }
        if (s.phase === 'walk') {
          // A few steps, a long look, a jump, and back.
          const t = s.t, h = w.hands, far = WAITS.includes(id); /* First to the machine that waits there, and a good look at it. */ if (far && t > 5 && !walked) { walked = true; h.find = true; } if (far && ((t > 17 && viewed === 0) || (t > 26 && viewed === 1))) { viewed++; w.view = true; } if (far) { if (t > 37 && t < 37.3) h.jump = true; } else { if (t > 3 && t < 13) h.y = 0.75; if (t > 4 && t < 9) h.lookX = 0.0035; if (t > 13 && t < 19) { h.lookX = 0.006; h.lookY = t < 16 ? 0.0022 : -0.0022; } if (t > 20 && t < 30) { h.y = 0.9; h.lookX = -0.002; } h.jump = (t > 21 && t < 21.3) || (t > 25 && t < 25.3); if ((t > 12 && viewed === 0) || (t > 31 && viewed === 1)) { viewed++; w.view = true; } } /* On Jupiter the deck sinks as far as it can, and there is time to stand there. */ const deep = id === 'jupiter'; if (deep && t > 32 && t < 32.6 && !sunk) { sunk = true; h.deeper = true; } /* Dropped twice on this tour: first where there is no air, and in the end at home. */ const late = DROPS.includes(id) ? 13 : 0; if (late && t > (far ? 40.5 : 33) && !dropped) { dropped = true; h.drop = true; } /* The last look on every world goes home. */ if (t > late + (deep ? 105 : far ? 41 : 33) && !homed) { homed = true; h.home = true; } if (t > late + (deep ? 117 : far ? 51 : 43) && once('lift')) { if (i === route.length - 1) { w.over = true; return w; } w.go = true; leave(); }
        } return w;
      }
      if (s.stage === 'pillars') { /* This is where stars are born: it sees one of them live, from beginning to end. */ if (!lived && s.t > 16) { lived = 1; w.hands.deeper = true; return w; } if (lived === 1 && s.t < 15) lived = 2; if (s.t > (lived === 2 ? 12 : 40)) { lived = 0; leave(); return this.step(0, { ...s, stage: 'space', t: 9, arrived: false, place: null }); } return w; }
      if (s.stage === 'hole') { /* The fall takes a while. It is over when the ship is home. */ if (s.t > 27 && once('fall')) w.go = true; return w; }
      if (id === 'hole' && did === 'fall') { leave(); return w; }
      if (sent !== id) { if (s.t > 2.5) { sent = id; did = ''; w.travel = id; } return w; }
      if (TALES[id]) { /* Nothing to land on: it circles, listens, and goes on. At the station you float outside first, and then through its rooms. */ if (s.arrived && s.t > (did === 'walk' || did === 'rooms' ? 6 : talesTake(id) + 1)) { if (id === 'station' && did !== 'rooms') { if (did === 'walk') { did = 'rooms'; w.hands.deeper = true; } else { did = 'walk'; w.go = true; } } else leave(); } else if (!s.arrived && s.t > 80) { sent = null; did = ''; } return w; }
      if (s.arrived && s.t > 6 && (s.place === id || s.place === null)) { if (id === 'sun') { if (once('dive')) w.go = true; else if (s.t > 8) leave(); } else if (once('land')) w.go = true; }
      // Past the Sun the ship is beside nothing: a moment to breathe, then on. And if something turned it away, it is sent again.
      else if (!s.arrived && did === 'dive') { if (s.t > 3) leave(); } else if (!s.arrived && s.t > 80) { sent = null; did = ''; }
      return w;
    },
  };
}
export type Auto = ReturnType<typeof createAuto>;
