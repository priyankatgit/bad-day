type GL = Pick<WebGL2RenderingContext, 'fenceSync' | 'flush' | 'clientWaitSync' | 'deleteSync' | 'isContextLost' | 'SYNC_GPU_COMMANDS_COMPLETE' | 'TIMEOUT_EXPIRED'>;
/**
 * Gives the graphics chip one heavy thing at a time.
 * While the page is shown, showing it slows everything down to what the chip can do. While something covers it, nothing does: heavy pictures would pile up into one lump of many seconds, and then the system takes the chip for dead and starts it anew.
 */
export function createTurn(gl: GL) {
  let sync: WebGLSync | null = null; const drop = () => { if (sync) gl.deleteSync(sync); sync = null; };
  return {
    /** Has it finished what it was given? */
    get free(): boolean { if (!sync) return true; if (!gl.isContextLost() && gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) return false; drop(); return true; },
    /** Say this right after giving it something heavy. */
    given(): void { drop(); sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); },
  };
}
export type Turn = ReturnType<typeof createTurn>;
