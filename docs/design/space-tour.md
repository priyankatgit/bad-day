# The Whole Universe: how it is made

Status: built (28 December 2026). Not yet played on a real phone.

## Why

A person who will never be an astronaut should feel what it is like to be one: ride the largest rocket ever built off the pad, look back at the Earth, then go anywhere and stand there. Nothing is locked and nothing can kill you. The feeling matters more than winning.

The owner's words: "make them experience, if it is possible by humankind, how it would like to enjoy each planet." The city tour idea was dropped; this is the big piece.

## What you do

1. **Launch.** The rocket stands on the pad before sunrise. One press lights the engines. Through the clouds, the hardest push, the boosters fall away and tumble back to Earth, the sky goes black, the engines stop, silence.
2. **Fly.** Mouse or thumb steers. W and S (or two buttons) change the speed in eight steps, from orbit speed to light speed and far beyond it.
3. **Choose.** M opens the menu, "Where to?": our solar system, other suns, wonders, other galaxies. Pick one and the ship takes you there. Or fly there yourself.
4. **Land.** Come close and press E. You fall into the air of that world. Each one has its own trouble, taken from what real probes met. Keep the ship in the bright ring with the mouse or arrows. Let go, and the autopilot catches it: you are never sent back.
5. **Walk.** The hatch opens. You walk down the steps of the ship, and back up and in whenever you like. Real gravity: on the Moon you jump six times as far. Real sky colour, real size of the Sun, real weather. Short facts appear as you go. E takes off again.
6. **Further.** A wormhole opens to four galaxies. The black hole can be circled, and entered.
7. **Look closer.** Rest your eyes on something in the sky or on the ground, and it tells you what it is. H turns your head to where home is. On the Moon, Mars, Venus and Titan the real machines that people left there stand a short walk away. A logbook in the menu keeps every place and every story.
8. **Sink.** On the worlds of gas, G lets the deck go down, into the dark and the heat, to where the last probe fell silent, and up again.
9. **Meet what drifts between the worlds.** The space station, the Webb telescope, a comet, the asteroid belt and Voyager 1. Nothing to land on, so the ship goes round them, lights them with its lamps, and they tell three or four short stories. At full power it curves past them.
10. **Go outside.** Beside the space station, E opens the hatch. You float out on a line, with small jets on your back, over a turning Earth. There is a lost bag to catch, a wing to roll out, and seven stories. One press brings you home.
    **Or go inside.** G beside the station: the lens floats in through the round window, and you drift through five rooms by night. How it was made: [inside the station](station-inside.md).
11. **Rise.** B, or a touch on the round map, lifts the lens off the ship. In one unbroken pull you see the planets, the neighbouring suns, the Milky Way, and other galaxies. Touch a place: a course is drawn, with its direction, distance and time. One press, and the ship flies it while you watch from above. The lens sinks back by itself when you arrive.
12. **Auto tour.** One switch, and the ship does all of it by itself, world after world. Touch the controls at any moment to take over.
13. **Begin at home.** Choose your town and stand on a hill under tonight's real sky. Look through the telescope, then fly to what you see. From space, G beside the Earth brings you there too.

## Decisions

