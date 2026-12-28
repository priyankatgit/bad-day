<p align="center"><img src="docs/media/trailer.webp" width="100%" alt="Bad Day trailer: Saturn, a black hole, a neon rooftop fight, a giant with burning eyes, a helicopter chase and a battle in orbit"></p>

<h1 align="center">BAD DAY</h1>

<p align="center"><b>A film you can play, in your browser.</b><br>
Fly past Saturn and a black hole. Land on a neon rooftop. Take your bad day out on what followed you home.</p>

<p align="center"><b>Free. Every gun, unlimited ammo, endless life, from the first second.</b><br>
No shop, no adverts, no sign-up, nothing locked.</p>

<h2 align="center"><a href="https://bad-day-game.pages.dev">▶ Play now</a></h2>

<p align="center">On a computer or a phone. About 3 MB, once. After that it plays without internet.<br>
Does the link not open? Some networks block it. <a href="https://priyankatgit.github.io/bad-day/">Play it here instead</a>.</p>

---

Type what ruined your day. The city's neon signs will announce it, and then it will come over the bridge: taller than the towers, six burning eyes, and carrying the name you gave it.

| | |
|---|---|
| ![Saturn and its rings](docs/media/saturn.webp) | ![A black hole bending the light of its own disc](docs/media/black-hole.webp) |
| **The journey out.** Every planet, with real facts checked against NASA and ESA | **The black hole.** The arch above it is the back of its own disc, bent over by gravity |
| ![Firing into a crowd of creatures on a neon rooftop](docs/media/roof.webp) | ![A giant with burning eyes behind the skyline](docs/media/giant.webp) |
| **The roof.** Waves of creatures, slow-motion long shots, and no counting bullets | **The giant.** Shoot the eyes that are open |
| ![A helicopter cockpit over the burning city](docs/media/helicopter.webp) | ![A stolen alien ship over the Earth](docs/media/space.webp) |
| **The helicopter.** The same fight, higher up | **The stolen ship.** Out of the air, and to the door they came through |

One story, from the first shot to the last, with no loading screens between the chapters.

## Eight guns for eight kinds of bad day

| | | |
|---|---|---|
| 1 | **The Reply All** | A shotgun. Everybody gets some |
| 2 | **Anger Management** | A minigun |
| 3 | **Final Notice** | A sniper rifle. Long kills go to slow motion |
| 4 | **You're Fired** | A rocket launcher |
| 5 | **Chain Email** | Lightning that jumps from one to the next |
| 6 | **Burnout** | Plasma |
| 7 | **Fast Track** | A railgun. Straight through the whole queue |
| 8 | **Team Building** | A black hole. It brings everyone together |

## What makes it unusual

- **Almost nothing in it is a file.** The planets, the city, the creatures, the ships, the explosions and the whole orchestra are made by code while the game starts. The only recordings are twelve gunshots.
- **About 3 MB in all.** Smaller than one photo from a phone.
- **It plays offline.** The first visit downloads it. After that it opens without internet, and it only asks the server one small question: is there a newer version?
- **It can be installed** like an app, on a computer or a phone, with thumb controls for touch screens.
- **It plays itself in the tests.** Test pilots play every chapter from start to end to prove that it can be won.

## Keep it on your phone

Open [bad-day-game.pages.dev](https://bad-day-game.pages.dev), or [priyankatgit.github.io/bad-day](https://priyankatgit.github.io/bad-day/) if that one does not open, and let the eye open to 100%.

- **iPhone:** in Safari, tap Share, then Add to Home Screen.
- **Android:** tap "Install the game" in the menu.

Then open it once from its new icon while you still have internet. From there on it needs none.

Hold the phone sideways. New versions arrive by themselves while you play.

## Run the code yourself

You need [Node.js](https://nodejs.org) 24.15 or newer, and Chrome or Edge.

```
git clone https://github.com/priyankatgit/bad-day.git
cd bad-day
npm install
npm run dev
```

Then open http://localhost:5173

Slow on a laptop with two graphics cards? Windows Settings, System, Display, Graphics, pick the browser, Options, High performance.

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

On a touch screen: the left thumb moves, the right thumb looks, and the buttons do the rest. The bent arrow turns you right round.

You cannot die: god mode is on, so everyone can see the whole game. Want a fight you can lose? Turn it off on the pause screen.

You can start any chapter from the first menu. **Overtime** is the roof without a last wave: it only gets bigger, and it remembers how far you came.

> [!WARNING]
> The film and the guns have bright flashes. The pause menu can turn down the flashes, the shaking and the blood.

## For builders

TypeScript, [three.js](https://threejs.org) and Vite. No game engine.

```
npm test         # the rules, and the test pilots that play every chapter
npm run build    # the finished files, in dist
```

| Folder | What is in it |
|---|---|
| `src/sim` | The rules. No drawing |
| `src/render`, `src/cinema` | The pictures |
| `src/audio` | Sounds and music, built note by note |
| `src/ui` | Menus, thumb controls and what you see on the glass |
| `src/pwa` | The first download, offline play and updates |
| `docs/design` | The designs, and the crew book every scene is checked against |

The finished game is plain files, so any free static host can serve it.

What it is made of, and who to thank: [ASSETS.md](ASSETS.md).

If it made your day a little less bad, leave a star.
