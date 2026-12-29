import type { Release } from './store';
import './fresh.css';

/** What has to be loaded for a newer version: only the files that changed. */
export const toFetch = (r: Release, before: Release | null): number => r.files.reduce((n, f) => n + (before?.files.some(o => o.url === f.url && o.hash === f.hash) ? 0 : f.size), 0);
export const isNewer = (r: Release | null, using: Release | null): r is Release => !!r && !!using && r.version !== using.version;

export type Answer = 'update' | 'close';
/** A press in the first moment was meant for what lay here before. */
export const GUARD = 350;
let asking: Promise<Answer> | null = null;

/** A small window: something newer is here. Take it now, or carry on. Until it is answered, nothing under it can be pressed. */
export function askFresh(root: HTMLElement, what: { version: string; news?: string; bytes?: number }): Promise<Answer> {
  if (asking && document.getElementById('fresh')) return asking;
  const add = <K extends keyof HTMLElementTagNameMap>(tag: K, to: HTMLElement, text = '') => { const e = document.createElement(tag); e.textContent = text; to.append(e); return e; };
  const all = document.createElement('div'), before = document.activeElement as HTMLElement | null, since = performance.now(); all.id = 'fresh'; all.setAttribute('role', 'dialog'); all.setAttribute('aria-modal', 'true'); all.setAttribute('aria-labelledby', 'fresh-name');
  const card = add('div', all); add('h2', card, 'A new version is here').id = 'fresh-name'; if (what.news) add('p', card, what.news); const row = add('nav', card), yes = add('button', row, 'Update app'), no = add('button', row, 'Close'); yes.className = 'yes'; no.className = 'no';
  add('small', card, `Version ${what.version.split('-')[0]}${what.bytes ? `, ${Math.max(0.1, what.bytes / 1e6).toFixed(1)} MB` : ''}`); root.append(all); yes.focus({ preventScroll: true });
  return asking = new Promise<Answer>(ok => {
    const end = (a: Answer) => { if (performance.now() - since < GUARD) return; removeEventListener('keydown', keys, true); all.classList.add('gone'); all.inert = true; setTimeout(() => all.remove(), 450); all.id = ''; asking = null; if (before && before !== document.body && before.isConnected) before.focus({ preventScroll: true }); ok(a); };
    const keys = (e: KeyboardEvent) => { if (!all.isConnected) { removeEventListener('keydown', keys, true); return; } if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key)) return; e.stopImmediatePropagation(); if (/^(Enter| )$/.test(e.key)) { if (e.repeat) e.preventDefault(); return; } e.preventDefault(); if (e.key === 'Escape') end('close'); else if (/^(Tab|Arrow)/.test(e.key)) (document.activeElement === yes ? no : yes).focus(); };
    addEventListener('keydown', keys, true); yes.addEventListener('click', () => end('update')); no.addEventListener('click', () => end('close')); for (const t of ['pointerdown', 'pointerup', 'click', 'touchstart'] as const) all.addEventListener(t, e => e.stopPropagation());
  });
}
