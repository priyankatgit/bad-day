import { PLACE, type PlaceId } from './map';

/** What can be done, besides flying somewhere. act and also: whatever the two buttons on the glass offer right now. */
export type Deed = 'act' | 'also' | 'home' | 'walk' | 'tonight' | 'above' | 'lean' | 'view' | 'drift' | 'launch' | 'film' | 'settings';
export interface Offer { id: Deed; name: string; where: string; go: string }
/** Where you are when you open the menu. home: the Earth can be found in this sky. high: you look down on the map. film: this device can show it. */
export interface Here { stage: string; place: PlaceId | null; act: string; also: string; leaning: boolean; high: boolean; film: boolean; home: boolean; /** Only drifting. */ still?: boolean }

/** Everything there is to do, from wherever you are. Nobody has to leave to find it. What you are doing already is left out. */
export function offers(h: Here): Offer[] {
  const at = h.place ? `${PLACE[h.place].name}, here and now` : 'Here and now', out = h.stage === 'outside', hill = h.stage === 'tonight', list: (Offer | false)[] = [
    /* Flying somewhere is what the places are for. */ !!h.act && !/^(Go |Fly to|Fly round|Leap|Set course)/.test(h.act) && { id: 'act', name: h.act, where: at, go: 'Do it' },
    !!h.also && !/^Tonight/.test(h.also) && { id: 'also', name: h.also, where: at, go: 'Do it' },
    h.home && { id: 'home', name: 'Where is home', where: 'Find the Earth in this sky', go: 'Show me' },
    !out && { id: 'walk', name: 'A spacewalk', where: 'Float beside the space station', go: 'Go outside' },
    !hill && { id: 'tonight', name: 'Tonight’s sky', where: 'Real stars and planets over your own home', go: 'Look up' },
    h.stage !== 'hole' && h.stage !== 'pillars' && h.stage !== 'dive' && (h.high ? { id: 'above', name: 'Back to the ship', where: 'Down from the map', go: 'Go down' } : { id: 'above', name: 'Bird’s eye', where: 'All the worlds from high above', go: 'Go up' }),
    h.leaning ? { id: 'lean', name: 'Fly yourself', where: 'Take the stick again', go: 'I fly' } : { id: 'lean', name: 'Lean back', where: 'The ship flies the whole tour for you', go: 'Lean back' },
    !h.still && { id: 'drift', name: 'Drift', where: 'Slowly past the worlds, with calm music', go: 'Let go' },
    !hill && !h.high && { id: 'view', name: out || h.stage === 'visit' ? 'See yourself' : 'Window seat', where: out || h.stage === 'visit' ? 'Through your own eyes, or from outside' : 'From inside the ship, or from outside', go: 'Change it' },
    { id: 'launch', name: 'The launch', where: 'Once more, from the ground into space', go: 'To the rocket' },
    h.film && { id: 'film', name: 'The film', where: 'From the Earth to a black hole, in one take', go: 'Watch it' },
    { id: 'settings', name: 'Settings', where: 'Sound, music and the picture', go: 'Open' },
  ]; return list.filter((o): o is Offer => !!o);
}

/** What can be done at a place, for the second button beside its name. Empty: nothing, or you are doing it. */
export function deedAt(id: PlaceId, stage: string, here: PlaceId | null): string {
  if (id === here && (stage === 'visit' || stage === 'outside')) return ''; const p = PLACE[id];
  return id === 'station' ? 'Go outside' : id === 'hole' ? 'Fall in' : p.kind === 'star' ? 'Fly through it' : p.world ? 'Land there' : '';
}

/** What the button on the glass says when one of these can begin. */
const BEGINS = /^(Land on|Go outside|Fly through|Fall in)/;
/** You chose more than a place: you also want to land there, or go outside. It is done on arrival, after a moment to look. */
export function createErrand() {
  let id: PlaceId | null = null, seen = 0; const drop = () => { id = null; seen = 0; };
  return { get id() { return id; }, set(p: PlaceId | null) { drop(); id = p; }, drop,
    /** off: you took the stick, or fly somewhere else. True once: press the button now. */
    step(dt: number, now: { off: boolean; place: PlaceId | null; act: string }): boolean { if (!id) return false; if (now.off) { drop(); return false; } if (now.place !== id || !BEGINS.test(now.act)) return false; seen += dt; if (seen < (id === 'station' ? 3 : 1.4)) return false; drop(); return true; } };
}

