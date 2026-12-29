import * as THREE from 'three';
import { BAD_DAY, NAME } from '../brand';
import { fitPaint, left } from '../cinema/bake';
import { clampDt } from '../loop';
import { createSteadyPost, density } from '../render/steady';
import { chipOf, createSharp } from '../render/sharp';
import { askFresh } from '../pwa/fresh';
import { phone } from '../pwa/phone';
import { ear, hearing } from '../audio/ear';
import { loadSettings, saveSettings, type Settings } from '../ui/settings';
import { createBodies } from './bodies';
import { createChart } from './chart';
import { front } from './front';
import { createDwell } from './dwell';
import { openLog } from './log';
import { createHands } from './hands';
import { createBirdHud } from './birdhud';
import { createHud } from './hud';
import { createNightBar } from './nightbar';
import { createJourney, type Press } from './journey';
import { PLACES, type PlaceId } from './map';
import { deedAt, offers, type Deed } from './menu';
import { premiere } from './premiere';
import { shadows } from './shade';
import { rescue } from './rescue';
import { createShip } from './ship';
import { placeCard } from './card';
import { MOODS } from './moods';
import { createSound } from './sound';
import { createSuit } from './suit';
import './tour.css';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** To the monster game: the page starts again under its address, so each has the whole memory of a phone to itself. */
const home = () => { history.replaceState(null, '', location.pathname + location.search + BAD_DAY); location.reload(); };

/** When there is no picture and none will come. */
const sorry = () => { premiere.stop(); document.getElementById('board')?.remove(); const d = document.createElement('div'); d.className = 'board'; d.innerHTML = '<h1>No picture</h1><p>Your browser gives no 3D pictures at the moment. Close it completely, with all its windows, and open it again. If that does not help, update it.</p><div class="buttons"><button class="main">Try again</button></div>'; d.querySelector('button')!.addEventListener('click', () => location.reload()); document.body.append(d); };
const LOST = 'universe-lost';
/** The system took the graphics chip away. Only a new start brings the picture back. */
const lost = () => {
  let before: number[] = []; try { before = (JSON.parse(sessionStorage.getItem(LOST) ?? '[]') as unknown[]).map(Number); } catch { /* Then it is the first time. */ }
  const x = rescue({ film: premiere.on, away: premiere.away, before, now: Date.now() }); if (!x.film) premiere.never(); try { sessionStorage.setItem(LOST, JSON.stringify(x.times)); } catch { x.again = false; }
  const go = () => { if (x.again) location.reload(); else sorry(); }; if (document.hidden) document.addEventListener('visibilitychange', go, { once: true }); else setTimeout(go, 500);
};

