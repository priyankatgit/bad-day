# BAD DAY

A film you can play, in the browser. Something ugly is coming over the bridge. Take it out on them.

Free. Nothing to buy, nothing locked, no adverts. Every gun and unlimited ammo from the first second.

## The story

1. **The film.** From Earth past every planet, out to a black hole and other galaxies, and back with something behind us. Three minutes. Space skips it.
2. **The roof.** Five waves, eight guns, one very bad day. Then the thing that stood on the horizon comes over. It answers to whatever you type under "What ruined your day?"
3. **The helicopter.** The same fight, higher up.
4. **The stolen ship.** Out of the air, and to the door they came through.

You can start any chapter from the first menu. **Overtime** is the roof without a last wave: it only gets bigger, and it remembers how far you came.

## Play it on this computer

Needs [Node.js](https://nodejs.org), version 24.15 or newer, and Chrome or Edge.

```
npm install
npm run dev
```

Then open http://localhost:5173

If it is slow on a laptop with two graphics cards: Windows Settings, System, Display, Graphics, pick the browser, Options, High performance.

## Controls

| | On the roof | Flying |
|---|---|---|
| Mouse | Aim and shoot | Steer |
| Left button | Fire | Guns |
| Right button | Scope (sniper) | Rockets |
| W A S D | Move | Fly |
| Space / Shift | Jump / sprint | Up / down |
| 1 to 8, or the wheel | Change gun | |
| Esc | Pause and settings | Pause and settings |

The pause menu can turn down the blood, the shaking and the bright flashes. The film and the guns have bright flashes: turn them off if they bother you.

## For builders

`npm test` runs the rules without a screen, including test pilots that play every chapter to the end. `npm run build` makes the finished files in `dist`.

- `src/sim`: the rules. No drawing.
- `src/render`, `src/cinema`: the pictures.
- `src/audio`: sounds and music, built note by note.
- `src/ui`: menus and what you see on the glass.
- `docs/design`: the designs, and the crew book every scene is checked against.

What it is made of, and who to thank: [ASSETS.md](ASSETS.md).