/** Small drawings, 48 by 48, for what is not a place. */
export const ART: Partial<Record<Deed, string>> = {
  drift: '<defs><radialGradient id="dra" cx=".5" cy="1.4" r="1.2"><stop offset=".62" stop-color="#173a78"/><stop offset=".74" stop-color="#3f8fdc"/><stop offset=".79" stop-color="#c9ecff"/><stop offset=".83" stop-color="#1b3a78" stop-opacity=".5"/><stop offset="1" stop-color="#1b3a78" stop-opacity="0"/></radialGradient></defs><path d="M2 46Q4 26 24 26T46 46Z" fill="url(#dra)"/><g fill="none" stroke="#cfe6ff"><circle cx="24" cy="19" r="7" stroke-width="1.8"/><circle cx="24" cy="19" r="11.5" stroke-width="1.2" opacity=".55"/><circle cx="24" cy="19" r="16.5" opacity=".28"/></g>',
  /** Whatever the button on the glass does. */ act: '<circle cx="24" cy="24" r="19" fill="#ffcf8a14" stroke="#ffcf8a" stroke-width="1.7"/><path d="M20 15L30 24L20 33" fill="none" stroke="#ffcf8a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  home: '<defs><radialGradient id="ha" cx=".36" cy=".32"><stop stop-color="#e6f6ff"/><stop offset=".45" stop-color="#3f8fdc"/><stop offset="1" stop-color="#0a2a58"/></radialGradient></defs><circle cx="30" cy="16" r="6.4" fill="url(#ha)"/><circle cx="30" cy="16" r="11" fill="none" stroke="#ffcf8a" stroke-width="1.3" stroke-dasharray="11 6.3" stroke-dashoffset="5"/><path d="M0 41Q12 32 22 36T48 33V48H0Z" fill="#8d7a68"/><path d="M0 41Q12 32 22 36T48 33" fill="none" stroke="#d8c4ac" stroke-width="1.2"/>',
  walk: '<path d="M1 45C13 42 6 27 17 27" stroke="#ffcf8a" stroke-width="1.2" fill="none"/><g transform="rotate(16 27 24)"><rect x="17" y="16" width="19" height="17" rx="4.5" fill="#8e98a4"/><path d="M23 31L20.5 42M31 31L35 41" stroke="#d3dae1" stroke-width="6" stroke-linecap="round"/><path d="M21 21L11.5 27M33 21L43 14" stroke="#e6ebf0" stroke-width="5.2" stroke-linecap="round"/><path d="M14.8 23L16.6 27M38.4 14.8L41 18.4" stroke="#e8772e" stroke-width="1.5"/><rect x="19.4" y="17" width="15.2" height="16.5" rx="5" fill="#f3f6f8"/><rect x="23" y="23.4" width="8" height="5" rx="1.2" fill="#76828f"/><circle cx="27" cy="11.4" r="7.6" fill="#f7f9fb"/><ellipse cx="28" cy="12" rx="5.5" ry="4.7" fill="#c98a24"/><path d="M24.4 10.6Q26 8.4 29.4 8.6" stroke="#fff3cf" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>',
  tonight: '<defs><linearGradient id="na" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0a1238"/><stop offset=".62" stop-color="#2a3f7e"/><stop offset=".86" stop-color="#b8788a"/></linearGradient><clipPath id="nb"><circle cx="24" cy="24" r="22"/></clipPath></defs><g clip-path="url(#nb)"><path d="M0 0H48V48H0Z" fill="url(#na)"/><path d="M6 32Q20 12 44 8" stroke="#c9d6ff" stroke-width="5" opacity=".13" fill="none"/><g fill="#fff"><circle cx="13" cy="13" r="1.1"/><circle cx="21" cy="8" r=".7"/><circle cx="25" cy="18" r=".9"/><circle cx="17" cy="23" r=".7"/><circle cx="37" cy="24" r="1"/><circle cx="9" cy="24" r=".7"/><circle cx="29" cy="27" r=".6"/><circle cx="42" cy="17" r=".7"/></g><path d="M35 7.6A5.6 5.6 0 1 0 39.4 16.6A6.6 6.6 0 0 1 35 7.6Z" fill="#fff1cf"/><path d="M0 40Q15 30 28 35.6T48 37V48H0Z" fill="#070a14"/><path d="M19 29.4v5M17.4 37l1.6-3 1.6 3" stroke="#070a14" stroke-width="1.7" stroke-linecap="round"/><circle cx="19" cy="27.8" r="1.5" fill="#070a14"/></g>',
  above: '<g fill="none" stroke="#9db8e6" stroke-width="1"><circle cx="24" cy="24" r="8.5" opacity=".75"/><circle cx="24" cy="24" r="15" opacity=".6"/><circle cx="24" cy="24" r="21.6" opacity=".45"/></g><circle cx="24" cy="24" r="3.6" fill="#ffd27a"/><circle cx="17.4" cy="18.6" r="2" fill="#e0b566"/><circle cx="37" cy="31.4" r="2.6" fill="#4d9be0"/><circle cx="11" cy="41.2" r="3.4" fill="#d3a375"/><path d="M33.6 8.4L38.6 18.6L33.6 16.2L28.6 18.6Z" fill="#fff"/>',
  lean: '<path d="M3 39C12 44 20 37 22 28S32 10 44 9" stroke="#ffcf8a" stroke-width="1.5" stroke-dasharray="3.4 3" fill="none"/><circle cx="12" cy="27" r="6" fill="#c4602f"/><path d="M12 21A6 6 0 0 1 12 33A9 9 0 0 0 12 21Z" fill="#6a2c12"/><circle cx="35" cy="28" r="8" fill="#d3a375"/><path d="M27.5 25.4Q35 28.4 42.5 25.2M27.6 31Q35 34 42.4 30.8" stroke="#8a5c3a" stroke-width="1.7" fill="none"/><circle cx="19" cy="9.4" r="3.6" fill="#8ecbe0"/><path d="M47 8L38.6 4.6L40.4 9.2L37.8 13.4Z" fill="#fff"/>',
  view: '<defs><radialGradient id="va" cx=".5" cy="1.5" r="1.25"><stop offset=".68" stop-color="#2f78c8"/><stop offset=".8" stop-color="#8fd0ff"/><stop offset=".84" stop-color="#0a1636"/><stop offset="1" stop-color="#04060f"/></radialGradient></defs><path d="M9 7H39Q42 7 43 10L46.4 34Q47 39 42 39H6Q1 39 1.6 34L5 10Q6 7 9 7Z" fill="#8d949d"/><path d="M11 11H22V34H6.6Q5.4 34 5.6 32.6L8.8 13Q9.2 11 11 11ZM26 11H37Q38.8 11 39.2 13L42.4 32.6Q42.6 34 41.4 34H26Z" fill="url(#va)"/><circle cx="14" cy="16" r=".8" fill="#fff"/><circle cx="33" cy="14.6" r=".9" fill="#fff"/><circle cx="18.6" cy="20" r=".6" fill="#fff"/><path d="M13 45Q24 40 35 45" stroke="#c9ced5" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
  launch: '<defs><linearGradient id="la" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fffbe6"/><stop offset=".4" stop-color="#ffc04a"/><stop offset="1" stop-color="#ff6a1e" stop-opacity="0"/></linearGradient></defs><path d="M17 33L18.8 47L20.6 33ZM27.4 33L29.2 47L31 33ZM22 33L24 43L26 33Z" fill="url(#la)"/><path d="M20.4 34V11Q20.4 5 24 1.6Q27.6 5 27.6 11V34Z" fill="#f3f5f7"/><path d="M24 1.6Q27.6 5 27.6 11V34H25.4V8Z" fill="#b3bac3"/><path d="M16.4 34V18.4Q16.4 16 18.8 14Q20.4 15.6 20.4 18V34ZM27.6 34V18Q27.6 15.6 29.2 14Q31.6 16 31.6 18.4V34Z" fill="#dfe3e8"/><path d="M29.8 14.6Q31.6 16 31.6 18.4V34H30Z" fill="#98a1ac"/><path d="M20.4 12.6H27.6M16.4 21H20.4M27.6 21H31.6" stroke="#e8772e" stroke-width="1.6"/><path d="M8 46Q13 40.6 18 45Q24 41 30 45Q36 40.6 41 46Z" fill="#d9dde2" opacity=".72"/>',
  film: '<defs><radialGradient id="fa" cx=".5" cy="1.32" r="1.1"><stop offset=".52" stop-color="#07101f"/><stop offset=".6" stop-color="#2f78c8"/><stop offset=".645" stop-color="#d9f0ff"/><stop offset=".68" stop-color="#1b3a78"/><stop offset="1" stop-color="#03050c"/></radialGradient><radialGradient id="fb"><stop stop-color="#fff"/><stop offset=".3" stop-color="#ffe2a0"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient></defs><rect x="1" y="7" width="46" height="34" rx="2.4" fill="#22262e"/><rect x="4" y="13" width="40" height="22" fill="url(#fa)"/><circle cx="32" cy="24.4" r="8" fill="url(#fb)"/><path d="M4.4 10H43.8M4.4 38H43.8" stroke="#dfe5ee" stroke-width="2.6" stroke-dasharray="3 3.05"/><path d="M20 18.6L29.4 24L20 29.4Z" fill="#fff" opacity=".92"/>',
  settings: '<path d="M5 13H43M5 24H43M5 35H43" stroke="#8f9bb0" stroke-width="1.7" stroke-linecap="round"/><path d="M5 13H30M5 24H16M5 35H24" stroke="#ffcf8a" stroke-width="2.4" stroke-linecap="round"/><g fill="#f4f6f9"><circle cx="30" cy="13" r="4.4"/><circle cx="16" cy="24" r="4.4"/><circle cx="24" cy="35" r="4.4"/></g>',
};
