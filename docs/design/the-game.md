# Bad Day: first version design

Status: accepted as the target. Built from a small first version outward.

## Why

A game for letting out frustration that is also a great experience to play. Every shot should feel powerful. If shooting is not satisfying, the game has failed, even if everything else works.

## What you play

You stand on a neon city rooftop at night, in rain and fog. Weird creatures attack in five waves. You swap between three guns, survive, and end on a quiet screen showing the damage you did. One run takes about 8 to 10 minutes.

## The rooftop

- A main roof about 40 m across, with some cover.
- One long bridge, about 120 m, to a distant tower. This gives the sniper its long shots.
- Creatures come down the bridge and climb over the roof edges.

## Guns

Ammo never runs out. Full ammo mode is on by default: no reloading and no overheating. A switch in the pause menu brings both back.

| Gun | Ammo | Shot | Sound | Best against |
|---|---|---|---|---|
| Shotgun | 6 buckshot shells | Wide blast, throws creatures back | Deep boom, pump clack | Anything close |
| Minigun | 200-round tracer belt | Spins up, glowing stream, overheats | Rising whine, then a roar | Crowds |
| Sniper | 5 armour-piercing rounds | Scope, passes through several creatures | Sharp crack, distant echo | Far targets |

Each gun has its own recoil, muzzle flash, screen shake, empty shells and hit marks.

## Creatures

| Creature | What it does | How it pushes you |
|---|---|---|
| Splitter | Runs at you; breaks into two small ones when killed | Makes crowds for the minigun |
| Screamer | Stays far back and speeds up the others | Must be sniped |
| Stalker | Freezes while you look at it, moves when you look away | Forces close shotgun kills |

All are clearly non-human, with glowing weak spots that take double damage.

## Waves

1. Splitters
2. More splitters, from two sides
3. Screamers join
4. Stalkers join
5. Everything together, in large numbers

There is a short break between waves. God mode is on from the first start: every hit is felt, none takes life, on the roof, in the helicopter and in the ship. It can be turned off on the pause screen; then each hit takes about a third of its full number, and if you die, you restart the current wave.

## Long-range slow-motion kill

- Triggers on a sniper kill from more than 50 m, at most once every 8 seconds. A long-range sniper kill that ends a wave always triggers it.
- Time slows, sound drops to a heartbeat, and the camera follows the bullet to the hit.
- Blood sprays out, then speed and sound slam back.
- Lasts up to 2.5 seconds. You cannot be hurt during it, and a click skips it.

## Blood

- Spray at the point and direction of the hit.
- Wounds stay on the creature, and it drips as it moves.
- Splashes stay on the ground, with the oldest fading first to protect speed.
- Settings: full, reduced or off.

## Controls and settings

Mouse to aim and shoot, right-click to scope, WASD to move, Shift to sprint, Space to jump, R to reload, 1-2-3 or wheel to swap guns, Esc to pause. Settings cover volume, mouse sensitivity, screen shake, flashes and blood.

## Approaches considered

- **Browser, Three.js (chosen):** opens from a link, runs well on a normal laptop, and it can be built and tested directly. The look is stylised.
- **Godot:** stronger for a very large game, but needs an install and more editor work.
- **Unreal:** most realistic, but the current laptop has 4 GB of graphics memory against Epic's recommended 8 GB.

## How it is made

Design choices.

- TypeScript, Three.js and Vite. All free.
- Sounds generated in code, with CC0 recordings added where generated ones sound weak.
- Creatures and guns built in code first. CC0 models may replace them; every outside asset is listed with its source and licence.
- Gun, creature and wave numbers live in plain data files, so tuning is quick.
- Runs from any free web host, and from the player's own device after the first visit.

## Done means

- All five waves can be played from start to finish without errors.
- 60 frames per second at 1920x1080 on the current laptop's NVIDIA T600, in the busiest part of wave 5.
- Rules such as damage, reloads, wave progress and slow-motion triggers have automated tests.
- Screenshots checked for every gun, creature and the slow-motion kill.
- The owner has played it and says the shooting feels good.

## Not in this version

Boss, rage meter, naming your frustration, smash room, ammo mixing, more guns, more maps, multiplayer, phones and controllers. The first four are the likely next steps.
