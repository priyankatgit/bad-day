# The Whole Universe: the crew book

Status: in use. The owner is the final voice on everything here.

Opened before every scene, and again before a scene is called finished. If one crew member would say no, the scene is not finished.

## What we are making

A film you can play. It is free, with unlimited guns and ammo. The space journey should also make a child who loves space lean in and ask for more, then want to follow the story into the game.

## The crew

| Crew member | Owns | Asks of every scene |
|---|---|---|
| Director | The feeling, start to end | What should the player feel here, and do they? |
| Producer | Free, finished, runs well | Is it done, smooth, and still free with nothing locked? |
| Story writer | Plot, secrets, Noor's lines | What changes in the story because of this scene? |
| Storyteller (Noor) | The voice in the player's ear | Does she add something the picture cannot say? |
| Actor (the player) | The hero, from the roof onward | Is it the player who acts, not a video? |
| Cinematographer | Camera, lens, light, darkness | Would this frame hang on a wall? |
| Editor | Joins and pace | Does it flow, with no blank and no pause? |
| Composer | Themes and melody | Which theme plays, and how has it grown? |
| Music director | When music enters, swells, stops | Does the music hit on the picture? Is silence used? |
| Sound designer | Guns, creatures, ships, air | Does it sound like cinema, not like a toy? |
| Effects lead | Fire, wreckage, light, blood | Does it have weight and heat? |
| Creature designer | Aliens, inside and out | Frightening, never funny? |
| Weapons master | Every gun and its camera moment | Is this gun a joy, and unlike the others? |
| Science adviser | Every fact and planet | Has NASA been checked, and is it dated? |
| Continuity | Matching from scene to scene | Same time of day, damage, light and places? |
| First audience | Fresh eyes | Would someone stop here, or ask for more? |

## How they work together

1. **Before a scene: the call sheet.** One feeling, one story change, the camera move, the music theme, the main sound, Noor's line or her silence, what the player does, and how it joins the scenes on both sides.
2. **While making it.** Picture, music, voice and effects share one clock. If one moves, all move.
3. **After it: the screening.** Played from the scene before through the scene after, in Chrome. Each crew question is answered yes or no, and every no is fixed or shown to the owner.
4. **Then the owner watches.** Ears and heart decide, not measurements.

## Threads that tie it together

- **Hello.** Voyager carries a greeting. Noor sent another. Somebody answered.
- **Noor's theme.** Alone in space, broken in the attack, whole when the hero stands up.
- **Small against huge.** Earth in the dark, Voyager in the void, one person before an army.
- **The hand-over.** The film's last frame is the player's first. The actor takes over without a cut.

## One beat

Picture and sound run on one timetable, `src/cinema/timeline.ts`. Every cut falls on a half-second beat. The great moments (the eye, the plunge, the beams, the pump, the last hit) are written there once and used by both. The film follows the clock of the sound card, so a slow computer cannot pull them apart.

- **No ticking clock.** The owner found it too much (26 December 2026). Music and the low sounds of space carry the journey.
- **The theme** belongs to the hero. A lonely piano starts it over Earth. The organ plays it whole at Saturn, deep and slow at the black hole, and with everything at the Milky Way. The invaders hum it wrong. The piano tries again over the city and is cut off. The hero takes it back. After the door shuts, the piano starts once more, alone, and this time it is allowed to finish.
- **Silence** comes before the Milky Way, the fleet, the eye, the plunge and the attack. Quiet places must stay quiet, or the great ones are not great.
- **In space** effects are felt, not heard: only the low part, as through your own bones.
- The style is church organ, slow building and long silences. The melody is our own. Never copy a film's music.

## Lessons from the screenings

- **Weapons master.** A gun is a joy when four things land on one instant: the crack, the kick, the light and what it does to the target. A flash that covers the target hides the best part.
- **Effects lead.** Blood is dark, thin and in ropes that tear. Round bright drops look like sweets.
- **Cinematographer.** Mars has a thin, pale, dusty haze. A thick blue rim means Earth, and only Earth.
- **Editor.** Test each scene from the scene before it, and also with that scene skipped. The great ship was once missing for everybody who skipped the pickup.
- **Cinematographer.** A camera made for a man-sized target is far too close for a giant. Step back until the whole face fits.
- **Editor.** Something that big must not vanish. Let it fall, land out of sight, and send the dust back to us.
- **Producer.** An enemy shot slower than the player's ship is no danger at all. Let the test pilots play every fight before a person does.
- **Science adviser.** A pretty mistake is still a mistake. Saturn stood in front of the Sun and glowed as if lit from our side. As the thin crescent it has to be, it became the best picture of the tour.
- **Continuity.** Two scenes only join if both show the same thing from the same place at the same moment: ship, world, Sun and speed.

