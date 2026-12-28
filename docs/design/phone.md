# The Whole Universe: on the phone

Status: built (26 December 2026). Not yet measured on a real phone.

**One feeling:** the game is yours now. It lives on your phone, and it opens its eye while it arrives.

## What the player meets

1. **First visit.** A dark screen at once. A giant eye opens as the files arrive, a magazine of 40 rounds fills, a big number counts the real percentage. "Only this once. After this it plays without internet."
2. **The connection drops.** What arrived is kept. "The signal dropped" and a button that carries on from there. It also carries on by itself when the internet is back.
3. **Every visit after.** Starts from the phone, with or without internet. Nothing is fetched except one small list (about 2 KB) that names the newest version.
4. **A new version.** The game starts with the version it has. The new one comes in quietly while you play, only the files that changed. The menu says it is ready, with a button. Otherwise it is simply there next time.
5. **On the home screen.** Android offers a button in the menu. iPhones have no such button, so the menu says how: Share, then Add to Home Screen.

## Playing with thumbs

- Left thumb anywhere on the left: move. Push it to the rim: run. The stick comes along behind the thumb, so walking back is always one short move (about 55 points; it was up to 209 when the thumb had slid far).
- Right thumb anywhere on the right: look. A quick swipe turns up to 2.6 times as far as a slow one.
- The bent arrow turns you right round in a third of a second.
- The roof's corners are round and walls let you glide, so no corner holds you. Measured over 43,680 walks from everywhere in every direction: 68 got stuck in a corner before, 4 now, and those push straight into it.
- The fire button also steers while it is held, so one thumb shoots and looks.
- Buttons: fire, jump, scope (only with the sniper), rockets and up/down when flying, pause. Tap a gun to take it.
- A small helping hand: the view slows down over a target and leans toward it while you shoot. Touch only. Nothing shoots by itself.
- Sideways is best. Held upright, a line says so, but nothing is blocked: some phones are locked upright.

## Approaches

| Way | For | Against |
|---|---|---|
| **Our own small loader and service worker (chosen)** | Real progress in bytes, resumes, only changed files, no new dependency | About 200 lines to look after |
| Workbox / vite-plugin-pwa | Well known | Downloads out of sight, so no honest progress bar; another dependency |
| A real app in the stores | Findable in a store | Costs money, reviews, two builds. Not free |

## How it works

- `vite.config.ts` writes `version.json` after every build: the version, and every file with its size and fingerprint. The version is the number in `package.json` plus a fingerprint of all files, so it changes exactly when something changed.
- `src/pwa/store.ts` (rules, tested first): which files are missing, downloading them with progress, checking each fingerprint, switching to the new version in one step. A version is used only when every file of it is there.
- `src/pwa/boot.ts` runs before the game: shows the loading screen, then starts the game. It looks for a new version even if the game itself fails to start, so a broken version can always be replaced.
- `src/pwa/sw.ts` answers every request from the stored version, and falls back to the internet.
- `src/ui/touch.ts` and `src/sim/assist.ts`: thumbs and the helping hand.
- The live game is https://the-whole-universe.pages.dev. The address before that, bad-day-game.pages.dev, still gets every version, and sends its visitors here (`movedTo` in `src/brand.ts`). Cloudflare Pages builds every push to `main` (`npm run build`, folder `dist`, Node from `.node-version`) and puts it live, so tests have to pass before a push.
- The same push also goes to https://priyankatgit.github.io/the-whole-universe/ through `.github/workflows/pages.yml`, because some networks cut off every `pages.dev` address. A phone keeps the copy, and gets its updates, from the address it was installed from.
- Nothing depends on the host. Cloudflare Pages, Vercel or any place that serves plain files with https.

## Light enough for a phone

- The film's pictures are painted one at a time while the menu is open. The longest pause at the start went from 7 seconds to under 1 on the computer that measured it.
- Phones get smaller pictures (at most 2.1 million points each): 373 MB of graphics memory at the start instead of about 1,000, and 108 MB once the film is over. The computer keeps the large ones.
- The picture starts at 1.5 points per screen point and gives way in steps while the game is too slow. If giving way does not help, as on a phone that saves its battery, the sharp picture comes back.
- After a phone call the sound returns with the next touch.

## Limits

- Screens, thumbs, download, offline play and updates are tested in a desktop browser that acts as a phone. Only a real phone shows real speed and heat.
- An iPhone may keep a separate copy for the icon on the home screen, so the bar can run a second time when it is first opened from there.
- iPhones clear sites that are not on the home screen after about a week without a visit. The bar then runs once more.
