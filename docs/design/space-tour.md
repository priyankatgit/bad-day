# Bad Day: the space tour

Status: built (28 December 2026). Not yet played on a real phone.

## Why

A person who will never be an astronaut should feel what it is like to be one: ride the largest rocket ever built off the pad, look back at the Earth, then go anywhere and stand there. Nothing is locked and nothing can kill you. The feeling matters more than winning.

The owner's words: "make them experience, if it is possible by humankind, how it would like to enjoy each planet." The city tour idea was dropped; this is the big piece.

## What you do

1. **Launch.** The rocket stands on the pad before sunrise. One press lights the engines. Through the clouds, the hardest push, the boosters fall away and tumble back to Earth, the sky goes black, the engines stop, silence.
2. **Fly.** Mouse or thumb steers. W and S (or two buttons) change the speed in eight steps, from orbit speed to light speed and far beyond it.
3. **Choose.** M opens the star map: our solar system, other suns, wonders, other galaxies. Pick one and the ship takes you there. Or fly there yourself.
4. **Land.** Come close and press E. You fall into the air of that world. Each one has its own trouble, taken from what real probes met. Keep the ship in the bright ring with the mouse or arrows. Let go, and the autopilot catches it: you are never sent back.
5. **Walk.** The hatch opens. Real gravity: on the Moon you jump six times as far. Real sky colour, real size of the Sun, real weather. Short facts appear as you go. E takes off again.
6. **Further.** A wormhole opens to four galaxies. The black hole can be circled, and entered.
7. **Auto tour.** One switch, and the ship does all of it by itself, world after world. Touch the controls at any moment to take over.

## Decisions

