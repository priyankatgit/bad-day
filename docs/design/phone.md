# Bad Day: on the phone

Status: in progress (26 December 2026).

**One feeling:** the game is yours now. It lives on your phone, and it opens its eye while it arrives.

## What the player meets

1. **First visit.** A dark screen at once. A giant eye opens as the files arrive, a magazine of 40 rounds fills, a big number counts the real percentage. "Only this once. After this it plays without internet."
2. **The connection drops.** What arrived is kept. "The signal dropped" and a button that carries on from there. It also carries on by itself when the internet is back.
3. **Every visit after.** Starts from the phone, with or without internet. Nothing is fetched except one small list (about 2 KB) that names the newest version.
4. **A new version.** The game starts with the version it has. The new one comes in quietly while you play, only the files that changed. The menu says it is ready, with a button. Otherwise it is simply there next time.
5. **On the home screen.** Android offers a button in the menu. iPhones have no such button, so the menu says how: Share, then Add to Home Screen.

## Playing with thumbs

- Left thumb anywhere on the left: move. Push it far: sprint.
- Right thumb anywhere on the right: look. The fire button also steers while it is held, so one thumb does both.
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
- Nothing depends on the host. Cloudflare Pages, Vercel or any place that serves plain files with https.

## Limits

- Screens, thumbs, download, offline play and updates are tested in a desktop browser that acts as a phone. Only a real phone shows real speed and heat.
- iPhones clear sites that are not on the home screen after about a week without a visit. The bar then runs once more.
