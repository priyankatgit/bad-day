# The Whole Universe: the spacecraft

Status: built (26 December 2026). No narrator for now.

**One feeling:** silence, then everything.

**One story change:** the film opened a door and called it "An ordinary Monday." The hero closes the door. The last words of the game are "Tuesday."

## How it joins the helicopter (no cut, no blank)

The last carrier falls. One ship is still up there, and it is too high for a helicopter. The machine climbs anyway, coughing smoke. A fighter with a cracked canopy and nobody left inside drifts alongside. The hero leaps again, the same leap as from the roof, but this time there are clouds below. The strange cockpit wakes up around them. The helicopter falls away. The nose goes up: rain, cloud, the thin blue edge, black. Every sound fades with the air until only breathing is left. Then the Earth turns under the canopy, and the whole fleet hangs in front of the door. The player has the stick.

## Flying

- Same hands as the helicopter, so nothing new to learn. Mouse: look and fly. W: full thrust. S: brake. A / D: slide. Space / Shift: up and down.
- The craft always drifts forward. There is no ground, no walls and no falling. Far outside the battle it turns back by itself.
- Left button: twin plasma lances. Right button: twelve seekers that choose their own targets. No heat, no ammo limit.
- Health returns after a few quiet seconds.

## Against us

| Part | Name on screen | What to do |
|---|---|---|
| 1 | THE COMMUTE | A swarm of fighters between Earth and the door |
| 2 | THE DOOR | Three anchors hold the wormhole open. Break them. Fighters keep coming until the last one breaks |
| 3 | THE EXIT INTERVIEW | The great ship turns to guard its way home. Four burning hearts along its hull. Fly close, put them out |

Then the door falls in on itself and takes the great ship with it. No sound at all. Earth, small and blue. A sunrise along its edge. The words answer the first ones of the film: "EARTH. Tuesday. That thin blue line is still there." The piano, cut off in the film, finishes the theme.

After dying, the player starts again at the same part, and what was already broken stays broken.

## Camera moments

- An anchor breaks: the world slows, and a wave runs through the rim of the wormhole.
- The great ship is dragged into the door, stretching, always in line with the player's eye.
- The last sunrise belongs to the player: nothing to shoot, the stick still works.

## Truth in it

- Space is silent, so all battle sounds are muffled, as if felt through the hull (the film does the same). Only our own guns and breath are close.
- From low orbit the air is a thin blue line. The Sun rises over that line in seconds.

## Files

Rules in `src/sim/space.ts` (no drawing, tested first). Pictures in `src/render/spaceView.ts` and `src/render/craft.ts`. Joining shot in `src/cinema/ascent.ts`. One mode in `src/spaceMode.ts`, like `src/flightMode.ts`.
