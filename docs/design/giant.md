# Bad Day: the giant

Status: built and joined to the roof (26 December 2026). No narrator for now.

**One feeling:** being looked at. All evening something stood on the horizon and did not care. Now it cares.

**One story change:** what ruined your day gets a face and a name, and then it falls.

## How it joins the roof (no cut, no blank)

The last creature of wave five falls. Quiet. The far giant that has stood behind the city since the first shot turns its head. It walks: every step shakes the roof, closer, until its legs are the towers. Then it bends down out of the rain until its face hangs over the north edge, wider than the street, and opens two of its six eyes. Its name stands on the screen. The player types that name in the menu ("What ruined your day?"); nobody typed anything, it is MONDAY. The neon sign behind the player says the same: "MONDAY IS COMING". If the player looks away, an amber arrow shows where the steps come from.

The last bullet is followed all the way to the last eye. Then it stands burning, topples backwards round its own feet, and lands beyond the skyline (9.6 seconds, in `BOSS`). Fire climbs over the towers, the dust rolls over the roof, and in that quiet the helicopter comes. The towers stay standing, because the next chapter flies between them.

## The fight: three pairs of eyes, three acts

| Act | Open eyes | What it does |
|---|---|---|
| 1 | the outer pair | A burning beam sweeps along a marked line. A claw comes down on a marked circle. One at a time |
| 2 | the upper pair | Faster. Two claws, one after the other |
| 3 | the great middle pair | Two crossed beams. Three claws in a row |

- Everything it does is marked first, always aimed at where you stand. Standing still hurts, moving is safe. The beam can be jumped.
- It spits small creatures from its mouth onto the roof. They can be shot out of the air. Its own claw squashes them too.
- Only open eyes bleed. Every one of the eight guns can hurt them.
- When a pair is gone it rears up and screams, sends a swarm, and comes back with the next pair. So the fight has the same shape whatever gun is used: two to four minutes.
- The last eye: time slows, everything it brought drops dead with it.
- Dying starts the fight again, with a short entrance.

## Fear, never funny

It is too big to see whole. It moves slowly and lands hard. The eyes follow you. No jokes in its body, only in its name.

## Files

Rules in `src/sim/boss.ts` (no drawing, tested first), pictures in `src/render/giantView.ts`, sounds in `src/audio/foundry.ts` and `sounds.ts`, music in `src/audio/hunt.ts`.

## The music

Three cues, all from the hero's own theme and the invaders' wrong version of it: `looming` while it walks in, `hunted` one bar at a time and heavier with each act, `timber` as it topples and `fallen` when it lands. No constant pulse: the owner dislikes sounds that repeat without end.

## Screening, 26 December 2026

Played in Chrome from wave five through the helicopter's arrival, plus one death, "Try again", and the ending.

| Crew member | Answer |
|---|---|
| Director, actor | Yes. The player walks and shoots from the first step to the last eye |
| Editor | Yes. No cut and no blank from wave five to the helicopter |
| Cinematographer | Yes, after a fix: the last-shot camera was too close, now the whole face fits |
| Creature designer | Yes. Too big to see whole, eyes that follow, ragged teeth, hooks round the mouth |
| Effects lead | Yes. It bursts, burns and falls with weight, then dust |
| Continuity | Yes. It is the same giant that stood on the horizon all evening |
| Producer | Yes. Every gun can finish it. About 5 ms a frame on a small Intel chip. The minigun alone, played badly, takes more than seven minutes |
| Composer, music director, sound designer | Open. Levels are measured, but ears decide |
| Storyteller | Empty chair, as the owner asked |
