/** Every world of the tour, one row each. Numbers were checked at the sources named in docs/design/space-tour.md on 28 December 2026. */
export type RGB = [number, number, number];
export type WorldId = 'moon' | 'mercury' | 'venus' | 'earth' | 'mars' | 'jupiter' | 'io' | 'europa' | 'saturn' | 'titan' | 'enceladus' | 'uranus' | 'neptune' | 'pluto' | 'trappist' | 'cancri' | 'wasp' | 'amber' | 'coral' | 'mirror' | 'ember';
/** What the fall through the air throws at you. */
export type Trouble = 'heat' | 'cloud' | 'gust' | 'thin' | 'crush' | 'haze' | 'silence' | 'ice' | 'ash' | 'bolt' | 'engine';
/** From and to are parts of the whole fall, 0 at the black sky and 1 on the ground. */
export interface Beat { kind: Trouble; from: number; to: number; power: number; line?: string }
export interface Air {
  /** How fast the gas and the dust thin out with height, in metres. */
  h: number; hm: number;
  /** Straight up from the ground: how much light the gas scatters, how much the dust scatters, how much is swallowed. */
  ray: RGB; mie: RGB; eat: RGB;
  /** How strongly dust throws light forward, and the light that has bounced round so often that it comes from everywhere. */
  g: number; soft: RGB; /** How much thinner the dust looks from high above, 0 to 1. */ clear?: number;
}
export interface Light { /** Degrees above the horizon, and round from the way the ship flies. */ up: number; round: number; color: RGB; /** How wide the Sun is in the sky, in degrees. */ size: number; fill: RGB; expo: number; /** The sunlight above the clouds, where they take its colour away further down. */ top?: RGB }
export interface Body { kind: string; size: number; up: number; round: number; roll?: number }
export interface Skin {
  /** Colours of the open ground, its second tone, steep faces, low places, and the rocks. */
  a: RGB; b: RGB; steep: RGB; low: RGB; rock: RGB;
  /** 0 to 1: how rough underfoot, how shiny, wind ripples, how much light comes from inside (ice), pebbles. */
  rough: number; gloss: number; ripple: number; deep: number; stones: number;
  /** A level of liquid, and what it is. */
  sea?: { level: number; kind: 'water' | 'methane' | 'lava' | 'mirror'; color: RGB };
  glow?: RGB; grass?: RGB; moon?: boolean;
}
/** Clouds between two heights, in metres. */
export interface Cloud { lo: number; hi: number; cover: number; thick: number; scale: number; lit: RGB; shade: RGB; bolts?: number; tower?: number; /** How many times longer than wide the clouds are drawn out by the wind. */ long?: number }
export interface Weather { kind: 'none' | 'dust' | 'snow' | 'rain' | 'ash' | 'embers' | 'mist' | 'crystals'; amount: number; wind: number; color: RGB }
export interface World {
  id: WorldId; name: string; where: string; ground: boolean; imagined?: string;
  /** m/s2, bar, degrees C (coldest and hottest), km, hours from noon to noon. */
  g: number; bar: number; temp: [number, number]; radius: number; day: number; gas: string;
  /** The day in words, when hours alone say little. */
  dayText?: string;
  light: Light; air: Air | null; cloud?: Cloud; skin: Skin; weather: Weather; bodies: Body[]; stars: number;
  entry: { from: number; seconds: number; speed: number; engine: string; beats: Beat[] };
  /** Shown one after the other while you walk. */
  facts: string[];
  /** The one line at the hatch. */
  hello: string;
}

/** The Sun is 0.533 degrees wide from Earth. Farther away it shrinks. */
export const sunSize = (au: number, star = 1): number => 2 * Math.asin(Math.min(1, 0.00465 * star / au)) * 180 / Math.PI;
const NONE: Weather = { kind: 'none', amount: 0, wind: 0, color: [1, 1, 1] };
const skin = (s: Partial<Skin> & Pick<Skin, 'a' | 'b' | 'steep' | 'low' | 'rock'>): Skin => ({ rough: 0.5, gloss: 0, ripple: 0, deep: 0, stones: 0.5, ...s });

