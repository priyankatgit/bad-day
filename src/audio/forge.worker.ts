import { BANK, render, type SoundId } from './foundry';
/** Builds the sounds off the main thread, most needed first, so the menu never stutters. */
const post = self.postMessage.bind(self) as (m: unknown, t?: Transferable[]) => void;
for (const id of Object.keys(BANK) as SoundId[]) for (let i = 0; i < BANK[id].takes; i++) { const data = render(id, i); post({ id, data }, [data.buffer as ArrayBuffer]); }