/** The space tour has the whole page, and the whole memory of a phone, for itself. */
function start(): void {
  document.title = NAME; for (const id of ['hud', 'film', 'touch', 'menu', 'lens']) $(id).hidden = true;
  const canvas = $<HTMLCanvasElement>('view'), r = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance', antialias: false, stencil: false }), gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), chip = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), pocket = matchMedia('(pointer: coarse)').matches, kind = chipOf(chip, pocket); fitPaint(r, pocket); shadows(r); canvas.addEventListener('webglcontextlost', lost, { once: true });
  const settings = loadSettings(), sound = createSound(settings), post = createSteadyPost(r, new THREE.Scene(), new THREE.PerspectiveCamera()), layer = (name: string) => { const d = document.createElement('div'); d.id = name; document.body.append(d); return d; };
  const hudRoot = layer('tour'), chartRoot = layer('chart'), board = layer('board'); board.className = 'board'; hudRoot.classList.add('idle');
  const cards: Partial<Record<PlaceId, [string, string][]>> = {};
  let mode: 'title' | 'play' | 'map' | 'paused' | 'asked' | 'film' = 'title', thumbs = pocket, thumbsWere = false, ready = false, awake = false, lamp: { release(): Promise<void> } | null = null, manual = false, settled = false, most = 1, free = true, hush = 0;
  const ship = createShip(r, pocket), kit = { ship, suit: createSuit(ship.detail, pocket), bodies: createBodies(r), small: pocket, card: kind === 'card', shake: () => (settings.shake ? 1 : 0), flashes: () => settings.flashes }, hud = createHud(hudRoot, 9);
  const log = openLog(), journey = createJourney(r, post, kit, { title: (a, b, long) => hud.title(a, b, long), map: t => openMap(t), been: id => log.been(id), heard: (id, s) => log.heard(id, s), tonight: () => ask(true), rest: () => pause() }), hands = createHands(hud.glass, { map: () => openMap(), auto: () => journey.auto(!journey.leaning), pause: () => pause(), sensitivity: () => settings.sensitivity });
  hudRoot.className = 'tour idle'; const birds = createBirdHud(hudRoot, { choose: id => { if (journey.leaning) journey.auto(false); journey.choose(id); }, level: i => journey.look(i) }); let highWas = false; const bar = createNightBar(hudRoot, hud.glass, { home: () => ask(false), tilt: pocket ? () => hands.setTilt(!hands.tilt) : undefined }); const chart = createChart(chartRoot, { go: (id, then) => { if (journey.stage === 'pad') { depart(id !== 'earth' || !!then); if (id !== 'earth' || then) journey.travel(id, then); return; } shut(); if (journey.leaning) journey.auto(false); journey.travel(id, then); }, close: () => shut(), way: id => journey.pick(id), deed: id => deedAt(id, journey.stage, journey.show.place), offers: () => { const s = journey.show; return offers({ stage: s.stage, place: s.place, act: s.act, also: s.also, leaning: journey.leaning, high: s.stage === 'space' && journey.high, film: premiere.able(), home: s.spots.some(x => x.id === 'home'), still: s.still, indoors: !!s.indoors, telling: journey.telling }); }, act: id => deal(id), log });
  /** While you drift, a touch, a click or a key does only one thing: you are awake again. */
  for (const n of ['pointerdown', 'keydown'] as const) addEventListener(n, e => { if (mode !== 'play' || !journey.show.still) return; e.preventDefault(); e.stopPropagation(); journey.rouse(); }, true);
  /** From the first page straight into space. */ const depart = (on: boolean) => { chart.hide(); board.classList.remove('front'); play(); journey.start('space', on); journey.auto(false); };
  /** Something chosen in the menu, that is not a place. */
  const deal = (id: Deed) => {
    if (journey.stage === 'pad' && id !== 'settings') { if (id === 'tonight' || id === 'film') { chart.hide(); mode = 'title'; board.hidden = false; sound.unlock(); if (id === 'film') watch(true); else ask(false); return; } if (id === 'launch' || id === 'lean') { chart.hide(); board.classList.remove('front'); play(); journey.start('pad'); journey.auto(id === 'lean'); return; } depart(id !== 'above'); }
    if (id === 'settings') { pause(); return; } if (id === 'tonight') { chart.hide(); ask(true); return; } if (id === 'film') { chart.hide(); mode = 'film'; sound.unlock(); sound.quiet(); watch(true); return; }
    shut(); if (id === 'lean') { journey.auto(!journey.leaning); return; } if (id === 'act' || id === 'view' || id === 'home') { hands.want(id); return; } if (id === 'also') { hands.want('deeper'); return; }
    if (journey.leaning) journey.auto(false); if (id === 'drift') { journey.dream(); hud.title('Drift', `Breathe with the light. ${thumbs ? 'Touch' : 'Click'} to fly on`); } else if (id === 'walk' || id === 'inside') journey.travel('station', true, id === 'inside'); else if (id === 'life') journey.life(); else if (id === 'size') journey.size(); else if (id === 'light') journey.light(); else if (id === 'drop') journey.toss(); else if (id === 'launch') journey.again(); else if (journey.stage === 'space') hands.want('bird'); else journey.above();
  };

  const byThumb = (on: boolean) => { thumbs = on; hands.thumbs = on; document.body.classList.toggle('touch', on); }; byThumb(pocket);
  const wide = () => { if (!document.fullscreenElement && !matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) void document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape')).catch(() => {}); };
  /** Leaning back needs no touch, so the screen must not fall asleep. */
  const stayAwake = (on: boolean) => { if (awake === on) return; awake = on; const drop = () => { void lamp?.release().catch(() => {}); lamp = null; }; if (!on) drop(); else void (navigator as { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen').then(l => { lamp = l; if (!awake) drop(); }).catch(() => {}); };
  const grab = async () => { if (thumbs) { wide(); return; } if (document.pointerLockElement) return; try { await canvas.requestPointerLock(); } catch { /* It also works without: keys, and dragging with the mouse. */ } };
  /** For how long a piece of music is tried out in the pause, in seconds. */ let taste = 0; const play = () => { taste = 0; sound.unlock(); sound.hold(false); mode = 'play'; board.hidden = true; hudRoot.classList.remove('idle'); hands.enabled = true; stayAwake(true); if (thumbs || !journey.high) void grab(); };
  let opened = 0, /** Where you were when it was opened. */ over = ''; const openMap = (tab?: 'galaxies' | 'solar' | 'do') => { const pad = mode === 'title' && journey.stage === 'pad'; if (mode !== 'play' && !pad) return; mode = 'map'; over = journey.stage; opened = performance.now(); if (pad) { sound.unlock(); board.hidden = true; } hands.enabled = false; hudRoot.classList.add('idle'); chart.show(journey.show.place, journey.show.region, tab); if (document.pointerLockElement) document.exitPointerLock(); };
  const shut = () => { if (mode !== 'map') return; chart.hide(); if (journey.stage === 'pad') { mode = 'title'; board.hidden = false; } else play(); };
  /** Where do you live? While you say it, the hill is made from which you will look up. */
  let from: 'title' | 'space' | 'tonight' = 'title'; const ask = (space: boolean) => { from = mode === 'title' ? 'title' : space ? 'space' : 'tonight'; mode = 'asked'; hands.enabled = false; hudRoot.classList.add('idle'); if (document.pointerLockElement) document.exitPointerLock(); dwell.show(from === 'tonight' || journey.hillReady, 'Back'); if (from !== 'tonight') { journey.hill(dwell.home); void (async () => { while (!journey.hillReady) { await new Promise(q => setTimeout(q, 80)); if (mode !== 'asked') return; } dwell.ready(); })(); } };
  const dwell = createDwell(board, { pick: h => journey.hill(h), up: h => { journey.hill(h); const was = from; dwell.hide(); play(); if (was !== 'tonight') { journey.lookUp(); bar.night = journey.night; } else journey.night?.begin(); }, back: () => { dwell.hide(); if (from === 'title') first(); else play(); } });
  /** Back on the first page, with the rocket ready. */ const first = () => { mode = 'title'; sound.hold(false); title(); for (const x of board.querySelectorAll<HTMLButtonElement>('button:disabled')) x.disabled = false; board.querySelector('.main')!.textContent = 'Launch'; };
  const RANGE: [keyof Settings, string, number, number][] = [['volume', 'Volume', 0, 1], ['music', 'Music', 0, 1], ['sensitivity', 'Look speed', 0.2, 3]], TICK: [keyof Settings, string][] = [['shake', 'Screen shake'], ['flashes', 'Bright flashes']];
  const pause = () => {
    if (mode !== 'play' && mode !== 'map') return; chart.hide(); mode = 'paused'; hands.enabled = false; hudRoot.classList.add('idle'); stayAwake(false); sound.hold(true); if (document.pointerLockElement) document.exitPointerLock();
    board.classList.remove('front'); board.innerHTML = `${journey.stage === 'pad' ? '<h1>Settings</h1><div class="buttons"><button class="main" data-to="first">Done</button></div>' : `<h1>Paused</h1><p>Take your time. The stars will wait.</p><div class="buttons"><button class="main" data-to="play">Resume</button><button data-to="map">Where to?</button><button data-to="auto">${journey.leaning ? 'I fly myself' : 'Lean back'}</button><button data-to="again">Front page</button></div>`}
      <fieldset>${RANGE.map(([k, n, a, b]) => `<label>${n}<input type="range" name="${k}" min="${a}" max="${b}" step="0.05"></label>`).join('')}${TICK.map(([k, n]) => `<label>${n}<input type="checkbox" name="${k}"></label>`).join('')}${thumbs ? '<label>Move the phone to look<input type="checkbox" name="tilt"></label>' : ''}</fieldset>
      <div class="moods" role="radiogroup" aria-label="Which music"><em>Which music</em>${[{ id: 'auto', name: 'By itself' }, ...MOODS].map(m => `<label><input type="radio" name="mood" value="${m.id}"${settings.mood === m.id ? ' checked' : ''}><span>${m.name}</span></label>`).join('')}</div>`; board.hidden = false;
    board.querySelectorAll<HTMLInputElement>('input').forEach(i => { if (i.name === 'mood') { i.addEventListener('change', () => { settings.mood = i.value as Settings['mood']; saveSettings(settings); /* You hear at once what you have chosen. */ taste = 20; sound.unlock(); sound.hold(false); }); return; } if (i.name === 'tilt') { i.checked = hands.tilt; i.addEventListener('change', () => void hands.setTilt(i.checked).then(v => { i.checked = v; })); return; } const k = i.name as keyof Settings, box = i.type === 'checkbox'; if (box) i.checked = settings[k] as boolean; else i.value = String(settings[k]); i.addEventListener('input', () => { Object.assign(settings, { [k]: box ? i.checked : Number(i.value) }); saveSettings(settings); }); }); board.querySelector<HTMLElement>('.main')?.focus({ preventScroll: true });
  };
  /** The front page. At its foot: how to keep it on this device. */
  const copy = () => { const f = board.querySelector('.copy'); if (!f) return; const s = phone.state; f.innerHTML = s.update ? '<button class="tiny" data-to="again">A new version is ready</button>' : s.canInstall ? '<button class="tiny" data-to="install">Install it</button>' : s.offline && s.apple && !s.installed ? 'To keep it: Share, then Add to Home Screen.' : s.offline ? 'It works without internet.' : ''; }; phone.on(copy);
  const title = () => { board.classList.add('front'); board.innerHTML = front(thumbs, premiere.able()); copy(); board.hidden = false; }; title();
  /** The film lies over the front page. Nothing under it can be pressed until it is over. */
  const heard = hearing(ear, settings, () => { saveSettings(settings); sound.loud(); }, () => sound.unlock()); ear.on(() => premiere.hear());
  const watch = (again = false) => { if (again) void premiere.begin(0, true); premiere.sound(heard); /* Whoever turned it off is left alone. */ if (heard.state() !== 'off') sound.unlock(); board.inert = true; stayAwake(true); premiere.after(() => { board.inert = false; if (mode === 'film') play(); if (mode === 'title') stayAwake(false); if (mode === 'title' && ready && !thumbs) board.querySelector<HTMLElement>('.main')?.focus({ preventScroll: true }); }); }; if (premiere.on) watch();
  board.addEventListener('click', e => { const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return; const to = b.dataset.to, go = b.dataset.go as PlaceId | undefined; if (go) { depart(go !== 'earth'); if (go !== 'earth') journey.travel(go, /* Whoever picked the spacewalk is let out. */ go === 'station'); } else if (to === 'film') { sound.unlock(); watch(true); } else if (to === 'tonight') { sound.unlock(); ask(false); } else if (to === 'install') phone.install(); else if (to === 'home') home(); else if (to === 'again') location.reload(); else if (to === 'play') play(); else if (to === 'all') openMap('do'); else if (to === 'first') first(); else if (to === 'map') { play(); openMap(); } else if (to === 'auto') { journey.auto(!journey.leaning); play(); } else if (to === 'launch' || to === 'lean') { board.classList.remove('front'); play(); journey.start('pad'); journey.auto(to === 'lean'); } });
  hudRoot.addEventListener('pointerdown', e => { const b = (e.target as Element).closest<HTMLElement>('[data-do]'); if (!b) return; e.preventDefault(); const d = b.dataset.do!; if (d === 'jump' || d === 'hurry') { b.classList.add('down'); hands.hold(d, true); const up = () => { b.classList.remove('down'); hands.hold(d, false); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }; addEventListener('pointerup', up); addEventListener('pointercancel', up); } else hands.want(d as Parameters<typeof hands.want>[0]); });
  document.addEventListener('gesturestart', e => e.preventDefault()); addEventListener('pointerup', e => { if (e.pointerType === 'touch' && mode === 'play') sound.unlock(); }); addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !thumbs) byThumb(true); }, true);
  addEventListener('keydown', e => { if (mode === 'map') { e.preventDefault(); /* The key that has just opened it does not shut it. */ if (e.timeStamp <= opened) return; if (e.code === 'Escape' || e.code === 'KeyM' || e.code === 'Tab') shut(); else chart.key(e.code); } });
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) { free = false; return; } if (!free) { free = true; if (mode === 'play' && !manual && !journey.high) pause(); } });
  document.addEventListener('fullscreenchange', () => { if (thumbs && !document.fullscreenElement && mode === 'play') pause(); }); addEventListener('blur', () => { if (!manual && mode === 'play') pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && !manual) pause(); if ((mode === 'title' || mode === 'film') && sound.context) sound.hold(document.hidden); });
  canvas.addEventListener('click', () => { if (mode === 'play' && !thumbs && !journey.high) void grab(); });

  /** How fine the finished picture is, and how much of that is drawn anew each time. The rest is gathered. */ let full = density(innerWidth, innerHeight, devicePixelRatio, kind); const sharp = createSharp(full.start / full.fine, full.least / full.fine, pocket ? 0.6 : kind === 'card' ? 1 : Math.min(1, 1 / full.fine)), resize = () => { full = density(innerWidth, innerHeight, devicePixelRatio, kind); full.fine *= sharp.whole; post.resize(innerWidth, innerHeight, sharp.scale * full.fine, full.fine); }; addEventListener('resize', resize); resize();
  const none: Press = { x: 0, y: 0, lookX: 0, lookY: 0, run: false, jump: false, go: false, view: false }; let boltWas = 0;
  // On the first screen the rocket stands to the right of the words, and slides into the middle as you start.
  let aside = 1; const shift = (dt: number) => { if (mode === 'title') aside = Math.min(1, aside + dt / 3); else if (mode !== 'map' || journey.stage !== 'pad') aside = Math.max(0, aside - dt / 3); if (aside > 0 && journey.launch) { const k = aside * aside * (3 - 2 * aside), w = innerWidth, h = innerHeight; if (w > h) journey.launch.cam.setViewOffset(w, h, -w * 0.2 * k, 0, w, h); } else if (journey.launch?.cam.view?.enabled) journey.launch.cam.clearViewOffset(); };
  /** One picture. */
  function frame(raw: number, own?: Partial<Press>, draw = true): void {
    const dt = clampDt(raw); /* The rocket is ready, and the menu is still open. */ if (mode === 'map' && journey.stage === 'launch' && over !== 'launch') shut(); if (mode === 'paused' || mode === 'film') { if (taste > 0) { sound.taste(dt); if ((taste -= dt) <= 0 && mode === 'paused') sound.hold(true); } if (draw) post.render(raw); return; } const s = journey.show, afoot = s.stage === 'outside' || s.stage === 'tonight' || (s.stage === 'visit' && (s.phase === 'walk' || s.phase === 'out' || s.phase === 'in')), p = own ? { ...none, ...own } : mode === 'play' ? { ...hands.read(dt, afoot) } : none; if (thumbs !== thumbsWere) thumbsWere = thumbs;
    journey.frame(dt, p, innerHeight * sharp.scale * full.fine, innerWidth / innerHeight); shift(dt); { const t = kit.ship.told; t.speed = s.speed; t.step = s.stepName; t.goal = s.goal; t.way = s.way.split(',')[0]; t.dials = s.dials.length || !s.place ? s.dials : cards[s.place] ??= placeCard(s.place); t.auto = s.auto; t.phase = s.phase; t.place = s.place ? PLACES.find(q => q.id === s.place)?.name ?? '' : ''; kit.ship.s.x = p.x; kit.ship.s.y = p.y; } if (draw) { post.view(journey.scene, journey.cam); post.at = journey.sight; post.render(dt); } if (mode !== 'title') { hud.update(s, dt, thumbs, sound.breath); birds.update(s.nav, s.birds, s.card, s.chosen, dt, thumbs); if (s.stage === 'tonight' && journey.night) bar.night = journey.night; bar.update(s.stage === 'tonight', s.phase); if (journey.high !== highWas) { /* Over the map the mouse is free. Back behind the ship it steers again. */ highWas = hands.high = journey.high; hands.sky = s.stage === 'tonight'; if (highWas) { if (document.pointerLockElement) document.exitPointerLock(); } else if (!manual && mode === 'play' && !thumbs) void grab(); } hudRoot.classList.toggle('launching', s.stage === 'launch' || (s.stage === 'outside' && s.phase !== 'walk')); hudRoot.classList.toggle('free', !thumbs && free); } hush += dt; if (mode !== 'title') sound.update(s, dt);
    // The bang of a parting rocket goes through the hand too.
    if (thumbs && settings.shake && s.heard.bolt > 0.3 && boltWas <= 0.3 && s.stage === 'launch') navigator.vibrate?.(60); boltWas = s.heard.bolt;
  }
  /** Something newer has arrived meanwhile. It is offered where nothing is interrupted: on the front page, or when the tour is paused. */
  const fresh = () => { if (!phone.state.ask || premiere.on || !(mode === 'paused' || (mode === 'title' && ready))) return; phone.set({ ask: false }); void askFresh(document.body, { version: phone.state.next, news: phone.state.news }).then(a => { if (a === 'update') phone.restart(); }); };
  let last = performance.now(), peek = 0; const times: number[] = [];
  let place = ''; const loop = (now: number) => { requestAnimationFrame(loop); const ms = now - last; last = now; if (manual) return; fresh(); if (ms < 200 && mode !== 'paused') { times.push(ms); if (times.length > 1200) times.shift(); if (journey.stage !== place) { place = journey.stage; sharp.hope(); } if (settled && !premiere.on && sharp.frame(ms)) resize(); } sound.film(premiere.time()); if (journey.busy && mode === 'title') kit.bodies.paint(); else if (journey.busy && journey.stage !== 'launch') kit.bodies.paint(); const seen = !premiere.covers || peek > 0; frame(ms / 1000, undefined, seen); if (seen && peek > 0) { peek--; kit.bodies.turn.given(); } };
  requestAnimationFrame(loop);
  // While you read, the planets are painted and everything is shown to the graphics chip once.
  void (async () => {
    const b = board.querySelector<HTMLButtonElement>('.main')!; most = Math.max(1, left()); while (journey.busy || !journey.ready) { most = Math.max(most, left()); const k = (1 - left() / most) * 0.94; b.textContent = `Fuelling ${Math.round(100 * k)}%`; premiere.fuel(k); if (document.hidden) kit.bodies.paint(); await new Promise(q => setTimeout(q, 40)); }
    b.textContent = 'Fuelling 96%'; premiere.fuel(0.96); await journey.warm();
    // Under the film the front page is drawn a few times, unseen, so that it is there at once when the film ends.
    if (premiere.covers) { await post.learn(); for (let i = 0; i < 3 && premiere.covers && !document.hidden; i++) { peek = 1; while ((peek || !kit.bodies.turn.free) && premiere.covers && !document.hidden) await new Promise(q => setTimeout(q, 20)); } peek = 0; }
    ready = true; for (const x of board.querySelectorAll<HTMLButtonElement>('button:disabled')) x.disabled = false; b.textContent = 'Launch'; premiere.ready(); if (!thumbs && !premiere.on) b.focus({ preventScroll: true }); setTimeout(() => { settled = true; }, 800);
  })();

  if (import.meta.env.DEV) { const api = {
    journey, hud, log, sound, suit: kit.suit, settings, hands, chart, post, renderer: r, times, get mode() { return mode; }, get ready() { return ready; }, get scale() { return sharp.scale; }, chip, info: () => r.info, openMap, shut, pause,
    /** Holds the clock, so time only runs when asked. */ hold(on: boolean) { manual = on; }, begin(from: 'pad' | 'space', lean = false) { manual = true; mode = 'play'; board.hidden = true; hudRoot.classList.remove('idle'); journey.start(from); journey.auto(lean); },
    /** Runs some seconds with chosen hands; what is pressed counts once. */
    async run(seconds: number, own: Partial<Press> = {}, rate = 20, /** So many pictures at the end are really drawn. */ seen = 4) { manual = true; const n = Math.max(1, Math.round(seconds * rate)); for (let i = 0; i < n; i++) { if (journey.busy) kit.bodies.paint(); frame(1 / rate, i ? { ...own, go: false, view: false, faster: false, slower: false, skip: false } : own, i >= n - seen); if (i % 6 === 5) await new Promise(q => setTimeout(q, 0)); } return `${journey.stage} ${journey.show.phase} ${journey.show.place ?? ''} ${journey.show.act}`; },
    async until(test: string, most = 60, own: Partial<Press> = {}) { const f = new Function('j', 's', `return ${test}`) as (j: unknown, s: unknown) => boolean; let t = 0; while (t < most && !f(journey, journey.show)) { await api.run(0.5, own); t += 0.5; await new Promise(q => setTimeout(q, journey.stage === 'dive' ? 300 : 5)); } return `${t}s ${await api.run(0.01)}`; },
    /** Plays some seconds at their real speed and measures the sound: [loudness of everything, highest point, middle of its spectrum, loudness of the music]. */
    async listen(seconds: number, own: Partial<Press> = {}) { const g = sound.graph, c = sound.context; if (!g || !c) return 'silent'; const a = c.createAnalyser(), m = c.createAnalyser(); a.fftSize = m.fftSize = 8192; g.master.connect(a); g.music.connect(m); const b = new Float32Array(8192), f = new Float32Array(4096), db = (n: AnalyserNode) => { n.getFloatTimeDomainData(b); let e = 0, p = 0; for (const x of b) { e += x * x; p = Math.max(p, Math.abs(x)); } return [10 * Math.log10(e / 8192 + 1e-9), p]; }; const all: number[][] = []; let t = performance.now(); for (let i = 0; i < seconds * 5; i++) { await api.run(0.2, own); t += 200; const w = t - performance.now(); if (w > 0) await new Promise(q => setTimeout(q, w)); else t = performance.now(); const [e, p] = db(a); a.getFloatFrequencyData(f); let w1 = 0, s1 = 0; for (let k = 1; k < 4096; k++) { const q = 10 ** (f[k] / 10); w1 += q * k; s1 += q; } all.push([e, p, w1 / s1 * c.sampleRate / 8192, db(m)[0]]); } a.disconnect(); m.disconnect(); return all.filter((_, i) => i % 5 === 4).map(x => x.map((v, k) => (k === 1 ? v.toFixed(2) : Math.round(v))).join(' ')).join(' | '); },
    to(id: PlaceId) { journey.travel(id); }, cost(n = 20) { manual = true; const px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { frame(1 / 60, {}); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t) / n; },
  }; (window as unknown as { __tour: typeof api }).__tour = api; }
}
try { start(); } catch (e) { console.error(e); sorry(); }
