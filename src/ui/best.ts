const KEY = 'bad-day-best';
/** The highest overtime wave this browser has seen. 0: none yet. */
export function loadBest(): number { try { const n = Number(localStorage.getItem(KEY)); return Number.isInteger(n) && n > 0 ? n : 0; } catch { return 0; } }
/** Keeps the higher one and gives it back. */
export function keepBest(wave: number): number { const best = Math.max(loadBest(), wave); try { localStorage.setItem(KEY, String(best)); } catch { /* private mode: play on without saving */ } return best; }
