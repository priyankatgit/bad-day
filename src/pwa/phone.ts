/** What the menu needs to know about the copy of the game on this device. */
interface State { version: string; /** Every file is here: it plays without internet. */ offline: boolean; /** A newer version is here and waits for a restart. */ update: boolean; /** The browser will offer to install it. */ canInstall: boolean; /** Opened from the home screen. */ installed: boolean; /** Has to be put on the home screen by hand. */ apple: boolean }
let state: State = { version: '', offline: false, update: false, canInstall: false, installed: false, apple: false }, ask: (() => void) | null = null; const told = new Set<() => void>();

export const phone = {
  get state(): Readonly<State> { return state; },
  set(s: Partial<State>) { state = { ...state, ...s }; for (const f of told) f(); },
  on(f: () => void) { told.add(f); },
  /** How to open the browser's own question. */
  offer(f: (() => void) | null) { ask = f; phone.set({ canInstall: !!f }); },
  install() { ask?.(); }, restart() { location.reload(); },
};
