# Bad Day: the helicopter

Status: built (26 December 2026). No narrator for now.

**One feeling:** being picked up. All day nobody came. Somebody comes.

**One story change:** the hero stops defending a roof and starts taking the city back.

## How it joins the roof (no cut, no blank)

The last creature of wave five falls. Wind. Rain blows sideways. A searchlight climbs over the edge of the roof, then the helicopter behind it, nobody at the controls: the seat is empty and the door is open. It rises in front of the Moon, comes down to the edge, and you run across the roof with the gun still in hand and leap into the open door. You never leave the hero's eyes. The nose dips over the edge and the street opens up below. The player has the stick before the fall ends.

The start menu also offers "The roof" and "The helicopter" from the beginning, because nothing is locked.

## Flying

- Mouse: where to look and fly. W / S: faster, slower and back. A / D: slide. Space: climb. Shift: sink.
- The machine leans into every move. Easy to fly, impossible to stall. Brushing a building scrapes and bounces, it never kills at once.
- Left button: twin miniguns, never overheat. Right button: a salvo of six rockets that find their own targets. Ammo is full, as everywhere.
- Health returns after a few quiet seconds, as on the roof.

## Against us

| | Life | What it does |
|---|---|---|
| Darter | 60 | Small and quick, in flocks. Swings in, fires slow glowing bolts that can be dodged, breaks away |
| Carrier | 1900 | Slow and huge, hangs between the towers, fires volleys of five and lets out darters until it is brought down. Falls burning into the streets |

Three waves: a flock; two carriers; three carriers and everything they have. Then the way up to the great ship is open, which is where the spacecraft chapter starts.

## Camera moments

- Every carrier that dies slows the world while it breaks in two.
- A darter shot down close by passes the window, spinning and on fire.
- The view shakes with the guns, tilts with the turn, and widens with speed.

## Files

Rules in `src/sim/flight.ts` (no drawing, tested first), pictures in `src/render/flightView.ts`, sounds in `src/audio/foundry.ts` and `sounds.ts`, joining shot in `src/cinema/pickup.ts`.
