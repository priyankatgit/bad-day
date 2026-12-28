/** What the whole thing is called. The page, the app and the README say the same: tests/brand.test.ts checks it. */
export const NAME = 'The Whole Universe', SHORT = 'Universe';
/** The monster game lives on in a corner of it, under an address of its own. */
export const BAD_DAY = '#bad-day';
/** Where it lived before it got its new name, and where it lives now. */
const OLD = 'bad-day-game.pages.dev', NEW = 'https://the-whole-universe.pages.dev/';
/** The new address of the old one, or null. The monster game keeps its corner. */
export const movedTo = (at: { hostname: string; hash: string }): string | null => at.hostname === OLD ? NEW + (at.hash === BAD_DAY ? BAD_DAY : '') : null;
