# Bad Day: the intro film

Status: built (26 December 2026).

## Why

The game should open like a cinema film about an attack on Earth, so that by the first shot the player feels small, then angry, then powerful. Anyone can skip it.

## Shots (3 min 8 s)

| Starts | Shot | Picture | Feeling | Sound |
|---|---|---|---|---|
| 0:00 | Earth | Sunrise over the night side, city lights | Quiet awe | One far note, a lonely piano starts the theme |
| 0:09 | Moon | Earth climbs over the edge | Tenderness | Strings lift with the Earth |
| 0:15.5 | Sun | Fire in slow motion | Power | The organ opens stop by stop, then is cut off |
| 0:23.5 | Mercury to Neptune | Every planet close, then a rush to the next | Wonder, speed | Soft strings and running notes, then a new harmony for each world. Biggest pipe at Jupiter, whole theme at Saturn |
| 1:07 | Voyager | A small machine in the dark | Loneliness | Almost nothing: "hello" on the piano, a radio signal |
| 1:15.5 | Nebula | Pillars of gas, new stars | Warmth | Strings and voices answer the theme |
| 1:24 | Black hole | Time slows over the burning disc | Awe, fear | The theme sinks two octaves, then silence |
| 1:34.5 | Milky Way | The whole spiral | Smallness | Everything at once |
| 1:43 | Galaxies | Andromeda, Whirlpool, Sombrero, Cartwheel | Distance | More stops at each galaxy, then silence |
| 1:59.5 | Fleet | Under an enormous ship, hundreds more behind | Dread | The theme, bent wrong, and great blasts |
| 2:10.5 | Crew | Ranks of soldiers, a hologram of Earth, the commander's eyes open | Fear | A heartbeat that speeds up, silence, one blow |
| 2:23 | Wormhole | A sphere in space, then the dark tunnel | Rush | Racing organ, a breath, then only pressure and voices |
| 2:33.5 | Arrival | Past the planets, fire, cloud, lightning | Panic | Drums double, thunder on each flash |
| 2:41 | White sky | Out of the cloud over the city | Held breath | The piano tries the theme and is cut off |
| 2:45 | Attack | Ships drop, beams cut towers down | Terror | War drums. Every beam lands on a beat, the music steps back for it |
| 2:58.5 | Hero | One person on a roof. The camera moves into their eyes | Defiance | Piano, a shotgun pumped, then the theme with everything |

The game then starts without a cut.

## Rules

- Skip at any time with Space, Enter or a click. Esc pauses; the film waits.
- Galaxy and planet shapes follow NASA descriptions but are drawn in code. No downloads.
- The music is original. Every organ pipe, string, voice and piano note is built in code (`src/audio/orchestra.ts`), and the score is in `src/audio/score.ts`.
- Sound events are tied to the same timeline as the picture, and the picture follows the clock of the sound card.
- Every scene is shown to the graphics chip once, out of sight, before the film needs it (`src/render/warm.ts`). Without this the picture freezes at the cuts.
- Blood is not shown in the film. Flashes follow the "Bright flashes" setting.

## Shape sources

- Milky Way: thick central bar with two major arms attached to its ends (NASA/JPL-Caltech, Spitzer).
- Cartwheel: bright inner ring, colourful outer ring, spokes, about 500 million light-years away (NASA, Webb).
- Andromeda, Whirlpool, Sombrero: from general astronomical knowledge.
