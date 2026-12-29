# How big is it?

One row, twelve of them, from the Moon to one of the largest stars we know. All in true size, all in one line. The lens never turns and never cuts. It only moves back.

## What it should feel like

Everybody knows that the Sun is large. Nobody feels it. So each of them first fills the picture, long enough to believe in it, and then becomes small beside the next. After the fourth time you stop trusting your own eyes, and that is the moment it is made for. At the end stands only the Earth, in silence.

## The row

| | Half its width | Where the number comes from |
|---|---|---|
| The Moon, the Earth, Neptune, Saturn, Jupiter | 1,737, 6,371, 24,622, 58,232, 69,911 km | NASA planetary fact sheets, mean radius |
| TRAPPIST-1 | 0.119 Suns | Agol and others, 2021 |
| The Sun | 695,700 km | International Astronomical Union, 2015 |
| Sirius | 1.71 Suns | measured with interferometers |
| Arcturus | 25.4 Suns | the same |
| Rigel | about 79 Suns | the same, the distance is the weak point |
| Betelgeuse | about 760 Suns | Joyce and others, 2020: 764 |
| WOH G64 | 1,500 to 2,000 Suns | European Southern Observatory, November 2024, and earlier models. Drawn with 1,500 |

How large the largest stars are is not well known. They have no hard edge, they swell and shrink, and their distance is uncertain. So the screen says "about" and "1,500 to 2,000", and never "the largest".

## What is ours

- They stand in one line and are lit from one side. The space between them is chosen for the eye.
- Every star is shown as bright as the eye likes it. In truth Rigel would outshine the Sun a hundred thousand times.
- Betelgeuse and WOH G64 are drawn a little redder than their heat alone would make them. Dust round them does that to the real ones too. Their uneven shape and their few huge bubbles follow what telescopes and models show, not one real picture.
- Betelgeuse is wide enough for the way of Mars too. Only the way of the Earth is drawn, because one circle says it better than two.

## How it is made

- `src/tour/sizes.ts`: the row, the words, and where the lens stands at any moment. Counted in bars of music, tested in `tests/toursizes.test.ts`.
- `src/tour/scale.ts`: the picture. Everything is drawn in the size it has in the picture at that moment, not in kilometres. So the smallest and the largest, more than half a million times apart, are both exact for the graphics chip.
- `src/tour/hymn.ts`, `row()`: our own theme, one voice more with each of them. On the way back there is no note at all.
- "Bigger" goes on at once, from wherever the lens is.