export const WORLDS: Record<WorldId, World> = {
  moon: {
    id: 'moon', name: 'The Moon', where: 'Our only one', ground: true, g: 1.62, bar: 0, temp: [-173, 127], radius: 1737.4, day: 708.7, dayText: '29.5 Earth days', gas: 'No air',
    light: { up: 17, round: 118, color: [1, 0.97, 0.92], size: sunSize(1), fill: [0.012, 0.013, 0.016], expo: 0.42 }, air: null, stars: 0.35, weather: NONE,
    skin: skin({ a: [0.2, 0.193, 0.183], b: [0.115, 0.113, 0.112], steep: [0.27, 0.262, 0.25], low: [0.135, 0.132, 0.128], rock: [0.21, 0.205, 0.198], rough: 0.8, stones: 0.7, moon: true }),
    bodies: [{ kind: 'earth', size: 1.9, up: 21, round: -12 }],
    entry: { from: 110, seconds: 58, speed: 6000, engine: 'Engines all the way down', beats: [{ kind: 'silence', from: 0, to: 0.5, power: 0.4, line: 'No air. Nothing slows you but your own engines.' }, { kind: 'engine', from: 0.4, to: 0.9, power: 0.6, line: 'Moon dust flies in straight lines. No air holds it up.' }, { kind: 'gust', from: 0.62, to: 0.86, power: 0.25 }] },
    facts: ['You weigh a sixth of what you weigh at home. Jump.', 'No air, so no sound and no blue. The sky is black at noon.', '127 °C in the sun, -173 °C in the dark.', 'No wind will ever blow your footprints away.', 'Astronauts brought 382 kg of these stones home.', 'It drifts almost 4 centimetres farther from us every year.'],
    hello: 'Everyone you have ever known is up there.',
  },
  mercury: {
    id: 'mercury', name: 'Mercury', where: 'Closest to the Sun', ground: true, g: 3.7, bar: 0, temp: [-180, 430], radius: 2439.7, day: 4222.6, dayText: '176 Earth days', gas: 'Almost no air',
    light: { up: 11, round: 62, color: [1, 0.95, 0.86], size: sunSize(0.387), fill: [0.016, 0.014, 0.012], expo: 0.6 }, air: null, stars: 0.18, weather: NONE,
    skin: skin({ a: [0.19, 0.165, 0.14], b: [0.105, 0.092, 0.082], steep: [0.29, 0.25, 0.21], low: [0.13, 0.115, 0.1], rock: [0.17, 0.148, 0.128], rough: 0.95, stones: 1, moon: true }),
    bodies: [], entry: { from: 110, seconds: 56, speed: 10800, engine: 'Engines against a hard pull', beats: [{ kind: 'silence', from: 0, to: 0.35, power: 0.4, line: 'The Sun is nearly three times as wide here.' }, { kind: 'heat', from: 0.3, to: 0.62, power: 0.25, line: 'No air to burn in. This heat is sunlight.' }, { kind: 'engine', from: 0.45, to: 0.92, power: 0.75 }, { kind: 'gust', from: 0.6, to: 0.85, power: 0.3 }] },
    facts: ['430 °C by day. -180 °C by night.', 'From one noon to the next: 176 Earth days.', 'Sunlight is over six times stronger than at home.', 'These cliffs rose when the whole planet shrank.', 'It has no moon to keep it company.'],
    hello: 'One step into the shade is a drop of hundreds of degrees.',
  },
  venus: {
    id: 'venus', name: 'Venus', where: 'The hottest planet', ground: true, g: 8.87, bar: 92, temp: [464, 467], radius: 6051.8, day: 2802, dayText: '117 Earth days', gas: 'Carbon dioxide',
    light: { up: 48, round: 40, color: [0.42, 0.24, 0.09], size: 0, fill: [0.78, 0.45, 0.18], expo: 1.0, top: [1, 0.95, 0.85] }, air: { h: 15900, hm: 9000, ray: [0.55, 0.62, 0.5], mie: [1.5, 1.35, 1], eat: [0.12, 0.5, 1.6], g: 0.35, soft: [0.66, 0.33, 0.085] },
    cloud: { lo: 48000, hi: 66000, cover: 0.93, thick: 0.8, scale: 16000, lit: [1.35, 1.12, 0.72], shade: [0.5, 0.34, 0.15] }, stars: 0, weather: { kind: 'dust', amount: 0.25, wind: 0.8, color: [0.7, 0.4, 0.15] },
    skin: skin({ a: [0.34, 0.24, 0.155], b: [0.22, 0.15, 0.1], steep: [0.26, 0.17, 0.11], low: [0.14, 0.1, 0.07], rock: [0.25, 0.175, 0.115], rough: 0.7, stones: 0.8 }),
    bodies: [], entry: { from: 130, seconds: 74, speed: 40000, engine: 'The air is so thick that you sink like a stone in water', beats: [{ kind: 'heat', from: 0.12, to: 0.32, power: 0.9, line: 'Hitting the thickest air of any rocky world.' }, { kind: 'gust', from: 0.28, to: 0.55, power: 0.7, line: 'Wind up here: 360 km/h.' }, { kind: 'cloud', from: 0.3, to: 0.56, power: 1, line: 'These clouds are sulfuric acid.' }, { kind: 'crush', from: 0.55, to: 0.96, power: 0.9, line: 'The air presses like the sea 900 metres down.' }] },
    facts: ['467 °C. Hot enough to melt lead.', 'The air weighs on you 92 times as much as at home.', 'Venera 13 landed in 1982 and lived for 127 minutes.', 'The Sun is only a brighter patch in the clouds.', 'The wind is walking pace, but it pushes like a river.', 'From noon to noon: 117 Earth days.'],
    hello: 'No person could stand here. Today you can.',
  },
  earth: {
    id: 'earth', name: 'Earth', where: 'Home', ground: true, g: 9.82, bar: 1.014, temp: [-89, 57], radius: 6371, day: 24, gas: 'Nitrogen and oxygen',
    light: { up: 7, round: 34, color: [1, 0.96, 0.9], size: sunSize(1), fill: [0.17, 0.21, 0.3], expo: 1.0 }, air: { h: 8500, hm: 1500, ray: [0.05, 0.112, 0.262], mie: [0.05, 0.048, 0.044], eat: [0.012, 0.02, 0.004], g: 0.78, soft: [0.05, 0.075, 0.12] },
    cloud: { lo: 1500, hi: 4200, cover: 0.42, thick: 0.75, scale: 5200, lit: [1.25, 1.12, 0.98], shade: [0.3, 0.33, 0.42] }, stars: 0, weather: { kind: 'mist', amount: 0.12, wind: 0.35, color: [1, 0.95, 0.88] },
    skin: skin({ a: [0.42, 0.33, 0.22], b: [0.3, 0.235, 0.155], steep: [0.2, 0.165, 0.125], low: [0.17, 0.13, 0.09], rock: [0.17, 0.155, 0.14], rough: 0.35, ripple: 0.45, stones: 0.12, gloss: 0.1, grass: [0.085, 0.12, 0.035], sea: { level: 0, kind: 'water', color: [0.006, 0.045, 0.06] } }),
    bodies: [], entry: { from: 130, seconds: 70, speed: 28000, engine: 'The way every astronaut comes home', beats: [{ kind: 'heat', from: 0.1, to: 0.42, power: 1, line: 'Coming home always goes through fire.' }, { kind: 'gust', from: 0.3, to: 0.5, power: 0.45 }, { kind: 'cloud', from: 0.6, to: 0.76, power: 0.8, line: 'Water clouds. The good kind.' }, { kind: 'gust', from: 0.62, to: 0.82, power: 0.35 }] },
    facts: ['The only place we know where you can take your helmet off.', 'All the air there is would fit in that thin blue line.', '21% oxygen, made by living things.', 'Every person who ever lived, lived here.', 'Listen. No other world we know sounds like this.'],
    hello: 'You went all that way, and this is the best one.',
  },
  mars: {
    id: 'mars', name: 'Mars', where: 'The red planet', ground: true, g: 3.73, bar: 0.00636, temp: [-153, 20], radius: 3389.5, day: 24.66, dayText: '24 hours 40 minutes', gas: 'Carbon dioxide',
    light: { up: 15, round: -58, color: [1, 0.86, 0.68], size: sunSize(1.524), fill: [0.2, 0.125, 0.075], expo: 1.1 }, air: { h: 11000, hm: 11000, ray: [0.004, 0.008, 0.02], mie: [0.42, 0.3, 0.185], eat: [0.02, 0.09, 0.2], g: 0.66, soft: [0.16, 0.095, 0.055], clear: 0.72 },
    stars: 0, weather: { kind: 'dust', amount: 0.5, wind: 0.55, color: [0.75, 0.42, 0.24] },
    skin: skin({ a: [0.4, 0.185, 0.085], b: [0.27, 0.115, 0.055], steep: [0.33, 0.165, 0.09], low: [0.15, 0.085, 0.06], rock: [0.23, 0.12, 0.075], rough: 0.6, ripple: 0.6, stones: 0.75 }),
    bodies: [], entry: { from: 125, seconds: 66, speed: 19500, engine: 'Too thin for wings, too thick to ignore', beats: [{ kind: 'heat', from: 0.12, to: 0.38, power: 0.75, line: 'The heat shield reaches 1,300 °C.' }, { kind: 'thin', from: 0.38, to: 0.72, power: 0.8, line: 'The air is 160 times thinner than ours. A parachute is not enough.' }, { kind: 'gust', from: 0.5, to: 0.78, power: 0.6, line: 'Dust on the wind.' }, { kind: 'engine', from: 0.74, to: 0.97, power: 0.7, line: 'So the engines must do it.' }] },
    facts: ['A day here is only 40 minutes longer than yours.', 'At noon your feet can be 24 °C while your head is at 0 °C.', 'Sunsets are blue: fine dust lets blue light through.', 'A dust storm can cover the whole planet, and take months to settle.', 'You weigh a little over a third of your weight at home.', 'Rivers ran here once.'],
    hello: 'Nobody has stood here yet. Somebody will.',
  },
  jupiter: {
    id: 'jupiter', name: 'Jupiter', where: 'The giant', ground: false, g: 25.92, bar: 1, temp: [-108, -108], radius: 71492, day: 9.93, dayText: '9 hours 56 minutes', gas: 'Hydrogen and helium',
    light: { up: 13, round: 52, color: [1, 0.9, 0.76], size: sunSize(5.2), fill: [0.3, 0.24, 0.19], expo: 1.05 }, air: { h: 27000, hm: 20000, ray: [0.03, 0.055, 0.11], mie: [0.022, 0.017, 0.011], eat: [0.01, 0.03, 0.08], g: 0.6, soft: [0.055, 0.042, 0.032] },
    cloud: { lo: -26000, hi: 14500, cover: 0.5, thick: 1.3, scale: 12000, lit: [1.35, 1.1, 0.82], shade: [0.24, 0.125, 0.075], bolts: 0.5, tower: 1 }, stars: 0.05, weather: { kind: 'mist', amount: 0.3, wind: 0.95, color: [1, 0.86, 0.68] },
    skin: skin({ a: [0.5, 0.36, 0.24], b: [0.4, 0.25, 0.15], steep: [0.3, 0.2, 0.12], low: [0.2, 0.1, 0.06], rock: [0.3, 0.2, 0.1] }), bodies: [{ kind: 'io', size: 0.6, up: 34, round: -30 }],
    entry: { from: 300, seconds: 72, speed: 170590, engine: 'There is no ground. A balloon will hold you', beats: [{ kind: 'heat', from: 0.1, to: 0.4, power: 1, line: 'Galileo’s probe hit this air at 170,590 km/h.' }, { kind: 'crush', from: 0.2, to: 0.42, power: 0.7, line: 'It was squeezed by 228 times its own weight.' }, { kind: 'cloud', from: 0.45, to: 0.68, power: 0.9, line: 'Ammonia ice clouds.' }, { kind: 'gust', from: 0.4, to: 0.92, power: 1, line: 'Winds of 539 km/h, and they never stop.' }, { kind: 'bolt', from: 0.5, to: 0.95, power: 0.6 }] },
    facts: ['There is no ground below. Only thicker and thicker gas.', 'You would weigh two and a half times as much here.', 'The probe sent data for 58 minutes, then went silent.', 'The clouds are about 71 km deep, in three layers.', '115 known moons circle above you.', 'A whole day lasts under ten hours.'],
    hello: 'You are standing on a deck, under a balloon. There is nothing else to stand on.',
  },
  io: {
    id: 'io', name: 'Io', where: 'Moon of Jupiter', ground: true, g: 1.8, bar: 0, temp: [-183, -143], radius: 1821.5, day: 42.5, gas: 'A trace of sulfur gas',
    light: { up: 12, round: 88, color: [1, 0.96, 0.9], size: sunSize(5.2), fill: [0.075, 0.062, 0.04], expo: 0.82 }, air: null, stars: 0.4, weather: { kind: 'ash', amount: 0.55, wind: 0.12, color: [0.9, 0.82, 0.5] },
    skin: skin({ a: [0.6, 0.45, 0.17], b: [0.66, 0.56, 0.34], steep: [0.3, 0.215, 0.12], low: [0.055, 0.04, 0.032], rock: [0.3, 0.22, 0.1], rough: 0.5, stones: 0.5, glow: [1, 0.26, 0.03], sea: { level: -60, kind: 'lava', color: [1, 0.24, 0.02] } }),
    bodies: [{ kind: 'jupiter', size: 19.4, up: 24, round: -14, roll: 4 }],
    entry: { from: 110, seconds: 58, speed: 6500, engine: 'Engines, and an eye on the volcano', beats: [{ kind: 'silence', from: 0, to: 0.3, power: 0.3, line: 'The most volcanic place we know.' }, { kind: 'ash', from: 0.28, to: 0.7, power: 0.9, line: 'You are flying through a volcano’s plume.' }, { kind: 'gust', from: 0.34, to: 0.72, power: 0.55 }, { kind: 'engine', from: 0.55, to: 0.95, power: 0.6 }] },
    facts: ['Jupiter squeezes this moon until it melts inside.', 'Lava fountains here reach many kilometres high.', 'The yellow is sulfur. The white is sulfur frost.', 'The ground is -160 °C, except where it is burning.', 'Almost no craters: fresh lava keeps covering them.', 'Jupiter never sets here. It hangs in one place for ever.'],
    hello: 'The ground is shaking a little. It always does.',
  },
  europa: {
    id: 'europa', name: 'Europa', where: 'Moon of Jupiter', ground: true, g: 1.31, bar: 0, temp: [-223, -148], radius: 1560.8, day: 85.2, gas: 'A breath of oxygen',
    light: { up: 9, round: -96, color: [1, 0.97, 0.93], size: sunSize(5.2), fill: [0.1, 0.118, 0.15], expo: 0.52 }, air: null, stars: 0.45, weather: { kind: 'crystals', amount: 0.2, wind: 0.03, color: [0.9, 0.96, 1] },
    skin: skin({ a: [0.6, 0.62, 0.63], b: [0.5, 0.49, 0.46], steep: [0.42, 0.5, 0.56], low: [0.26, 0.135, 0.075], rock: [0.55, 0.6, 0.64], rough: 0.4, gloss: 0.75, deep: 0.85, stones: 0.45 }),
    bodies: [{ kind: 'jupiter', size: 12.2, up: 21, round: 10, roll: -6 }],
    entry: { from: 110, seconds: 56, speed: 5200, engine: 'Engines, and soft hands', beats: [{ kind: 'silence', from: 0, to: 0.45, power: 0.3, line: 'Under this ice there may be a deep, salty ocean.' }, { kind: 'ice', from: 0.42, to: 0.75, power: 0.6, line: 'Jupiter’s radiation crackles through the hull.' }, { kind: 'engine', from: 0.5, to: 0.95, power: 0.5 }, { kind: 'gust', from: 0.6, to: 0.85, power: 0.25 }] },
    facts: ['An ocean may lie under your boots, below kilometres of ice.', 'The brown lines are cracks, stained by salts.', 'About -170 °C on average.', 'The tides of Jupiter bend this ice every 85 hours.', 'If anything lives down there, it has never seen a star.'],
    hello: 'Stand still. The ice is moving under you, very slowly.',
  },
  saturn: {
    id: 'saturn', name: 'Saturn', where: 'The ringed giant', ground: false, g: 11.19, bar: 1, temp: [-139, -139], radius: 60268, day: 10.66, dayText: '10 hours 40 minutes', gas: 'Hydrogen and helium',
    light: { up: 16, round: -40, color: [1, 0.92, 0.78], size: sunSize(9.55), fill: [0.33, 0.29, 0.22], expo: 1.05 }, air: { h: 59500, hm: 40000, ray: [0.03, 0.05, 0.08], mie: [0.035, 0.028, 0.017], eat: [0.01, 0.03, 0.08], g: 0.62, soft: [0.08, 0.066, 0.042] },
    cloud: { lo: -30000, hi: 7000, cover: 0.55, thick: 1.1, scale: 17000, lit: [1.35, 1.18, 0.85], shade: [0.34, 0.25, 0.14], bolts: 0.15, tower: 0.55 }, stars: 0.05, weather: { kind: 'crystals', amount: 0.35, wind: 0.9, color: [1, 0.95, 0.82] },
    skin: skin({ a: [0.5, 0.42, 0.28], b: [0.4, 0.32, 0.2], steep: [0.3, 0.2, 0.12], low: [0.2, 0.15, 0.1], rock: [0.3, 0.2, 0.1] }), bodies: [{ kind: 'rings', size: 90, up: 36, round: 0 }, { kind: 'moon', size: 0.4, up: 30, round: 44 }],
    entry: { from: 420, seconds: 72, speed: 125000, engine: 'A balloon will hold you', beats: [{ kind: 'heat', from: 0.1, to: 0.38, power: 0.9, line: 'In 2017 the Cassini spacecraft ended its life in this air.' }, { kind: 'haze', from: 0.36, to: 0.6, power: 0.7, line: 'A golden haze above the clouds.' }, { kind: 'gust', from: 0.4, to: 0.95, power: 0.9, line: 'The fastest winds here blow at 1,800 km/h.' }, { kind: 'cloud', from: 0.55, to: 0.72, power: 0.8 }] },
    facts: ['The arch across the sky is the rings, seen from inside.', 'The rings are ice and rock, mostly only 10 metres thick.', '274 moons. More than any other planet.', 'At its north pole blows a storm with six sides.', 'You weigh only a little more than at home.', '-139 °C at this height.'],
    hello: 'Look up. That is not a cloud.',
  },
  titan: {
    id: 'titan', name: 'Titan', where: 'Moon of Saturn', ground: true, g: 1.35, bar: 1.47, temp: [-179, -179], radius: 2575, day: 382.7, dayText: '16 Earth days', gas: 'Nitrogen and methane',
    light: { up: 24, round: 22, color: [0.62, 0.36, 0.13], size: 0.055, fill: [0.42, 0.255, 0.1], expo: 1.1, top: [1, 0.9, 0.74] }, air: { h: 40000, hm: 16000, ray: [0.05, 0.055, 0.05], mie: [1.5, 0.95, 0.42], eat: [0.05, 0.5, 1.5], g: 0.55, soft: [0.44, 0.215, 0.055] },
    cloud: { lo: 14000, hi: 26000, cover: 0.38, thick: 0.4, scale: 15000, lit: [1.0, 0.68, 0.32], shade: [0.42, 0.25, 0.1] }, stars: 0, weather: { kind: 'rain', amount: 0.35, wind: 0.2, color: [0.95, 0.7, 0.4] },
    skin: skin({ a: [0.19, 0.115, 0.05], b: [0.115, 0.066, 0.03], steep: [0.3, 0.215, 0.13], low: [0.075, 0.046, 0.024], rock: [0.36, 0.28, 0.19], rough: 0.45, ripple: 0.5, gloss: 0.25, stones: 0.8, sea: { level: 0, kind: 'methane', color: [0.018, 0.011, 0.006] } }),
    bodies: [], entry: { from: 300, seconds: 76, speed: 21600, engine: 'You float more than you fall', beats: [{ kind: 'heat', from: 0.08, to: 0.26, power: 0.5, line: 'The air reaches ten times higher than ours.' }, { kind: 'haze', from: 0.22, to: 0.72, power: 1, line: 'Orange haze. Nobody saw the ground until 2005.' }, { kind: 'gust', from: 0.25, to: 0.5, power: 0.6, line: 'High winds of over 400 km/h, then almost none.' }, { kind: 'cloud', from: 0.5, to: 0.66, power: 0.6, line: 'Clouds of methane.' }] },
    facts: ['It rains here. The rain is liquid methane, and it falls slowly.', 'The stones are water ice, as hard as rock.', 'Lakes and rivers, but not of water.', 'The air is so thick and the pull so weak that you could fly with wings on your arms.', 'Huygens needed 2 hours 27 minutes to fall this far.', '-179 °C, all year.'],
    hello: 'The only other place we know with rain, rivers and lakes.',
  },
  enceladus: {
    id: 'enceladus', name: 'Enceladus', where: 'Moon of Saturn', ground: true, g: 0.11, bar: 0, temp: [-201, -201], radius: 252, day: 32.9, gas: 'No air, only its own snow',
    light: { up: 8, round: 24, color: [1, 0.97, 0.92], size: sunSize(9.55), fill: [0.12, 0.137, 0.17], expo: 0.5 }, air: null, stars: 0.4, weather: { kind: 'snow', amount: 0.8, wind: 0.02, color: [0.92, 0.97, 1] },
    skin: skin({ a: [0.72, 0.75, 0.78], b: [0.62, 0.68, 0.74], steep: [0.42, 0.55, 0.66], low: [0.3, 0.46, 0.58], rock: [0.62, 0.7, 0.76], rough: 0.25, gloss: 0.45, deep: 1, stones: 0.4 }),
    bodies: [{ kind: 'saturn', size: 29, up: 25, round: -26, roll: 12 }],
    entry: { from: 80, seconds: 56, speed: 860, engine: 'One breath of thrust is enough', beats: [{ kind: 'silence', from: 0, to: 0.35, power: 0.2, line: 'So small that you could jump 40 metres high.' }, { kind: 'ice', from: 0.3, to: 0.78, power: 1, line: 'You are flying through an ocean, thrown into space.' }, { kind: 'gust', from: 0.4, to: 0.76, power: 0.4 }] },
    facts: ['These fountains shoot water out at 1,400 km/h.', 'They come from a warm ocean under the ice.', 'What falls back is the snow you are walking on.', 'You weigh about as much as a bag of sugar.', 'The brightest, whitest world in our solar system.', '-201 °C.'],
    hello: 'Careful. Here a jump lasts almost a minute.',
  },
  uranus: {
    id: 'uranus', name: 'Uranus', where: 'The world on its side', ground: false, g: 9.01, bar: 1, temp: [-197, -197], radius: 25559, day: 17.24, dayText: '17 hours 14 minutes', gas: 'Hydrogen, helium, methane',
    light: { up: 21, round: 70, color: [0.86, 1, 1], size: sunSize(19.2), fill: [0.22, 0.34, 0.37], expo: 1.0 }, air: { h: 27700, hm: 24000, ray: [0.02, 0.06, 0.075], mie: [0.026, 0.034, 0.036], eat: [0.13, 0.02, 0.015], g: 0.5, soft: [0.11, 0.19, 0.205] },
    cloud: { lo: -24000, hi: 3000, cover: 0.6, thick: 0.9, scale: 15000, lit: [1.3, 1.45, 1.45], shade: [0.2, 0.33, 0.37], tower: 0.45 }, stars: 0.12, weather: { kind: 'crystals', amount: 0.5, wind: 0.7, color: [0.8, 1, 1] },
    skin: skin({ a: [0.3, 0.5, 0.52], b: [0.2, 0.4, 0.42], steep: [0.2, 0.3, 0.32], low: [0.1, 0.2, 0.22], rock: [0.3, 0.4, 0.4] }), bodies: [],
    entry: { from: 300, seconds: 66, speed: 80000, engine: 'A balloon will hold you', beats: [{ kind: 'heat', from: 0.1, to: 0.34, power: 0.7, line: 'Only one spacecraft has ever passed here: Voyager 2.' }, { kind: 'haze', from: 0.34, to: 0.62, power: 0.8, line: 'Methane swallows the red light. Only blue-green is left.' }, { kind: 'gust', from: 0.4, to: 0.9, power: 0.75, line: 'Winds up to 900 km/h.' }, { kind: 'cloud', from: 0.6, to: 0.76, power: 0.7 }] },
    facts: ['This planet rolls round the Sun lying on its side.', 'Each pole has decades of light, then decades of dark.', 'No probe has ever gone where you are standing.', '-197 °C at this height, and colder above.', '28 known moons. Most are named after people in plays.'],
    hello: 'Quiet, cold and clean. Nobody has been here before you.',
  },
  neptune: {
    id: 'neptune', name: 'Neptune', where: 'The last planet', ground: false, g: 11.27, bar: 1, temp: [-201, -201], radius: 24764, day: 16.11, dayText: '16 hours 7 minutes', gas: 'Hydrogen, helium, methane',
    light: { up: 10, round: -30, color: [0.84, 0.94, 1], size: sunSize(30.1), fill: [0.12, 0.2, 0.36], expo: 1.0 }, air: { h: 19700, hm: 16000, ray: [0.014, 0.04, 0.13], mie: [0.012, 0.02, 0.036], eat: [0.2, 0.06, 0.01], g: 0.6, soft: [0.035, 0.085, 0.2] },
    cloud: { lo: -22000, hi: 8500, cover: 0.5, thick: 1.2, scale: 11500, lit: [1.35, 1.42, 1.6], shade: [0.055, 0.11, 0.25], bolts: 0.2, tower: 0.8 }, stars: 0.18, weather: { kind: 'crystals', amount: 0.9, wind: 1, color: [0.75, 0.88, 1] },
    skin: skin({ a: [0.1, 0.2, 0.5], b: [0.1, 0.15, 0.4], steep: [0.1, 0.1, 0.3], low: [0.05, 0.1, 0.2], rock: [0.2, 0.3, 0.4] }), bodies: [{ kind: 'moon', size: 0.44, up: 33, round: 38 }],
    entry: { from: 260, seconds: 66, speed: 84000, engine: 'A balloon will hold you', beats: [{ kind: 'heat', from: 0.1, to: 0.36, power: 0.8 }, { kind: 'gust', from: 0.32, to: 0.96, power: 1, line: 'The fastest winds of all: over 2,000 km/h.' }, { kind: 'cloud', from: 0.48, to: 0.7, power: 0.9, line: 'White clouds of frozen methane.' }, { kind: 'bolt', from: 0.6, to: 0.9, power: 0.35 }] },
    facts: ['The wind outside is faster than sound at home.', 'The Sun is a very bright star from here.', 'Sunlight is 900 times weaker than on Earth.', 'It needs 165 years to go round the Sun once.', 'Voyager 2 came by in 1989. Nobody since.', '16 known moons.'],
    hello: 'After this one there are no more planets. Only the dark.',
  },
  pluto: {
    id: 'pluto', name: 'Pluto', where: 'Far beyond the planets', ground: true, g: 0.62, bar: 0.000013, temp: [-240, -226], radius: 1188, day: 153.3, dayText: '6.4 Earth days', gas: 'Nitrogen, hardly any',
    light: { up: 7, round: 78, color: [1, 0.97, 0.93], size: sunSize(39.5), fill: [0.03, 0.045, 0.075], expo: 1.0 }, air: { h: 55000, hm: 22000, ray: [0.0022, 0.006, 0.019], mie: [0.0045, 0.007, 0.013], eat: [0, 0, 0], g: 0.74, soft: [0.001, 0.002, 0.005] },
    stars: 0.55, weather: { kind: 'crystals', amount: 0.25, wind: 0.05, color: [0.85, 0.92, 1] },
    skin: skin({ a: [0.62, 0.56, 0.47], b: [0.5, 0.43, 0.34], steep: [0.4, 0.42, 0.44], low: [0.3, 0.2, 0.13], rock: [0.52, 0.5, 0.48], rough: 0.35, gloss: 0.35, deep: 0.45, stones: 0.4 }),
    bodies: [{ kind: 'mercury', size: 3.5, up: 27, round: -22 }],
    entry: { from: 110, seconds: 58, speed: 4400, engine: 'Engines, and hardly any air', beats: [{ kind: 'silence', from: 0, to: 0.35, power: 0.25, line: 'Sunlight needs five and a half hours to get here.' }, { kind: 'haze', from: 0.25, to: 0.6, power: 0.25, line: 'About twenty thin layers of blue haze.' }, { kind: 'engine', from: 0.5, to: 0.95, power: 0.5 }, { kind: 'gust', from: 0.62, to: 0.85, power: 0.2 }] },
    facts: ['This white plain is frozen nitrogen, turning over slowly like thick soup.', 'Those mountains are water ice, 2 to 3 km high.', '-226 °C on a warm day.', 'The Sun is a star you can still feel, but only just.', 'That is Charon. The two always show each other the same face.', 'New Horizons flew nine years to see this for one day.'],
    hello: 'It is noon. This is as bright as it gets.',
  },
  trappist: {
    id: 'trappist', name: 'TRAPPIST-1e', where: 'A different Earth', ground: true, imagined: 'The planet is real. This view is imagined from what is known', g: 8.0, bar: 1, temp: [-30, 15], radius: 5861, day: 0, dayText: 'none: the sun never moves', gas: 'Not known yet',
    light: { up: 5.5, round: -26, color: [1, 0.5, 0.24], size: sunSize(0.02925, 0.119), fill: [0.22, 0.14, 0.16], expo: 1.5 }, air: { h: 8600, hm: 1900, ray: [0.045, 0.1, 0.235], mie: [0.13, 0.11, 0.1], eat: [0.01, 0.02, 0.01], g: 0.72, soft: [0.05, 0.035, 0.05] },
    cloud: { lo: 2600, hi: 6400, cover: 0.46, thick: 0.75, scale: 8000, lit: [1.35, 0.72, 0.46], shade: [0.26, 0.17, 0.24] }, stars: 0.12, weather: { kind: 'mist', amount: 0.3, wind: 0.5, color: [1, 0.68, 0.5] },
    skin: skin({ a: [0.165, 0.13, 0.115], b: [0.1, 0.082, 0.085], steep: [0.125, 0.1, 0.09], low: [0.085, 0.07, 0.066], rock: [0.11, 0.092, 0.088], rough: 0.6, stones: 0.5, gloss: 0.15, grass: [0.075, 0.018, 0.035], sea: { level: 0, kind: 'water', color: [0.012, 0.022, 0.034] } }),
    bodies: [{ kind: 'mars', size: 0.9, up: 22, round: 8 }, { kind: 'venus', size: 0.7, up: 31, round: -42 }],
    entry: { from: 130, seconds: 68, speed: 33000, engine: 'Nobody knows this air. We are guessing', beats: [{ kind: 'heat', from: 0.12, to: 0.4, power: 0.85, line: 'If it has air, it would burn like ours.' }, { kind: 'cloud', from: 0.56, to: 0.75, power: 0.85, line: 'Rain on the border of day and night.' }, { kind: 'gust', from: 0.5, to: 0.82, power: 0.7, line: 'Wind would always blow from the dark side.' }] },
    facts: ['This planet is real. 40 light-years from home.', 'A year here lasts six days.', 'Its small red sun would never rise or set.', 'Almost the size of Earth, and not too hot, not too cold.', 'Six sister planets pass by overhead.', 'If plants grew here, they might be dark, to drink the weak red light. That part is a guess.'],
    hello: 'A second Earth? Nobody knows yet. That is the best part.',
  },
  cancri: {
    id: 'cancri', name: '55 Cancri e', where: 'A world of lava', ground: true, imagined: 'The planet is real. This view is imagined from what is known', g: 22.3, bar: 0.4, temp: [1540, 1540], radius: 11945, day: 0, dayText: 'none: the sun never moves', gas: 'Perhaps carbon gases',
    light: { up: 13, round: 28, color: [1, 0.86, 0.62], size: sunSize(0.01544, 0.943), fill: [0.34, 0.12, 0.05], expo: 0.95 }, air: { h: 9000, hm: 2600, ray: [0.02, 0.03, 0.05], mie: [0.34, 0.2, 0.1], eat: [0.02, 0.12, 0.25], g: 0.6, soft: [0.3, 0.1, 0.035] },
    stars: 0, weather: { kind: 'embers', amount: 0.9, wind: 0.6, color: [1, 0.42, 0.1] },
    skin: skin({ a: [0.045, 0.036, 0.034], b: [0.028, 0.023, 0.023], steep: [0.06, 0.044, 0.036], low: [0.03, 0.02, 0.018], rock: [0.04, 0.034, 0.033], rough: 0.8, gloss: 0.3, stones: 0.6, glow: [1, 0.3, 0.04], sea: { level: -1.5, kind: 'lava', color: [1, 0.3, 0.03] } }),
    bodies: [], entry: { from: 130, seconds: 62, speed: 60000, engine: 'Everything below you is melted rock', beats: [{ kind: 'heat', from: 0.1, to: 0.5, power: 1, line: 'Below: an ocean of lava, 1,540 °C.' }, { kind: 'gust', from: 0.4, to: 0.85, power: 0.8, line: 'Hot air rises. It pushes back.' }, { kind: 'ash', from: 0.55, to: 0.85, power: 0.6 }] },
    facts: ['This planet is real. 41 light-years from home.', 'A year here lasts less than one day.', 'Its sun is sixty times as wide in the sky as ours.', 'Rock is a sea here. You stand on the crust that floats on it.', 'You would weigh more than twice as much.'],
    hello: 'Stay on the dark parts.',
  },
  wasp: {
    id: 'wasp', name: 'WASP-17 b', where: 'Crystals in the clouds', ground: false, imagined: 'The planet and its crystals are real. This view is imagined from what is known', g: 3.6, bar: 0.001, temp: [1500, 1500], radius: 131083, day: 0, dayText: 'none: the sun never moves', gas: 'Hydrogen, helium and sand',
    light: { up: 8, round: 66, color: [1, 0.95, 0.88], size: sunSize(0.0515, 1.5), fill: [0.36, 0.2, 0.17], expo: 0.86 }, air: { h: 27000, hm: 17000, ray: [0.03, 0.05, 0.125], mie: [0.03, 0.023, 0.02], eat: [0.004, 0.018, 0.03], g: 0.68, soft: [0.12, 0.045, 0.05] },
    cloud: { lo: -26000, hi: 11500, cover: 0.5, thick: 1.05, scale: 14500, lit: [1.42, 1.22, 1.08], shade: [0.62, 0.125, 0.045], tower: 1 }, stars: 0.25, weather: { kind: 'crystals', amount: 2.2, wind: 0.5, color: [2.6, 2.5, 2.35] },
    skin: skin({ a: [0.72, 0.5, 0.42], b: [0.6, 0.38, 0.3], steep: [0.4, 0.2, 0.15], low: [0.5, 0.1, 0.03], rock: [0.5, 0.4, 0.36] }), bodies: [],
    entry: { from: 300, seconds: 68, speed: 78000, engine: 'There is no ground. A balloon will hold you', beats: [{ kind: 'heat', from: 0.1, to: 0.42, power: 0.9, line: 'The air alone is 1,500 °C hot.' }, { kind: 'ice', from: 0.42, to: 0.74, power: 0.9, line: 'Clouds of quartz. Every grain is a crystal.' }, { kind: 'gust', from: 0.4, to: 0.9, power: 0.9, line: 'Winds of thousands of km/h, perhaps.' }] },
    facts: ['This planet is real. 1,300 light-years from home.', 'The shimmer is quartz, the crystal that sand is made of.', 'The Webb telescope found it in these clouds in 2023.', 'They grow in the air itself. Real ones are far too small to see.', 'So these on the rail are imagined. But the shape is right: six sides.', 'It never turns away from its sun. You float where day meets night.', 'Seven Jupiters would fit in, but it has only about half the mass of one.'],
    hello: 'A sky full of crystals. Go and look at the rail.',
  },
  amber: {
    id: 'amber', name: 'Amber', where: 'In the Andromeda galaxy', ground: true, imagined: 'Imagined. Nobody has seen a planet in another galaxy', g: 5.2, bar: 0.5, temp: [-20, 38], radius: 5100, day: 31, gas: 'Imagined',
    light: { up: 11, round: -44, color: [1, 0.74, 0.46], size: 0.7, fill: [0.13, 0.12, 0.19], expo: 1.1 }, air: { h: 8000, hm: 2200, ray: [0.03, 0.06, 0.15], mie: [0.1, 0.075, 0.06], eat: [0, 0.01, 0.01], g: 0.72, soft: [0.025, 0.025, 0.05] },
    stars: 0.5, weather: { kind: 'dust', amount: 0.3, wind: 0.4, color: [1, 0.75, 0.5] },
    skin: skin({ a: [0.46, 0.29, 0.13], b: [0.36, 0.21, 0.09], steep: [0.3, 0.17, 0.085], low: [0.24, 0.13, 0.06], rock: [0.26, 0.15, 0.08], rough: 0.3, ripple: 1, stones: 0.15 }),
    bodies: [{ kind: 'andromeda', size: 95, up: 34, round: 4, roll: 24 }], entry: { from: 120, seconds: 58, speed: 24000, engine: 'A world nobody has named before you', beats: [{ kind: 'heat', from: 0.12, to: 0.36, power: 0.7, line: '2.5 million light-years from home.' }, { kind: 'gust', from: 0.45, to: 0.8, power: 0.5 }] },
    facts: ['Andromeda is the farthest thing you can see from Earth with your bare eyes.', 'Its light left when our ancestors were making the first stone tools.', 'One day it and our galaxy will meet.', 'Hubble counted 200 million of its stars, one by one.', 'This desert is imagined. The galaxy above it is real.'],
    hello: 'That is not the Milky Way.',
  },
  coral: {
    id: 'coral', name: 'Coral', where: 'In the Whirlpool galaxy', ground: true, imagined: 'Imagined. Nobody has seen a planet in another galaxy', g: 6.1, bar: 0.8, temp: [-5, 22], radius: 5600, day: 40, gas: 'Imagined',
    light: { up: 9, round: 52, color: [0.86, 0.92, 1], size: 0.32, fill: [0.12, 0.15, 0.25], expo: 1.1 }, air: { h: 8000, hm: 1400, ray: [0.035, 0.075, 0.17], mie: [0.12, 0.13, 0.15], eat: [0, 0, 0], g: 0.7, soft: [0.03, 0.04, 0.07] },
    stars: 0.5, weather: { kind: 'mist', amount: 0.5, wind: 0.25, color: [0.8, 0.9, 1] },
    skin: skin({ a: [0.3, 0.135, 0.12], b: [0.21, 0.085, 0.09], steep: [0.38, 0.2, 0.15], low: [0.12, 0.06, 0.07], rock: [0.28, 0.14, 0.12], rough: 0.5, stones: 0.4, gloss: 0.1 }),
    bodies: [{ kind: 'whirlpool', size: 78, up: 38, round: -8, roll: 0 }], entry: { from: 120, seconds: 58, speed: 26000, engine: 'A world nobody has named before you', beats: [{ kind: 'heat', from: 0.12, to: 0.36, power: 0.7, line: '31 million light-years from home.' }, { kind: 'haze', from: 0.4, to: 0.66, power: 0.5 }, { kind: 'gust', from: 0.5, to: 0.8, power: 0.5 }] },
    facts: ['The Whirlpool’s arms are full of newborn stars.', 'A smaller galaxy is pulling at one of its arms.', 'The light you see here left when Earth had no people at all.', 'These towers are imagined. The galaxy above them is real.'],
    hello: 'Two galaxies, dancing. It takes them hundreds of millions of years.',
  },
  mirror: {
    id: 'mirror', name: 'Mirror', where: 'In the Sombrero galaxy', ground: true, imagined: 'Imagined. Nobody has seen a planet in another galaxy', g: 7.4, bar: 0.9, temp: [2, 14], radius: 6000, day: 60, gas: 'Imagined',
    light: { up: -3.5, round: 6, color: [1, 0.8, 0.62], size: 0.4, fill: [0.06, 0.075, 0.13], expo: 1.25 }, air: { h: 8000, hm: 1200, ray: [0.035, 0.08, 0.19], mie: [0.05, 0.045, 0.045], eat: [0.01, 0.03, 0.01], g: 0.74, soft: [0.006, 0.01, 0.022] },
    stars: 0.9, weather: { kind: 'mist', amount: 0.15, wind: 0.06, color: [0.7, 0.8, 1] },
    skin: skin({ a: [0.14, 0.14, 0.15], b: [0.09, 0.09, 0.1], steep: [0.07, 0.07, 0.08], low: [0.05, 0.05, 0.06], rock: [0.06, 0.06, 0.07], rough: 0.25, stones: 0.15, gloss: 0.5, sea: { level: 0, kind: 'mirror', color: [0.004, 0.007, 0.012] } }),
    bodies: [{ kind: 'sombrero', size: 100, up: 21, round: 0, roll: -9 }], entry: { from: 120, seconds: 60, speed: 28000, engine: 'A world nobody has named before you', beats: [{ kind: 'heat', from: 0.12, to: 0.36, power: 0.7, line: '28 million light-years from home.' }, { kind: 'gust', from: 0.42, to: 0.72, power: 0.4 }] },
    facts: ['A hand’s width of still water, as far as you can see.', 'The Sombrero weighs as much as 800 billion Suns.', 'Nearly 2,000 balls of old stars circle it.', 'We see it almost exactly from the side.', 'This water is imagined. The galaxy above it is real.'],
    hello: 'You are walking on the sky.',
  },
  ember: {
    id: 'ember', name: 'Ember', where: 'In the Cartwheel galaxy', ground: true, imagined: 'Imagined. Nobody has seen a planet in another galaxy', g: 4.1, bar: 0.3, temp: [-60, -8], radius: 4300, day: 26, gas: 'Imagined',
    light: { up: 13, round: 70, color: [0.8, 0.88, 1], size: 0.5, fill: [0.09, 0.12, 0.2], expo: 1.05 }, air: { h: 9000, hm: 1500, ray: [0.02, 0.05, 0.12], mie: [0.05, 0.06, 0.08], eat: [0, 0, 0], g: 0.72, soft: [0.012, 0.018, 0.035] },
    stars: 0.7, weather: { kind: 'snow', amount: 0.45, wind: 0.3, color: [0.9, 0.95, 1] },
    skin: skin({ a: [0.6, 0.64, 0.7], b: [0.45, 0.5, 0.58], steep: [0.075, 0.072, 0.085], low: [0.38, 0.46, 0.56], rock: [0.07, 0.068, 0.08], rough: 0.4, gloss: 0.3, deep: 0.6, ripple: 0.35, stones: 0.5 }),
    bodies: [{ kind: 'cartwheel', size: 82, up: 36, round: -6, roll: 14 }], entry: { from: 120, seconds: 60, speed: 22000, engine: 'A world nobody has named before you', beats: [{ kind: 'heat', from: 0.12, to: 0.36, power: 0.6, line: '500 million light-years from home.' }, { kind: 'ice', from: 0.42, to: 0.74, power: 0.6 }, { kind: 'gust', from: 0.42, to: 0.8, power: 0.55 }] },
    facts: ['Long ago a smaller galaxy fell straight through this one.', 'The ring is the splash. It has been growing for 440 million years.', 'Behind the wave, new stars light up by the billion.', 'The light you see here is older than the first trees on Earth.', 'This snow is imagined. The ring above it is real.'],
    hello: 'You are as far from home as this ship can take you.',
  },
};
export const WORLD_IDS = Object.keys(WORLDS) as WorldId[];

/** How high you jump with the push that lifts you half a metre at home. */
export const jumpHeight = (g: number): number => 0.5 * 9.82 / g;
/** Pressure in bar at a height in metres. */
export const pressureAt = (w: World, alt: number): number => (w.air ? w.bar * Math.exp(-alt / w.air.h) : w.bar);
/** What 70 kilograms feel like here, in kilograms. */
export const weightOf = (w: World, kg = 70): number => kg * w.g / 9.82;
