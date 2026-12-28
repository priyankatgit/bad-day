import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { forget, later, left, paintNext, paintReady, waiting } from '../src/cinema/bake';
import { createTurn } from '../src/render/turn';

const tick = () => new Promise<void>(r => setTimeout(r, 0));
/** A graphics chip that finishes when it is told to. */
function chip() {
  const s = { done: false, lost: false, fences: 0, flushed: 0, open: 0 };
  const gl = { SYNC_GPU_COMMANDS_COMPLETE: 1, TIMEOUT_EXPIRED: 2, ALREADY_SIGNALED: 3, WAIT_FAILED: 4, fenceSync: () => { s.fences++; s.open++; s.done = false; return {}; }, flush: () => { s.flushed++; }, clientWaitSync: () => (s.done ? 3 : 2), deleteSync: () => { s.open--; }, isContextLost: () => s.lost };
  return { s, gl: gl as unknown as WebGL2RenderingContext };
}

describe('one heavy picture at a time', () => {
  it('waits until the chip has finished what it was given', () => {
    const { s, gl } = chip(), t = createTurn(gl); expect(t.free).toBe(true); t.given(); expect(t.free).toBe(false); expect(t.free).toBe(false); s.done = true; expect(t.free).toBe(true); expect(s.open).toBe(0);
  });
  it('sends the work off at once, so it never becomes one long lump', () => { const { s, gl } = chip(), t = createTurn(gl); t.given(); expect(s.flushed).toBe(1); });
  it('keeps only one question open', () => { const { s, gl } = chip(), t = createTurn(gl); t.given(); t.given(); expect(s.open).toBe(1); });
  it('does not wait for ever when the chip was taken away', () => { const { s, gl } = chip(), t = createTurn(gl); t.given(); s.lost = true; expect(t.free).toBe(true); });
});

describe('learning ahead', () => {
  afterEach(() => forget(() => true));
  /** Pictures whose shaders are ready when we say so. */
  function queue(n: number) {
    const did: string[] = [], ok: (() => void)[] = [], over: number[] = [];
    for (let i = 0; i < n; i++) later(new THREE.Texture(), () => { did.push(`paint ${i}`); }, () => { did.push(`learn ${i}`); return new Promise(r => { ok[i] = () => r(() => { over.push(i); }); }); });
    return { did, ok, over };
  }
  it('never paints before the shaders are ready, and never out of order', async () => {
    const { did, ok } = queue(3); expect(paintReady()).toBe(false); ok[1](); await tick(); expect(paintReady()).toBe(false); expect(did.filter(x => x.startsWith('paint'))).toEqual([]);
    ok[0](); await tick(); expect(paintReady()).toBe(true); expect(paintReady()).toBe(true); expect(paintReady()).toBe(false); ok[2](); await tick(); expect(paintReady()).toBe(true); expect(did.filter(x => x.startsWith('paint'))).toEqual(['paint 0', 'paint 1', 'paint 2']); expect(waiting()).toBe(false);
  });
  it('learns a few at the same time, not all of them, and each only once', () => {
    const { did } = queue(9); for (let i = 0; i < 5; i++) paintReady(4); expect(did).toEqual(['learn 0', 'learn 1', 'learn 2', 'learn 3']);
  });
  it('paints at once what has nothing to learn', () => { let n = 0; later(new THREE.Texture(), () => { n++; }); expect(paintReady()).toBe(true); expect(n).toBe(1); });
  it('tidies up after painting, and when nobody wants the picture any more', async () => {
    const { ok, over } = queue(2); paintReady(); ok[0](); ok[1](); await tick(); paintReady(); expect(over).toEqual([0]); forget(() => true); expect(over).toEqual([0, 1]); expect(left()).toBe(0);
  });
  it('tidies up what was still being learned when it was thrown away', async () => { const { ok, over } = queue(1); paintReady(); forget(() => true); ok[0](); await tick(); expect(over).toEqual([0]); });
  it('goes on when learning fails', async () => { let n = 0; later(new THREE.Texture(), () => { n++; }, () => Promise.reject(new Error('no'))); expect(paintReady()).toBe(false); await tick(); expect(paintReady()).toBe(true); expect(n).toBe(1); });
  it('can still be painted straight away, whatever was learned', () => { const { did } = queue(2); paintReady(); paintNext(); expect(did.at(-1)).toBe('paint 0'); });
});