| Decision | Why |
|---|---|
| A chapter of its own beside the story, on the first screen | It is calm; the story is angry. Neither should wait for the other |
| No failing, ever. Trouble costs comfort (shaking, glowing, alarms), not the trip | "Open the gate for all things" |
| Mostly seen from outside, close behind the ship; V changes to the window seat | A landing is a film shot only if you can see the ship in it |
| One kind of ground for every world: heights worked out in code, seen from space down to the pebbles without a cut | Nothing to download, and the same ground can be walked on and tested |
| Gas worlds have no ground, so you stand on the ship's own deck, hanging under a balloon among the clouds | True: there is nothing to stand on |
| The tour opens as its own start of the page, under its own address (#tour) | The city and the film are not loaded, so a phone has all its memory for the worlds |
| Distances are squeezed, but the numbers on screen are the real ones | Otherwise Mars is months away |
| Worlds around other suns say "imagined from what is known" | Nobody has seen them |
| No ticking, no clock sounds. Engine, wind and weather carry the sound, and our own organ theme grows with the speed | The owner's rule from the film |

## Rules for the picture, learned from the owner's first look

The owner, 28 December 2026: the Earth flickered in strange colours from high up, the rocket was half hidden, and the main stage came from nowhere. "It looks like the scene is not everything connected."

- **One lens, one depth.** `src/tour/lens.ts` keeps ships in the near half of the depth and the ground in the far half, and does so by itself after every change. When one line of code undid that, the Earth was drawn over the rocket.
- **Judge moving pictures, not single ones.** A still picture hides flicker and jumps. Compare neighbouring frames, and look at every handover as a strip of twelve.
- **Whatever is seen from far away must be read smoothed.** Fine maps step back when one dot covers more than they can show.
- **Two stages meet in the same picture.** Free flight and every visit join over the edge of the world: the nose 33 degrees down, at a height of 0.36 of its radius, the Sun in the same place. `overWorld` in `src/tour/fly.ts` works that out, and the launch ends there too. The visit wears the very globe you flew up to, and lets it fade as its own ground comes near; `src/tour/cover.ts` does that. The ship keeps its pose from one stage to the next (`src/tour/glide.ts`).
- **Never lose the subject.** The boosters are followed down, then the lens climbs back along the fire to the rocket. The Earth stays in view until it stands there whole. On arrival the lens steps back, the ship goes low into a corner, and the world fills the window.
- **Every world shows its best face.** You arrive over Mars with the great canyon, over the Moon with its dark seas. The faces are painted from what probes saw, not from chance.
- **A pattern that is blown by wind must not wind up.** Stretching one picture for minutes tears it. The bands of the gas giants fade between two short phases.
- **Take over anywhere.** The tour that flies itself starts from where you are, not from the top of its list, and it finds its way again if somebody turned the ship away.
- **The right size of stone.** On Titan the Huygens probe saw pebbles as large as a hand. A boulder there is a mistake, however good it looks.

## Approaches considered

- **Ready-made planet maps from NASA:** the most exact from far away, but tens of megabytes, and blurred when you stand on them. The whole game is 3 MB.
- **One endless seamless universe:** no hidden joins, but numbers that large break the picture on a phone, and most of the time would be spent in empty black.
- **Places joined by hidden cuts (chosen):** space, air and ground are separate stages. The two stages meet in the same picture, or inside something real: cloud or the tunnel of light.

## The crew asks

- Director: does your stomach drop at the hardest push, and does the silence after it make you hold your breath?
- Science adviser: every fact from NASA, ESA or the mission's own team, with the date it was checked.
- Cinematographer: would this frame hang on a wall?
- Sound designer: could you tell the world with your eyes shut?
- First audience: would a child ask for one more planet?

## Phone first

The owner, 28 December 2026: the whole tour should be next level on a phone. So the phone is a main stage, not a cut-down copy:

- Everything that costs time per dot is worked out once on a small map or at the corners: the sky, the haze, the clouds (drawn small and built up over several pictures). The same picture then runs on a phone's chip and on a slow laptop.
- Thumbs first: every action has a large button near the thumb that needs it, and nothing important hides under a thumb.
- Files may be fetched ahead of time. The game already stores every file of a new version when it starts, so the whole tour works offline. Worlds are prepared before you reach them: the next one is made while you look out of the window.
- Sideways is the main way to hold it. Upright works too: the lens steps back so the whole ship fits, and nothing on screen covers anything else.

## What is true, and where it was checked

All numbers live in `src/tour/worlds.ts`. Checked on 28 December 2026.

| What | Where |
|---|---|
| Gravity, pressure, temperature, size, day, gases of the planets, the Moon and Pluto | NASA fact sheets, nssdc.gsfc.nasa.gov/planetary/factsheet |
| Gravity of Io, Europa, Titan and Enceladus | Worked out from mass and size in the NASA satellite fact sheets |
| Moon weather, Mercury, Venus (467 °C, acid clouds, 360 km/h winds), Mars (-153 to 20 °C), Jupiter, Saturn, Uranus, Neptune, Pluto, Io, Europa, Titan, Enceladus | The page of each world at science.nasa.gov |
| Landing on Mars: 19,500 km/h, 1,300 °C, parachute at 1,512 km/h about 11 km up | JPL press kit for Mars 2020 |
| The fall into Jupiter: 170,590 km/h, 228 times Earth's gravity, 58 minutes, 22.7 bar | NASA, Galileo probe |
| Landing on Titan: 2 hours 27 minutes on the way down, 72 minutes on the ground | NASA, Huygens probe |
| Landing on Venus: 457 °C, 89 atmospheres, 127 minutes | The Venera 13 mission |
| The Sun: 5,500 °C at the surface, corona up to 2 million °C; closest visit 6.2 million km at about 700,000 km/h | NASA, Parker Solar Probe |
| Blue sunsets on Mars | NASA, Curiosity in Gale crater |
| Where the planets stand today | JPL, approximate positions of the planets, ssd.jpl.nasa.gov/planets/approx_pos.html |
| TRAPPIST-1e, 55 Cancri e (about 1,540 °C on its day side) | NASA exoplanet catalogue, Webb mission |
| Launch times: loudest push at 1:12, boosters away at 2:09, core stage away at 8:14, 8.8 million pounds of thrust | NASA, Artemis II launch day, 1 April 2026 |
| Black holes: Sagittarius A* has 4 million Suns; near the edge, 6 hours in orbit make you 36 minutes younger | NASA black hole pages and visualisation |
| Andromeda 2.5 million light-years, Whirlpool 31, Sombrero 28, Cartwheel about 500; the Pillars 7,000 light-years | NASA, Hubble and Webb pages |

## What is imagined, and said so on screen

- The ground and sky of TRAPPIST-1e: nobody has seen it, and nobody knows yet if it has air.
- The exact mountains, dunes and craters. Their kind is right for each world; the places are not real ones.
- The four worlds in other galaxies, completely.
- The wormhole. None has ever been found.
- What is inside a black hole. NASA is clear that a black hole is not a way to somewhere else; the way out is ours.
- The ship, and how fast it goes.
