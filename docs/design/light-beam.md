# Race a beam of light

From the menu, from anywhere. A flash leaves the Earth, and you fly beside it: first in real time, then faster and faster, until our whole galaxy lies behind you. It is one flight without a cut. At the end stands something that belongs to you alone.

## The way

| Stop | How long the light needs | What you see |
|---|---|---|
| The Moon | 1.3 seconds there, 1.3 back | The Earth and the Moon as far apart as they really are, with the flash in real time |
| Beside the light | the first 20 seconds, in real time | Nothing is faster, and yet nothing seems to move |
| The Sun | 8 minutes and 19 seconds | It grows from a point until it fills half the picture |
| Neptune | 4 hours | The ways of the worlds from above, the light crossing one after the other |
| Voyager 1 | one day | The farthest thing people have ever sent |
| Proxima Centauri | 4 years and 3 months | Dark for a long time, and then a small red star |
| The Milky Way | 100,000 years from edge to edge | The way comes into sight only when you are far outside |
| Andromeda | 2.5 million years | The next large galaxy |
| Home again | no clock | Both galaxies in one picture, then the fall into ours, between its stars. The space between them is empty, so the lens never flies straight through it |
| Yours | your age | See below |

"Farther" goes on at once, one picture melting into the other. Leaning back it runs by itself.

## Yours

Pull left or right until your age stands there. Round our home lies a bubble: the light from the day you were born, which has been travelling ever since. The stars in it stand where they really are. If a star lies just as many years away as you are old, it lights up, and rings run over the bubble. The light you see from that star tonight set out about when you were born.

The age stays in the picture. It is not saved and not sent anywhere.

## What is true

- Every distance is counted in kilometres in `src/tour/light.ts`, and the clock is that distance divided by the speed of light. The tests hold both against known figures.
- The light goes to the Moon and back in about 2.5 seconds. Mirrors left there by Apollo 11, 14 and 15 are still used to measure it.
- Voyager 1 reached a distance of one light day on 18 November 2026. The sentence about its years of travel counts from its launch on 5 September 1977 to today.
- The 27 stars of the last picture have their true direction and distance, and their colour comes from how hot they are.
- Sizes of the Sun, Proxima, the Earth and the Moon are true against each other and against the distance of the lens.

## What is ours

- Nobody can fly beside light, and light in empty space cannot be seen from the side. The bright line is there so that you can follow it. The scene says the first of these itself.
- The Moon, the Sun, Voyager, Proxima and Andromeda lie in different directions. Here they stand along one way.
- The clock shows how long the light has been under way for those who wait at home. How much faster than real time it runs stands below it.
- The planets are points that can be seen, drawn larger than they would look. Their ways are true in size.

## Music

Our own theme for organ, strings and choir, written to the bars of the flight (`flash()` in `src/tour/hymn.ts`). Beside the light there is almost nothing. It opens at the Sun, thins out behind Voyager, opens again over the galaxy, is greatest at Andromeda, falls silent on the way home, and comes back softly for the last picture.

## Where it lives

`src/tour/light.ts` numbers, path and words · `src/tour/beam.ts` the picture · `tests/tourlight.test.ts`
