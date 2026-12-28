import { makeMap, type GroundMap, type MapAsk } from './maps';

/** Maps are made here, out of the way of the picture. Wide ones first: the finer ones need their shadows. */
const last = new Map<string, GroundMap>();
self.onmessage = (e: MessageEvent<{ key: number; ask: MapAsk }>) => {
  const { key, ask } = e.data; const over = key > 0 ? last.get(`${ask.id}${key - 1}`) : undefined, m = makeMap(ask, over); for (const k of [...last.keys()]) if (!k.startsWith(ask.id)) last.delete(k);
  last.set(`${ask.id}${key}`, { ...m, shape: new Uint16Array(0), light: new Uint8Array(0) }); const h = m.h.slice();
  (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage({ key, map: { ...m, h, dark: new Float32Array(0) } }, [h.buffer, m.shape.buffer, m.light.buffer]);
};
