import type { Take, Voice } from './orchestra';

/** One note of one instrument, ready to be played. */
export type Note = Take & { voice: Voice; pitch: number };
/** The orchestra of the space tour, made by a thread of its own. It is called in while the page is still loading, so that the film has its music from the start. Whoever plays it later gets at once all that is ready. */
export function createBand(hire: () => { onmessage: ((e: MessageEvent<Note>) => void) | null } | null) {
  let called = false, play: ((n: Note) => void) | null = null; const ready: Note[] = [];
  const call = () => { if (called) return; called = true; const w = hire(); if (w) w.onmessage = e => { if (play) play(e.data); else ready.push(e.data); }; };
  return { call, play(f: (n: Note) => void) { play = f; call(); for (const n of ready.splice(0)) f(n); } };
}
export const band = createBand(() => typeof Worker === 'undefined' ? null : new Worker(new URL('./orchestra.worker.ts', import.meta.url), { type: 'module', name: 'space' }));