## The owner's notes so far

- Connected scenes, one journey. No blanks or pauses between them.
- Camera work inspired by Interstellar, Gravity and The Martian. Darker space, stars streaking past.
- A black hole, Voyager, and little-known facts about each galaxy.
- Aliens must not look funny. Gun sounds must be like a real film.
- Any high-tech weapon is allowed. All guns, full ammo, from the first second.
- No narrator for now: the storyteller's chair is empty until the owner calls her back.
- Sound close to the feeling of Interstellar, with everything aligned to the picture.
- Slow motion where it helps the feeling.
- Not only our planet: hidden facts about space, so people learn without noticing the time.
- Every planet, close up, showing its atmosphere, then quickly to the next. Real-looking Saturn rings. Jupiter must feel enormous and made of gas.

## The journey (built)

"Every planet" means the eight in our solar system. Distances and sizes are not to scale: Io and Europa sit near the flight path, and the Moon is placed so that Earth rises behind it. On screen for about five to ten seconds each: rush in, look closely, rush on.

| Stop | Close look | Lines on screen |
|---|---|---|
| Earth | Sunrise over the night side, thin blue air | "An ordinary Monday." "That thin blue line is all the air we have." |
| Moon | Craters, then Earth climbing over the edge | "Our only one." "It slips almost 4 centimetres further away every year." |
| Sun | Boiling surface and loops of fire, in slow motion | "One ordinary star." "It holds more than 99% of everything in our solar system." |
| Mercury | Bare craters, a sharp black edge, no haze | "No moons. Almost no air." "430 °C by day. -180 °C by night." |
| Venus | Thick yellow cloud with no gap in it | "Clouds of acid. Hot enough to melt lead." "One day here lasts longer than one year." |
| Mars | Rust-coloured rim, canyon and dust | "Two small moons. Thin, dusty air." "Home of the largest volcano in the solar system." |
| Jupiter | It fills the screen, the Red Spot turning | "115 moons. Made of gas, with no ground to stand on." "That red storm is wider than the whole Earth." |
| Saturn | Over the rings, in slow motion | "274 moons. More than any other planet." "Its rings are ice and rock, and mostly only 10 metres thick." |
| Uranus | Pale blue-green, lying on its side | "28 moons, and faint rings of its own." "It circles the Sun lying on its side." |
| Neptune | Deep blue, white streaks torn by wind | "16 moons." "The fastest winds of all: over 1,900 km an hour." |
| Voyager 1 | The golden record facing us, home a spark behind it | "The farthest thing we have ever sent." "Its call home now takes a whole day to reach us." |
| Pillars of Creation | Towers of gas, new stars | "Gas and dust, 6,500 light-years away." "New stars are being born inside." |
| Black hole | Low over the burning disc while time slows | "It hides at the heart of our galaxy, as heavy as 4 million Suns." "The arch is the back of its own disc. Gravity bends the light over." |
| Milky Way | Backing out until the whole spiral is in view | "Home. More than 100 billion stars." "Light needs about 100,000 years to cross it." |

Then Andromeda, the Whirlpool, the Sombrero and the Cartwheel, each with its own fact.

Checked 26 December 2026. Moon counts change as new ones are found: check them again before release.

- Planets and moon counts: NASA's facts pages, science.nasa.gov (each planet's own page, and /solar-system/moons/).
- Moon drifting away: science.nasa.gov/solar-system/moon/five-things-to-know-about-the-moon/
- Pillars of Creation: science.nasa.gov/asset/hubble/pillars-of-creation-visible-and-infrared-views/
- Black hole at our centre: en.wikipedia.org/wiki/Sagittarius_A*. Sun's share: en.wikipedia.org/wiki/Solar_mass
- Voyager 1, one light-day away since 18 November 2026: nature.com/articles/d41586-026-03672-1
- Sombrero: esawebb.org/news/weic2427. Cartwheel and Whirlpool: NASA's Astronomy Picture of the Day, 2022-08-24 and 2005-04-28.