| Decision | Why |
|---|---|
| The front page is space. The monster game it began with, Bad Day, is one small button at its foot | It outgrew the game, and the owner wanted people to arrive in space. It is calm; the monster game is angry. Neither should wait for the other |
| The opening is one picture that moves: the Sun coming up behind the Earth while everything loads | It is the first thing anybody sees, and it is seen before a single line of the game has run. Only places and opacity change, so it never stutters |
| No failing, ever. Trouble costs comfort (shaking, glowing, alarms), not the trip | "Open the gate for all things" |
| Mostly seen from outside, close behind the ship; V changes to the window seat | A landing is a film shot only if you can see the ship in it |
| One kind of ground for every world: heights worked out in code, seen from space down to the pebbles without a cut | Nothing to download, and the same ground can be walked on and tested |
| Gas worlds have no ground, so a round stand unfolds under the ship and hangs from a balloon among the clouds, with the ship in its middle | True: there is nothing to stand on |
| The tour opens as its own start of the page, under its own address (#tour) | The city and the film are not loaded, so a phone has all its memory for the worlds |
| Distances are squeezed, but the numbers on screen are the real ones | Otherwise Mars is months away |
| On gas worlds the deck can sink, and stops at 22.7 bar | That is where the Galileo probe sent its last word. What lies deeper would crush anything |
| The machines are the real ones, in their real state: the landing stage without its cabin, the rover with dust on its panels | An explorer finds things. True things are the best to find |
| Stories come only when you look, one at a time, and are never read out | Curiosity is yours. A lesson would spoil it |
| The badge on the suit is one word in `src/tour/patch.ts` | The owner asked for the emblem of India's space agency. If it may not be used, one word brings the flag or our own badge |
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

## Rules for detail, from the owner's second look

The owner, 28 December 2026: "just think about like building a Hollywood class movie, detailing is most important and realistic experience."

- **Put the lens right against it.** Anything the player can walk up to is judged from one metre away: the ship, the suit, the engines, the old machines. If it looks like a drawing there, it is not finished.
- **Every part has a reason.** Tiles are black where the heat comes, nozzles are stained by fire, handrails stand where a hand would need them.
- **Things sit in the ground.** A shadow under them, dust on them, their feet a little below the surface. Without that they float.
- **Light comes from one place.** A world with the Sun behind it is a thin crescent, however pretty the full disc was. Nothing glows on its dark side.
- **No star shines through a world.** Three.js paints solid things before see-through ones, whatever order you give them. A world hung in the sky has to be painted among the stars, after them.
- **Clouds end in round heads.** A cloud cut off flat by the top of its layer looks like stone. A cloud with a hard rim against the ground looks like paper.
- **Fountains follow the throw.** Lava on Io and ice on Enceladus fly along true arcs for the gravity there. Flames that lick upwards look like a campfire.

## Rules for walking, from the owner's third look

The owner, 29 December 2026, on the steps of the ship: the astronaut could not walk back up to the door and go inside, "its just stumble. Lets make every walk real even on planet, treat it like real Hollywood style game."

- **The ship is a thing to walk on.** `src/tour/aboard.ts` knows every step, every wall and every room, as numbers with tests. Nothing else decides where a boot may stand.
- **A boot that stands, stands.** `src/tour/gait.ts` works out both legs from the place where each boot is on the ground: heel first, the knee gives a little, the back foot pushes off. On steps every boot takes one step. Prints and sounds come from the boot that comes down, not from a clock.
- **Weight shows.** Long slow steps on the Moon, short heavy ones on Jupiter, and a landing goes into the knees.
- **No cut between the world and the ship.** Down the steps, up the steps, through the door, into the seat, and off: each is one take. From far away the picture melts over to the foot of the steps.
- **Inside, your own eyes.** Nobody holds a camera in a corridor. Behind you, the lens swings round you before it would look through the hull.
- **Light in a room is worked out once.** How much of the room and of its lamps each corner sees is found while loading (`src/tour/cabin.ts`), and only the Sun through the door and the windows moves. That way it looks lived in and costs almost nothing.
- **Say what flies together.** The picture is gathered over many moments (`src/render/steady.ts`). Ship, stand, ropes and balloon move as one on the way down. When that was not said, the rails fell apart into dots. Every far world goes its own way too, up to three at once (`trail`, `largest`), and one that stands behind you never counts. Its slice of depth is no distance: unpressed, it tells where each point of that world really is. When this was wrong, the Moon looked as if built from squares wherever the picture was drawn with few points. So judge a world at the coarsest size (`post.resize(w, h, 0.52, 1)`), beside the bare picture.
- **A body is many parts.** Whoever walks is not one stiff thing: chest, head, arms, legs and boots each swing on their own, and each is followed on its own way (`limbs` in `suit.ts`, `limbAt` in `steady.ts`). As one piece, the suit broke into blocks with every step. And it is the walker who is followed on the way out of the door, not the ship behind (`follows`).
- **Stand up straight.** There is one suit for all of the tour. Beside the station it turns freely, so on the ground it is set upright anew (`upright`). Without that it kept the tilt of the last spacewalk and lay on the Moon.
- **A graphics card gives everything.** It draws every point of the screen, in the film too (`chipOf`, `filmSize`, `density`). When pictures get slow the sharpness gives way, and when it is calm again it comes back by itself. If that does not go well it waits longer before the next try, so it never seesaws (`sharp.ts`).
- **A planet stands still when you come near.** The ship glides to its place in one move, and in the fire of the air only the ship shudders.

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

## Always the newest

The owner, 29 December 2026: when there is a new version, a nice window with "Update app" and "Close", right after the first screen.

- **Asked while the Sun comes up** (`src/pwa/boot.ts`). The question goes out with the first line of the page. If something newer exists, the window opens over the sunrise, before the rocket is built: the buttons answer at once, and nobody waits for a rocket that is thrown away. The start waits at most 1.1 seconds for the answer, and without internet not at all.
- **Only what has changed is loaded**, and the window says how much that is. A dropped signal keeps what has arrived.
- **"Close" is a real answer.** The tour starts as it is, the new version comes in quietly, and is used from the next start. Nobody is asked twice about the same one.
- **An answer that comes late** is kept for a moment where nothing is interrupted: the front page, or the pause.
- **What is new, in a few words,** stands as `news` in `package.json`. It has to be written anew for every version.

## Music for the mood, and drifting

The owner, 29 December 2026: "give different music experience as well, to give more engagement, like space and a healing vibe."

**Five pieces, one orchestra** (`src/tour/moods.ts`). All of them are written while they play, by the same instruments, so no file is loaded and none ever repeats exactly.

| Piece | How it is made | Where it plays by itself |
|---|---|---|
| Cinema | The theme of the tour, which grows with what happens | The launch, always. Whatever is fast |
| Calm | Wide chords that open for four seconds and close for six, a few piano notes far apart | Drifting, and every second place you come to |
| Night song | A lullaby in slow threes that slows down at the end of each line, and then is silent for a while | Tonight's sky |
| First light | The same way of playing as Cinema in a bright key, with a tune that climbs | The spacewalk, and now and then between worlds |
| Seven worlds | The planets of TRAPPIST-1, each sounding once in every one of its years. The shortest year, 1.51 days, takes four seconds. A year twice as long is a note one octave deeper | Everywhere round TRAPPIST-1 |

- **It never cuts.** One piece goes while the next one comes, over a few seconds.
- **No clock.** A test looks for anything struck again and again at even steps and fails if it finds it.
- **What is fast or dangerous is never sung to sleep**, unless you have chosen that yourself. On foot the calm piece leaves long gaps, so that the wind of the world is heard.
- **A choice in Settings**, and you hear it at once, there in the pause.
- We say "calm", never "healing" or anything a doctor would say. Six slow breaths a minute, longer out than in, feel good to many people. More than that we do not promise.

**Drift** (`src/tour/still.ts`). Not a tour and not a screen saver, but one slow shot after the other: the Earth into the evening, Saturn and its rings, the Moon with the Earth behind it, the Sun coming up over the lights of the cities, Neptune, Mars low over its ground, Jupiter. About eight minutes, then it begins again.

- No ship, no words, no numbers, and nothing small in the way. Only the worlds, the stars and the light.
- Each move is soft at both ends, never faster than a degree or two a second, and each picture melts into the next for four and a half seconds.
- The ring of light leads your breath for a minute and a half. Then it goes too, and leaves you alone with the picture. It follows the music where there is music.
- One touch, click or key wakes you, and does only that. The ship glides from where you are to its place beside that world.

## Light speed

The owner, 28 December 2026: "it doesn't seem anything, it looks more static. Create that aura." What was only stars running past is now a sequence with a wall in the middle:

- **What really happens, near light speed:** the whole sky crowds together in front of you, blue and bright there, red and dark behind. That is known physics, and the stars, the Milky Way and the light on the hull follow it.
- **At light speed** a wave of light breaks round the ship, once, with one deep swell of sound. The glow round the nose has a true core: at such speeds even the thin gas between the stars would hit like a beam. How it looks is our picture of it.
- **Beyond light** nothing is known. A river of light runs past, and the screen says "Imagined, all of it".
- No white flash that fills the picture, no smeared picture, no cut. It must be a joy to look at for minutes.

## Outside, on a line

What the crew agreed on before anything was built:

- **One shot.** The lens leaves its place behind the ship, comes round to the hatch, watches you float out, and becomes your eyes. It never cuts. A press makes the film run faster, it does not skip.
- **You fly as they do.** Small pushes of gas, and what moves keeps moving. A quiet helper in the pack slows you when you let go, so that nobody gets lost. You push off softly from whatever you touch. The line is 90 metres long and hangs as a real rope would.
- **Only what you could hear.** The air leaves the small room with a sigh, the bolts come through your boots, and after that there is the fan in your suit and your own breath, quicker when you work. The music is almost gone, and comes back with the sunrise.
- **Day and night.** The Sun goes round in under five minutes instead of 90. At night the lamps on your helmet and on the station come on, the air at the edge of the world glows faintly, and cities, towns, villages and the roads between them shine below.
- **Something to do, nothing to fail.** Catch the bag, roll out the wing, look in at the Cupola, or only float.
- **The station up close.** Rails, handles, cables, quilted walls, solar cells the size of a hand, and one lit window with somebody in it. It is built in small steps while you still fly round it, so the picture never stops.

## Which way is north?

The owner asked for south, north, east, and a compass. There is no north in space. On this ship, "north" is up on the map of the solar system, seen from above the north pole of the Earth, and "east" is where the Sun stands, seen from the Earth, on the first day of spring in the north. Astronomers count from the same line. What counts is that it never changes: Saturn stands where the compass says.

- Directions are the true ones, for planets (where they stand today), stars, the middle of the Milky Way, and other galaxies.
- Distances are squeezed, or nothing would fit on one map. Farther always stays farther. The numbers beside the names are the real ones.
- Names never cover each other or a button. When there is no room, the place keeps its mark and loses its name until you come closer.

## Where to?

The owner, 29 December 2026: the spacewalk and every other choice must also be in this menu, so that nobody has to come out of the journey to find something. What was a star map is now the one place for everything.

- **Two kinds of things.** Places, in four lists, and "Things to do" (`menu.ts`): what the button in front of you does now, a spacewalk, tonight's sky, the bird's eye view, leaning back, the window seat, the launch, the film, settings, and on the ground, where home is. What is offered fits where you stand, and nothing is offered twice.
- **Go there, or do it there.** A place where something waits has a second button: land there, go outside, fall in, fly through it. The ship flies there and does it by itself (`createErrand`). Whoever takes the controls on the way has changed their mind, and nothing more happens.
- **From anywhere.** A choice made on a world, on the hill at night or in another galaxy works at once: the picture melts to the ship above the Earth and goes on from there (`cut` in `journey.ts`). The launch pad is built again while you look down at the Earth, so there is no loading screen.
- **Nothing off the glass.** On a phone everything stands in rows, held upright or sideways. No list has to be pushed to the side to be seen.
- **Bad Day is not in it.** It is another game, with its own door.

## The film while it fuels

The owner's wish: something to see while the rocket is being fuelled, something that belongs to the journey.

- **One take.** Sunrise over India, the Moon with the Earth behind it, Saturn from its lit side, over its north pole and into its shadow, out through an arm of the Milky Way, thousands of galaxies, and down into a black hole. 41 seconds, no cut. Every scene hands over to the next in the dark or in the light, never in a blank.
- **Never in the way.** The first time it is seen whole. As soon as the rocket is ready there is a Skip. Whoever saw it before is let through at the next quiet moment. It can be seen again from the front page.
- **It does not stop when the page does.** Building the rocket keeps the page busy for up to 13 seconds at a stretch. So the film has a thread, a canvas and a clock of its own (`film.worker.ts`). A browser gives a canvas to another thread only while the page is free, so the film gets its canvas first, and only then the rocket is begun. When that order was wrong, the film came too late or not at all, on real Chrome only.
- **Sound is on from the start** (`src/audio/ear.ts`). Where the browser allows it, it begins by itself. Everywhere else the first touch, click or key begins it, wherever it lands, also on the loading screen. The small button in the film turns it off and on, and the choice is kept. The orchestra is called in under the sunrise (`src/audio/band.ts`), pedal, flute and strings first, so the film has its music from its first second.
- **The chip learns ahead, and gets one heavy picture at a time.** Measured in an empty Chrome on a weak Intel chip: while the paint programs of the planets were translated one after the other, the film moved 7 seconds in 35, and at its end the front page froze for 10 seconds. Now the programs of the next pictures are translated side by side in the background (`paintReady`), the next picture waits until the last one is finished (`turn.ts`), and the front page is drawn three times under the film. The film then runs in real time from start to end, also on a first visit. Always measure this with an empty browser profile: a browser that has seen the page before hides it.
- **A safety net.** During the tests one Chrome, open for days, lost the graphics chip three times and then gave no 3D pictures at all until it was closed. The cause was never found, and it could not be repeated. So if the chip is ever taken away, the page starts again by itself, at most twice, and a device on which that happened during the film never gets the film again (`rescue.ts`).
- **Painted, not played.** There is no video. Everything is calculated for each picture (`reel.ts`), so it is as sharp as the screen and costs 50 KB. On a slow chip it is painted with fewer points; the stars and the words never are.
- **Few words.** A name and one number for each place.
- **Whoever asked their device for calm pictures** does not get it.

What is chosen for the view: the speed, and that all these places lie on one line. What is true: Saturn's hexagon, its shadow on the rings and theirs on it, the thin bright line of light through its air, the two large arms of our galaxy, and how a black hole bends the light of its own disc.

## Tonight's sky, over your own home

The owner's wish: see which planets are up where you live, then fly to one. It is the one part of the journey that anybody can check by opening a window.

- **It has to be right.** The Sun, the Moon and the planets are worked out for this minute and this town (`heavens.ts`) and tested against JPL Horizons: within 0.05 degrees, Saturn within 0.08. That is a tenth of the width of the full Moon. The four large moons of Jupiter stand on the side where a telescope shows them tonight.
- **All the stars that the bare eye can see.** 5,080 of them, down to magnitude 6, packed into 40 KB (`starlist.ts`, made by `scripts/stars.mjs`). They twinkle more and turn redder near the ground, as real ones do. The Moon drowns the faint ones.
- **Where you live is yours.** You choose your town from a list. The page never asks the device where it is, and nothing leaves it. It works without internet.
- **A telescope, not a list.** Look at a planet, press once, and you put your eye to the glass. Jupiter waits far out until you have seen its moons. Press again and you fly there, and the picture of the eyepiece melts into space.
- **The night in one strip.** From before sunset to after sunrise, with a line for each planet while it is up. Pull it, or let the night pass in 75 seconds. When stars turn and the hill stands still, the steady picture has to know which is which (`uSky` in `steady.ts`), or the stars tear.
- **The right night at any hour.** In the morning it shows the night that is coming, never the one that is over. In the far north in June the Sun does not set, and the page says so.
- **Sound.** A mild breeze, the sea far below, and small singers in the grass: one long even purr, only where and when the night is warm. Nothing that ticks.
- **Ready in four seconds.** At night no mountain throws a shadow, so the three maps of the ground are made side by side (`start` in `ground.ts`). One after another, it took thirteen.

What is changed for the eye: the Moon is drawn 1.6 to 3.6 times as large as it is, because on a screen it would be a few dots. The Milky Way is as a camera sees it, brighter than to the eye. The hill is ours, and the same for every town.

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
| The years of the seven planets of TRAPPIST-1 in days, and that each is close to a simple ratio with the next | NASA/JPL, "Astronomers confirm orbital details of TRAPPIST-1's least understood planet"; Luger and others 2017, arxiv.org/abs/1703.04166 |
| TRAPPIST-1e, 55 Cancri e (about 1,540 °C on its day side) | NASA exoplanet catalogue, Webb mission |
| Launch times: loudest push at 1:12, boosters away at 2:09, core stage away at 8:14, 8.8 million pounds of thrust | NASA, Artemis II launch day, 1 April 2026 |
| Black holes: Sagittarius A* has 4 million Suns; near the edge, 6 hours in orbit make you 36 minutes younger | NASA black hole pages and visualisation |
| No ground on Jupiter, Saturn, Uranus and Neptune | NASA facts pages of each planet, science.nasa.gov |
| How far down a machine has worked in Jupiter: 58 minutes, 22.7 atmospheres | science.nasa.gov/mission/galileo-jupiter-atmospheric-probe |
| WASP-17 b: about 1,300 light-years, about 1,500 °C, clouds of tiny quartz crystals | science.nasa.gov/exoplanet-catalog/wasp-17-b, and Webb's report of the crystals at science.nasa.gov/missions/webb |
| Apollo 11: landed 20 July 1969, the landing stage and the tracks still seen from orbit; its laser mirror is still in use | science.nasa.gov/resource/apollo-11-landing-site, jpl.nasa.gov |
| Opportunity: planned for 90 days, worked almost 15 years, 45.16 km, last word 10 June 2018 | science.nasa.gov/mission/mer-opportunity |
| Venera 13: 1 March 1982, built for 32 minutes, worked 127 | en.wikipedia.org/wiki/Venera_13 |
| Huygens: landed 14 January 2005, still the farthest landing | science.nasa.gov/mission/cassini/spacecraft/huygens-probe |
| Enceladus: 101 fountains, about 400 metres a second, Cassini flew through them | jpl.nasa.gov, science.nasa.gov/saturn/moons/enceladus |
| Io: lava fountains | science.nasa.gov/jupiter/jupiter-moons/io |
| Andromeda 2.5 million light-years, Whirlpool 31, Sombrero 28, Cartwheel about 500; the Pillars 7,000 light-years | NASA, Hubble and Webb pages |

| The space station: 109 metres, lived in since November 2000, once round in 90 minutes, 16 sunrises a day | nasa.gov/international-space-station/space-station-facts-and-figures |
| Spacewalks: 121 °C in the sunshine, minus 157 in the shade, a line that holds you, a small pack with jets to come back with | nasa.gov, spacewalk and spacesuit basics; ntrs.nasa.gov/citations/19980237687 |
| The first person outside: Alexei Leonov, 18 March 1965, about 12 minutes, a line of about five metres | NASA and ESA history pages |
| The lost tool bag: 1 November 2023, seen from the ground with binoculars | Smithsonian Magazine, CBS News |
| The Cupola: seven windows, six to the sides and one down, since February 2010 | nasa.gov/international-space-station/cupola, esa.int |
| The round pane of the Cupola: 80 centimetres, the largest window flown in space | esa.int, Cupola |
| The laboratory: racks on all four walls, a round window in the floor of 50.9 centimetres | nasa.gov/international-space-station/destiny-laboratory-module |
| Beds: a cabin as small as a telephone booth, the bag tied to the wall, a fan for fresh air | asc-csa.gc.ca, Sleeping in space; esa.int, Sleeping in space |
| Water: 98 percent is used again | nasa.gov/missions/station/iss-research/nasa-achieves-water-recovery-milestone-on-international-space-station |
| Water becomes a ball, held by its skin, and shows what is behind it upside down | nsta.org, Why is a water sphere shaped in space; plus.nasa.gov, Surface tension; nasa.gov/image-article/astronaut-nicole-manns-image-refracts-through-sphere-of-water |
| Two hours of sport a day, against the loss of muscle and bone | nasa.gov/missions/station/iss-research/astronaut-exercise |
| The belt hangs on a wall, and ropes hold the runner down | esa.int, Node-3 Cupola, T2 Colbert Treadmill |
| Sunita Williams ran the Boston Marathon in orbit on 16 April 2007, in about 4 hours and 24 minutes | guinnessworldrecords.com, Fastest time to complete a marathon in orbit; phys.org/news/2007-04-space-suni-williams-boston-marathon.html |
| How slowly it wobbles: only size and skin count | Lord Rayleigh, 1879, On the capillary phenomena of jets |
| Tortillas and no bread, because of the crumbs | asc-csa.gc.ca/eng/astronauts/living-in-space/eating-in-space.asp; airandspace.si.edu |
| Flames are round where nothing rises | svs.gsfc.nasa.gov/31394, svs.gsfc.nasa.gov/11640 |
| Lamps that turn warm before sleep, cool and bright to wake up | ntrs.nasa.gov/citations/20160005080 |
| A ship's bell, rung for those who come and those who leave | collectspace.com/news/news-110210a.html |
| Lettuce, cabbage and flowers under pink lamps | nasa.gov, Growing plants in space |
| The robot arm: about 17.6 metres, a hand at each end, walks end over end | asc-csa.gc.ca/eng/iss/canadarm2 |
| The first piece: Zarya, 20 November 1998 | nasa.gov/international-space-station/zarya-module |
| The wings that roll out: 18.2 by 6 metres, the eighth and last fitted on 5 November 2026, 160 to about 215 kilowatts | nasa.gov/blogs/spacestation, 15 June 2023 and 5 November 2026 |
| Webb: 1.5 million km away, mirror 6.5 metres in 18 pieces, gold, five layers of shield, 85 °C and minus 233 | science.nasa.gov/mission/webb/fact-sheet |
| Asteroids: more than a million wider than 1 km, all together lighter than the Moon | science.nasa.gov/solar-system/asteroids/facts |
| How far apart they are: about a million km. Estimates differ, and for the large ones it is more | earthsky.org/space/what-is-the-asteroid-belt, Scientific American |
| Comets: a few km of ice, dust and rock; two tails, blown away from the Sun. Halley's comet returns in 2061 | science.nasa.gov/solar-system/comets |
| Voyager 1: left on 5 September 1977, one light-day from the Earth since November 2026, a golden record with greetings in 55 languages, the picture of the pale dot in 1990 | science.nasa.gov/mission/voyager |
| Where Voyager 1 stands: 17 h 14.6 min, +12.4 degrees, 173 times as far as the Sun | theskylive.com/voyager1-info, skyandtelescope.org |
| How the sky looks near light speed | "What would a relativistic interstellar traveller see", Physics FAQ, math.ucr.edu/home/baez/physics; arxiv.org/abs/1703.05575 |
| Gas between the stars becomes a beam at such speeds | arxiv.org/abs/physics/0610030 |
| Where the planets stand | JPL, approximate positions of the planets, ssd.jpl.nasa.gov/planets/approx_pos.html, tested against JPL Horizons |
| The Moon, Jupiter's moons, the clock of the stars | Jean Meeus, Astronomical Algorithms, tested against JPL Horizons |
| The stars: place, brightness, colour | Bright Star Catalogue, 5th edition, heasarc.gsfc.nasa.gov |
| Antares: Mars could go round inside it | skyandtelescope.org, public.nrao.edu |
| Altair turns in less than ten hours | en.wikipedia.org/wiki/Altair, jpl.nasa.gov/images/pia04204-altair |
| Achernar, one of the flattest stars known | eso.org/public/news/eso0316 |
| Regulus: much faster, and it would fly apart. Sources say 86 to 96 percent of the way there | astronomy.com, The Lion's pumpkin-shaped heart; arxiv.org |
| Castor is six stars | jpl.nasa.gov, Castor the 6 star system; aasnova.org |
| Betelgeuse: 548 light-years. Older measurements say 640 to 720 | sci.news, en.wikipedia.org/wiki/Betelgeuse |
| Deneb: nobody knows exactly, 1,300 to 2,600 light-years | en.wikipedia.org/wiki/Deneb, earthsky.org |
| The Sun: a red giant in about five billion years, about 100 times wider, then glowing shells for some 10,000 years, then a white dwarf about as wide as the Earth | science.nasa.gov, The Life Cycle of a Sun-like Star; imagine.gsfc.nasa.gov, Life Cycles of Stars |
| From the falling cloud to a grown star like the Sun: about 50 million years | space.com, How was the Sun formed; Cambridge University Press says 30 to 50 |
| Hydrogen begins to burn at 10 to 15 million degrees | science.nasa.gov, Types of Stars; imagine.gsfc.nasa.gov |
| Red dwarfs: about three of four stars, none of them bright enough for bare eyes | earthsky.org; en.wikipedia.org/wiki/Red_dwarf |
| A star of a tenth of a Sun shines for about six trillion years, grows hotter, and never becomes a giant. None has died yet | iopscience.iop.org, The End of the Main Sequence; Adams and others 2004 |
| A star of 25 Suns lives about seven million years, and burns silicon to iron in about a day. The heart falls in within about a second | www2.lbl.gov, Nuclear Science wall chart; arxiv.org/pdf/1107.2234 |
| Up to about 20 Suns a neutron star is left, about 20 kilometres wide and heavier than the Sun. From there on a black hole | science.nasa.gov, Neutron Stars Are Weird; imagine.gsfc.nasa.gov, Pulsars |
| Where the oxygen, the nitrogen and the iron come from | science.nasa.gov, Where Your Elements Came From; chandra.harvard.edu/chemistry; arxiv.org/pdf/astro-ph/0601326 |
| Apollo 15, 2 August 1971: a hammer of 1.32 kilograms and a falcon's feather land together. As far as anyone knows both still lie there | nssdc.gsfc.nasa.gov, The Apollo 15 Hammer-Feather Drop; science.nasa.gov |
| A feather at home sinks at about half a metre a second | highered.mheducation.com, Giambattista and others, chapter 4 |
| Wind near the ground: 0.3 metres a second on Titan, up to 1 on Venus | science.nasa.gov, The Way the Wind Blows on Titan; eos.org, on Venera 9 and 10 |
| The Indian names of the stars | en.wikipedia.org/wiki/Nakshatra; Journal of Astronomical History and Heritage 22, 2019 (Agastya, Dhruva) |

## What is imagined, and said so on screen

- The ground and sky of TRAPPIST-1e: nobody has seen it, and nobody knows yet if it has air.
- The exact mountains, dunes and craters. Their kind is right for each world; the places are not real ones.
- The four worlds in other galaxies, completely.
- The wormhole. None has ever been found.
- What is inside a black hole. NASA is clear that a black hole is not a way to somewhere else; the way out is ours.
- The ship, and how fast it goes.
- That a visitor may catch the lost bag, which fell back into the air long ago, and roll out the last wing with one touch. The path over the ground, from the Indian Ocean over India to the Himalaya, is chosen for the view, and time runs about 20 times faster.
- The comet: its kind is real, this one is not. And the rocks of the belt stand far closer together than they do in truth.

In the life of a star the numbers are real, and the sizes are made for the eye: what else is changed stands in [life-of-a-star.md](life-of-a-star.md). The same for the race with light in [light-beam.md](light-beam.md). How the hammer and the feather fall, and what is ours in it: [hammer-and-feather.md](hammer-and-feather.md). How large the stars are, and how well that is known: [how-big.md](how-big.md).

Imagined too, without a word on screen: the deck under the balloon and that it could hold a ship, and where exactly the fountains of Io and Enceladus stand.

Often told, but not said in the game, because no good source was found or it is not settled: diamond rain, a planet made of diamond (55 Cancri e), footprints on the Moon that last millions of years, the flag of Apollo 11 lying on its side, the last words of Opportunity.
