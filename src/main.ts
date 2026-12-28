import * as THREE from 'three';
import { createSounds } from './audio/sounds';
import { CREATURES, type CreatureKind } from './data/creatures';
import { WAVES } from './data/waves';
import { GUNS, type GunId } from './data/guns';
import { fitPaint } from './cinema/bake';
import { createIntro } from './cinema/intro';
import { keepTime, startOf } from './cinema/timeline';
import { createFlightMode } from './flightMode';
import { createSpaceMode } from './spaceMode';
import { createInput } from './input';
import { clampDt } from './loop';
import { createCreatureView } from './render/creatureView';
import { createEffects } from './render/effects';
import { createFireworks } from './render/fireworks';
import { createGiantView } from './render/giantView';
import { createGunView } from './render/gunView';
import { createKillcam } from './render/killcam';
import { createPost } from './render/post';
import { createSharp } from './render/sharp';
import { createWorld } from './render/scene';
import { assist } from './sim/assist';
import { bossEyes, openEyes } from './sim/boss';
import { GUN_ORDER } from './data/guns';
import { phone } from './pwa/phone';
import { aimDirection, createGame, restartWave, stepGame, type Game, type GameEvent } from './sim/game';
import { hitCover, hitCreature } from './sim/hit';
import { EYE, shareOf } from './sim/player';
import type { Input } from './sim/types';
import { createHud } from './ui/hud';
import { keepBest } from './ui/best';
import { createMenu, type Chapter, type Screen } from './ui/menu';
import { createTouch, flick, type Kit } from './ui/touch';
import { loadSettings, saveSettings } from './ui/settings';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('view');
/** Per gun: how hard firing shakes the view, the colour of its light, and how bright. */
const KICK: Record<GunId, [shake: number, color: number, power: number]> = { shotgun: [0.5, 0xff9a48, 6], minigun: [0.07, 0xff9a48, 2.2], sniper: [0.6, 0xb080ff, 6], rocket: [0.55, 0xff9a48, 5], lightning: [0.045, 0x60a0ff, 2], plasma: [0.12, 0x50ff70, 2.6], railgun: [0.95, 0x80c8ff, 11], blackhole: [0.5, 0xc080ff, 5] };

function start(): void {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance', antialias: false, stencil: false });
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), weak = /intel|swiftshader|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
  // A finger on the glass means a phone or a tablet: smaller pictures, so its memory holds them all.
  const pocket = matchMedia('(pointer: coarse)').matches; fitPaint(renderer, pocket);
  const settings = loadSettings(), world = createWorld(renderer), { scene, camera } = world;
  // A snapshot of the neon city becomes the reflection on gun metal and the bullet.
  const pm = new THREE.PMREMGenerator(renderer); camera.position.set(0, 3, 0); const env = pm.fromScene(scene, 0, 0.1, 700, { position: new THREE.Vector3(0, 4, 0) }).texture;
  scene.environment = env; scene.environmentIntensity = 0.55;
  const creatures = createCreatureView(scene), gun = createGunView(camera, env), effects = createEffects(scene), killcam = createKillcam(scene, env), post = createPost(renderer, scene, camera, weak ? 0 : 2), fireworks = createFireworks(renderer, world, env, post), giant = createGiantView(world, effects, fireworks), sounds = createSounds(), hud = createHud($('hud'), $<HTMLCanvasElement>('lens')), input = createInput(canvas);

  let game = createGame(), mode: 'playing' | 'film' | Screen = 'start', filming = false, scope = 0, freeze = 0, shake = 0, hurt = 0, flash = 0, speed = 0, time = 0, deathTilt = 0, endIn = 0, slow = 0, rush = 0, held: GameEvent[] | null = null, heldIds = new Set<number>(), bot: ((g: Game, dt: number) => Input & { scope: boolean }) | null = null;
  const NONE: GameEvent[] = [], v = new THREE.Vector3(), muzzleAt = new THREE.Vector3(), portAt = new THREE.Vector3(), right = new THREE.Vector3(), lastPos = new THREE.Vector3();

  world.poses.push(killcam.pose); const sky = createFlightMode({ renderer, world, env, post, sounds, hud, input, settings }), space = createSpaceMode({ renderer, world, env, post, sky, sounds, hud, input, settings });
  const intro = createIntro(renderer, world, env, post, new THREE.Vector3(game.player.pos.x, EYE, game.player.pos.z)); let seen = false;
  const show = (s: Screen, note = '') => { mode = s; input.enabled = false; input.clear(); $('hud').hidden = true; if (filming || s === 'paused') sounds.film.hold(true); else if (sky.active) sounds.air.stop(); else if (space.active) sounds.space.stop(s === 'won'); hud.marks([]); menu.show(s, game, note, sky.active ? sky.flight : null, space.active ? space.space : null, game.overtime ? keepBest(game.wave + 1) : 0); if (document.pointerLockElement) document.exitPointerLock(); };
  // Thumbs. A touch screen needs no mouse to be handed over, only the whole glass, kept awake.
  let thumbs = matchMedia('(pointer: coarse)').matches, sticky = 1, swing = 0, awake = false, lamp: { release(): Promise<void> } | null = null; const buzz = (ms: number) => { if (thumbs && settings.shake) navigator.vibrate?.(ms); };
  const turnedTo = () => settings.sensitivity * camera.fov / 80 * 2.7 * sticky, touch = createTouch($('touch'), input, { about: () => { if (mode === 'playing' && !killcam.active && swing <= 0) { swing = Math.PI; buzz(8); } }, look: (x, y, ms) => { if (mode === 'playing' && !killcam.active) input.look(x, y, turnedTo() * flick(Math.hypot(x, y), ms)); else if (killcam.active && killcam.time > 0.3) skip(); }, pause: () => pause(), skip: () => { if (mode === 'film') endFilm(true); else if (sky.stage === 'pickup') sky.skip(); else if (space.stage === 'ascent') space.skip(); } });
  const byThumb = (on: boolean) => { thumbs = on; document.body.classList.toggle('touch', on); /* So the silent switch of an iPhone does not silence the game. */ const talk = (navigator as { audioSession?: { type: string } }).audioSession; if (on && talk) talk.type = 'playback'; }; byThumb(thumbs);
  // Two fingers must not blow up the page, and after a phone call the sound comes back with the next touch.
  document.addEventListener('gesturestart', e => e.preventDefault()); window.addEventListener('pointerup', e => { if (e.pointerType === 'touch' && (mode === 'playing' || mode === 'film')) sounds.unlock(); });
  window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !thumbs) { byThumb(true); if (mode === 'start' || mode === 'paused') menu.show(mode, game, '', sky.active ? sky.flight : null, space.active ? space.space : null); } }, true);
  $('hud').addEventListener('pointerdown', e => { const i = [...document.querySelectorAll('.guns span')].indexOf((e.target as Element).closest('.guns span')!); if (i >= 0) { e.preventDefault(); input.pick(GUN_ORDER[i]); buzz(8); } });
  const wholeScreen = () => { if (!phone.state.installed && !document.fullscreenElement) void document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape')).catch(() => {}); };
  /** The film is three minutes without a touch: the phone must not fall asleep. */
  const stayAwake = (on: boolean) => { if (awake === on) return; awake = on; const drop = () => { void lamp?.release().catch(() => {}); lamp = null; }; if (!on) drop(); else void (navigator as { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen').then(l => { lamp = l; if (!awake) drop(); }).catch(() => {}); };
  /** Puts the right buttons on the glass, and helps a thumb to aim. */
  const underThumbs = (dt: number) => {
    const kit: Kit = !thumbs || (mode !== 'playing' && mode !== 'film') ? 'off' : mode === 'film' || sky.stage === 'pickup' || space.stage === 'ascent' ? 'film' : space.active ? 'space' : sky.active ? 'sky' : 'roof'; touch.show(kit, { sniper: kit === 'roof' && game.current === 'sniper', reload: !settings.fullAmmo }); stayAwake(kit !== 'off'); sticky = 1; if (kit !== 'roof') swing = 0; if (swing > 0) { const a = Math.min(swing, dt * Math.PI / 0.3); swing -= a; input.aim(input.yaw + a, input.pitch * Math.exp(-dt * 6)); } if (bot || (kit !== 'roof' && kit !== 'sky' && kit !== 'space')) return;
    const at = kit === 'space' ? space.space.craft.pos : kit === 'sky' ? sky.flight.heli.pos : { x: game.player.pos.x, y: game.player.pos.y + EYE, z: game.player.pos.z };
    const them = kit === 'space' ? space.space.foes.map(f => f.pos) : kit === 'sky' ? sky.flight.foes.map(f => f.pos) : [...game.creatures.map(c => ({ x: c.pos.x, y: c.pos.y + CREATURES[c.kind].height * 0.55, z: c.pos.z })), ...(game.boss ? openEyes(game.boss).map(i => bossEyes(game.boss!)[i]) : [])];
    const help = assist(input.yaw, input.pitch, at, them, touch.firing, dt); sticky = help.slow; if (help.yaw || help.pitch) input.aim(input.yaw + help.yaw, input.pitch + help.pitch);
  };
  const capture = async (): Promise<boolean> => { if (thumbs) { wholeScreen(); return true; } if (bot || document.pointerLockElement) return true; try { await canvas.requestPointerLock(); return true; } catch { return false; } };
  const play = async () => {
    sounds.unlock();
    // The film needs no mouse, so it always runs, even if the browser will not hand the mouse over yet.
    if (filming || !seen) { if (!filming) { seen = filming = true; sounds.film.rain(0); sounds.film.start(0); } sounds.film.hold(false); mode = 'film'; menu.hide(); void capture(); return; }
    if (await capture()) begin(mode === 'start'); else show('paused', 'Click Resume to capture the mouse.');
  };
  const begin = (fresh: boolean) => {
    mode = 'playing'; input.enabled = sky.stage !== 'pickup' && space.stage !== 'ascent'; menu.hide(); $('hud').hidden = false; if (sky.active || space.active) { sounds.film.hold(false); return; } if (fresh) hud.wave(game.wave, game.overtime);
  };
  /** Film over or skipped: the camera is already inside the hero's head. */
  const closeFilm = (skipped: boolean) => { filming = false; intro.finish(); sounds.film.end(skipped ? 0.7 : 2.4); sounds.film.rain(1); camera.fov = 80; camera.updateProjectionMatrix(); input.aim(0, 0); flash = settings.flashes ? 0.5 : 0; shake = 0.5; };
  const endFilm = (skipped: boolean) => {
    if (!filming) return; closeFilm(skipped);
    void capture().then(ok => { if (ok) begin(true); else { hud.wave(game.wave, game.overtime); show('paused', 'They are here. Click Resume to take aim.'); } });
  };
  /** The last creature is gone, or the player picked this chapter: the helicopter comes. */
  const fly = (from = { x: 0, z: 10, yaw: 0, pitch: 0 }) => { world.film.near = true; killcam.stop(); held = null; heldIds.clear(); endIn = slow = rush = shake = 0; scope = 0; input.enabled = false; input.clear(); gun.root.visible = false; sky.begin(from); };
  const chapter = (c: Chapter) => {
    sounds.unlock(); if (filming || !seen) { seen = true; closeFilm(true); } space.leave(); sky.leave(); game = createGame(Math.random, c === 'overtime'); killcam.stop(); held = null; heldIds.clear(); deathTilt = hurt = slow = rush = endIn = 0; hud.reset(); creatures.update(game, NONE, 0, settings); input.aim(0, 0);
    if (c === 'giant') { game.wave = WAVES.length - 1; restartWave(game); } if (c === 'sky' || c === 'space') { world.film.near = true; game.creatures = []; game.queue = []; } if (c === 'sky') fly(); if (c === 'space') { creatures.update(game, NONE, 0, settings); gun.root.visible = false; space.begin({ pos: { x: 14, y: 74, z: -30 }, vel: { x: 0, y: 0, z: -16 }, yaw: 0.3, pitch: 0.05, roll: 0, room: 999, over: false }); } mode = 'start'; void play();
  };
  window.addEventListener('keydown', e => { if (mode === 'playing' && sky.stage === 'pickup' && !e.repeat && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); sky.skip(); } if (mode === 'playing' && space.stage === 'ascent' && !e.repeat && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); space.skip(); } if (mode === 'film' && e.code === 'Escape') pause(); if (mode === 'film' && !e.repeat && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); endFilm(true); } });
  document.addEventListener('mousedown', () => { if (mode === 'film' && !thumbs && intro.time > 0.4) endFilm(true); });
  const menu = createMenu($('menu'), settings, {
    play: () => void play(), chapter, change: s => saveSettings(s), touch: () => thumbs,
    retry() { if (space.active) { if (mode === 'won') { chapter('roof'); return; } space.retry(); mode = 'start'; void play(); return; } if (sky.active) { if (mode === 'won') { mode = 'start'; fly(); } else sky.retry(); mode = 'start'; void play(); return; } if (mode === 'won') game = createGame(); else restartWave(game); killcam.stop(); held = null; heldIds.clear(); deathTilt = 0; hurt = slow = rush = 0; hud.reset(); input.aim(0, 0); mode = 'start'; void play(); },
  });
  const pause = () => { if (mode === 'film' || (mode === 'playing' && endIn <= 0)) show('paused'); };
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !bot) pause(); });
  // Leaving the full screen with the phone's own back button is a pause too.
  document.addEventListener('fullscreenchange', () => { if (thumbs && !document.fullscreenElement) pause(); });
  document.addEventListener('pointerlockerror', () => { if (mode === 'playing') show('paused', 'Click Resume to capture the mouse.'); });
  window.addEventListener('blur', () => { if (!bot) pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && !bot) pause(); });
  document.addEventListener('mousemove', e => { if (mode === 'playing' && document.pointerLockElement) input.look(e.movementX, e.movementY, settings.sensitivity * camera.fov / 80); });
  document.addEventListener('mousedown', () => { if (mode === 'playing' && killcam.active && killcam.time > 0.3) skip(); });

  // A phone's screen has three points where a computer has one, so it starts sharper and gives way if it must.
  const sharp = pocket ? createSharp(Math.min(devicePixelRatio, 1.5), 0.8) : createSharp(weak ? 0.8 : 1, 0.6), resize = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); post.resize(w, h, sharp.scale); };
  window.addEventListener('resize', resize); resize();

  /** Shows the results of what happened in the rules. */
  const deliver = (events: GameEvent[], quiet = false) => {
    effects.events(events, muzzleAt, portAt, right, settings); fireworks.events(events, muzzleAt, settings); giant.events(events, settings);
    if (!quiet) sounds.play(events, { pos: game.player.pos, yaw: input.yaw });
    for (const e of events) {
      if (e.type === 'fired') { const [s, color, power] = KICK[e.gun]; shake = Math.min(1, shake + s); if (e.gun === 'railgun') rush = 1; if (e.gun === 'lightning' && fireworks.arcing) continue; world.muzzle.pos.copy(muzzleAt); world.muzzle.color.set(color); world.muzzle.power = settings.flashes ? power : 0.6; world.muzzle.fade = 26; }
      else if (e.type === 'blast') {
        const d = Math.hypot(e.pos.x - game.player.pos.x, e.pos.z - game.player.pos.z), k = e.gun === 'plasma' ? 0.05 : e.gun === 'rocket' ? 1.1 : 1.6; shake = Math.min(1, shake + k / (1 + (d / 11) ** 2)); if (e.gun === 'plasma') continue;
        if (e.kills) { freeze = Math.max(freeze, 0.05); buzz(18); } if (e.kills >= 4) slow = 1; if (e.gun === 'blackhole' && settings.flashes) flash = Math.max(flash, 0.12);
      }
      else if (e.type === 'killed') {
        if (e.gun === 'shotgun' || e.gun === 'sniper') freeze = Math.max(freeze, 0.045);
        const d = Math.hypot(e.pos.x - game.player.pos.x, e.pos.z - game.player.pos.z); if (d < 4.5 && !e.fell) { hud.lensBlood(d < 2.5 ? 2.2 : 1, settings); shake = Math.min(1, shake + 0.2); }
      } else if (e.type === 'playerHit') { /* In god mode a whole crowd may be beating on you for minutes: felt, but never blinding. */ const k = settings.god ? 0.45 : 1; hurt = Math.max(hurt, k); buzz(settings.god ? 12 : 35); shake = Math.min(1, shake + 0.55 * k); hud.lensBlood(0.8 * k, settings); }
      else if (e.type === 'bossStep') shake = Math.min(1, shake + 0.25 + e.step * 0.12); else if (e.type === 'claw') shake = Math.min(1, shake + 1.3 / (1 + (Math.hypot(e.pos.x - game.player.pos.x, e.pos.z - game.player.pos.z) / 9) ** 2)); else if (e.type === 'beamFire') shake = Math.min(1, shake + 0.35);
      else if (e.type === 'bossEye') { slow = Math.max(slow, 0.7); shake = Math.min(1, shake + 0.4); hud.lensBlood(1.4, settings); } else if (e.type === 'bossReel' || e.type === 'bossDead') shake = 1;
      else if (e.type === 'waveCleared') effects.wash();
      else if (e.type === 'playerDied') endIn = 1.6; else if (e.type === 'won') endIn = 2.2;
    }
  };
  const land = () => { if (!held) return NONE; const e = held; held = null; heldIds = new Set(); deliver(e); return e; };
  const skip = () => { const e = land(); hud.update(game, e, 0, { yaw: input.yaw, scope: 0, range: 999, cinema: false }); creatures.update(game, e, 0, settings); killcam.stop(); };

  function frame(raw: number): void {
    underThumbs(clampDt(raw));
    hud.name = settings.name; world.blame(settings.name); if (filming) {
      world.film.near = false;
      const dt = mode === 'film' ? (manual ? raw : keepTime(intro.time, sounds.film.heard(intro.time), raw)) : 0, city = startOf('white'); time += dt; gun.root.visible = false; if (mode === 'film') sounds.film.rain(intro.time < city ? 0 : 0.7); sounds.update(game, settings, false);
      if (intro.update(dt, settings.flashes, sounds.film.cue)) endFilm(false); else { if (intro.time > city) world.update(Math.min(dt, 0.1), Math.min(dt, 0.1), 0); post.render(dt); return; }
    }
    if (sky.active) {
      const dt = mode === 'playing' ? clampDt(raw) : 0; time += dt; const h = innerHeight * sharp.scale; if (mode !== 'playing') { post.render(raw); return; }
      if (sky.stage === 'pickup' && sky.time < 6) { creatures.update(game, NONE, dt, settings); effects.update(dt, camera, h, game.holes); fireworks.update(game, dt, camera, h, muzzleAt); }
      // The gun comes along on the run, and goes down as you reach for the seat.
      const hold = sky.stage === 'pickup' && sky.time < 5.9; gun.root.visible = hold; gun.root.position.y = hold ? -0.7 * Math.max(0, (sky.time - 5.2) / 0.7) ** 2 : 0; if (hold) gun.update(game, NONE, dt, settings, { yaw: camera.rotation.y, pitch: camera.rotation.x, speed: sky.time > 0.9 && sky.time < 5.3 ? 7.5 : 0, scope: 0 });
      sounds.update(game, settings, sky.stage === 'flying'); const over = sky.frame(dt, h); if (over === 'won') space.begin(sky.give()); else if (over) show(over); return;
    }
    if (space.active) {
      const dt = mode === 'playing' ? clampDt(raw) : 0; time += dt; if (mode !== 'playing') { post.render(raw); return; }
      gun.root.visible = false; sounds.update(game, settings, space.stage === 'flying' && !space.ending); const over = space.frame(dt, innerHeight * sharp.scale); if (over) show(over); return;
    }
    const dt = clampDt(raw); time += dt; let worldDt = dt, events = NONE, cinema = false, cine = { shift: 0, blur: 0, bars: 0 }, wantScope = false;
    if (mode === 'playing' && killcam.active) {
      cinema = true; const k = killcam.update(dt, camera); worldDt = dt * k.scale; cine = k.fx; sounds.slowMotion(killcam.active);
      if (k.impact) { const long = held?.find(e => e.type === 'longKill'); events = land(); sounds.impact(); if (long?.type === 'longKill' && long.boss) effects.gush(v.set(long.pos.x, long.pos.y, long.pos.z).clone(), new THREE.Vector3(-long.dir.x, 0.3, -long.dir.z), 6, settings); else if (long?.type === 'longKill') { hud.longShot(long.distance); effects.burst(v.set(long.pos.x, long.pos.y, long.pos.z).clone(), new THREE.Vector3(long.dir.x, long.dir.y, long.dir.z), long.kind, 11, settings); } }
      if (!killcam.active) { flash = settings.flashes ? 0.35 : 0; shake = 0.5; scope = 0; }
    } else if (mode === 'playing') {
      slow = Math.max(0, slow - dt / 1.1); const rate = 1 - 0.8 * Math.min(1, slow * 2.2); sounds.slowMotion(slow > 0.2);
      if (freeze > 0) { freeze -= dt; worldDt = 0; }
      else {
        worldDt = dt * rate; cine.shift = slow * 0.35; const b = bot?.(game, dt); if (b) input.aim(b.yaw, b.pitch); const i = b ?? input.read(game.current); wantScope = b ? b.scope : input.scope;
        game.fullAmmo = settings.fullAmmo; game.hurts = shareOf(settings.god); const got = endIn > 0 ? NONE : stepGame(game, i, worldDt, Math.random), long = got.find(e => e.type === 'longKill');
        if (long?.type === 'longKill') {
          const now = got.filter(e => e.type === 'fired'); held = got.filter(e => e.type !== 'fired'); heldIds = new Set(held.flatMap(e => (e.type === 'killed' ? [e.id] : [])));
          sounds.play(now, { pos: game.player.pos, yaw: input.yaw }); killcam.start(long); events = NONE; scope = 0;
        } else { events = got; deliver(got); }
        if (endIn > 0) { endIn -= dt; if (game.phase === 'dead') { worldDt = dt * 0.25; deathTilt = Math.min(1, deathTilt + dt * 0.9); } if (endIn <= 0) { if (game.phase === 'dead') show('dead'); else { sounds.slowMotion(false); fly({ x: game.player.pos.x, z: game.player.pos.z, yaw: input.yaw, pitch: input.pitch }); } } }
      }
    } else if (mode === 'paused') worldDt = 0;

    world.film.near = mode !== 'start' && (!!game.boss || game.phase === 'won'); giant.update(game, worldDt, camera, innerHeight * sharp.scale, settings); if (settings.shake && worldDt > 0) shake = Math.max(shake, giant.rumble);
    const p = game.player.pos; v.set(p.x, 0, p.z); if (dt > 0 && worldDt > 0 && !cinema) { speed += (Math.min(9, v.distanceTo(lastPos) / dt) - speed) * Math.min(1, dt * 12); } lastPos.copy(v);
    scope += ((wantScope && game.current === 'sniper' && game.guns.sniper.reloadLeft === 0 ? 1 : 0) - scope) * Math.min(1, dt * 15); if (scope < 0.001) scope = 0;
    shake *= Math.exp(-dt * 7); hurt *= Math.exp(-dt * 2.6); flash *= Math.exp(-dt * 9); rush *= Math.exp(-dt * 6);
    if (mode === 'start') { const a = time * 0.045 + 0.35; camera.position.set(Math.sin(a) * 4.5, 2.6 + Math.sin(time * 0.2) * 0.4, 10); camera.rotation.set(0.12, Math.sin(time * 0.06) * 0.35 - 0.12, 0, 'YXZ'); camera.fov = 66; camera.updateProjectionMatrix(); gun.root.visible = false; }
    else if (!cinema) {
      const s = settings.shake ? shake * shake * 0.05 : 0, n = (k: number) => Math.sin(time * 61 * k + k * 7) * s;
      camera.position.set(p.x, p.y + EYE + Math.sin(time * 9) * 0.02 * Math.min(1, speed / 6) - deathTilt * 1.2, p.z);
      camera.rotation.set(input.pitch + n(1) + shake * 0.012 * (settings.shake ? 1 : 0), input.yaw + n(1.31), n(0.83) + deathTilt * 0.9, 'YXZ');
      const fov = 80 - 60 * scope + rush * 7 + Math.min(4, Math.max(0, speed - 6) * 1.6); if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
      gun.root.visible = true;
    } else gun.root.visible = false;

    gun.update(game, events, worldDt, settings, { yaw: input.yaw, pitch: input.pitch, speed, scope });
    camera.updateMatrixWorld(true); gun.muzzle.getWorldPosition(muzzleAt); gun.port.getWorldPosition(portAt); right.setFromMatrixColumn(camera.matrixWorld, 0);
    if (scope > 0.85) muzzleAt.set(p.x, p.y + EYE - 0.12, p.z).addScaledVector(camera.getWorldDirection(v), 0.8);
    creatures.update(game, events, worldDt, settings, heldIds); creatures.each((pos, n) => effects.drip(pos, n, worldDt, settings));
    effects.update(worldDt, camera, innerHeight * sharp.scale, game.holes); fireworks.update(game, worldDt, camera, innerHeight * sharp.scale, muzzleAt); world.update(dt, worldDt, cinema ? 1 : 0); if (world.lightning()) sounds.thunder();
    let range = 999; if (scope > 0.5) { const o = { x: p.x, y: p.y + EYE, z: p.z }, d = aimDirection(input.yaw, input.pitch); range = Math.min(hitCover(o, d), ...game.creatures.map(c => hitCreature(o, d, c)?.distance ?? 999)); }
    if (!$('hud').hidden) hud.update(game, events, dt, { yaw: input.yaw, scope, range, cinema });
    sounds.update(game, settings, mode === 'playing');
    Object.assign(post.fx, { shift: cine.shift + hurt * 0.7 + shake * 0.25, blur: Math.max(cine.blur, rush > 0.05 ? rush * 0.5 : 0), bars: cine.bars, hurt: Math.max(hurt * 0.8, game.player.hp < 35 && mode === 'playing' ? 0.35 + 0.15 * Math.sin(time * 6) : 0), flash, drain: mode === 'dead' ? 0.8 : deathTilt * 0.7 });
    post.render(dt);
  }

  // Lowers the drawing resolution a little if this computer cannot keep up.
  let last = performance.now(), manual = false, settled = false; const times: number[] = [];
  const loop = (now: number) => {
    const ms = now - last; last = now; requestAnimationFrame(loop); if (manual) return;
    if (ms < 200) { times.push(ms); if (times.length > 1200) times.shift(); if (settled && sharp.frame(ms)) resize(); }
    frame(ms / 1000);
  };
  menu.show('start', game); void intro.ready.then(() => sounds.prepare()); void intro.warmed.then(async () => { const e = intro.earth(); if (e) await space.prepare(e); setTimeout(() => { settled = true; }, 500); }); requestAnimationFrame(loop);

  if (import.meta.env.DEV) {
    const api = {
      get game() { return game; }, get mode() { return mode; }, get scale() { return sharp.scale; }, settings, input, killcam, guns: GUNS, times,
      gpu: () => { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); }, info: () => renderer.info,
      async bot(skill = 1) { bot = (await import('./dev/bot')).createBot(skill); if (mode === 'dead' || mode === 'won') restartWave(game); mode = 'start'; await play(); },
      human() { bot = null; }, intro, sounds,
      /** Shows the film at one moment, after running a little way up to it. */
      film(t: number, lead = 0.5) { manual = true; bot = () => ({ moveX: 0, moveZ: 0, yaw: 0, pitch: 0, fire: false, reload: false, jump: false, sprint: false, gun: null, scope: false }); seen = filming = true; mode = 'film'; menu.hide(); intro.seek(Math.max(0, t - lead)); const n = Math.max(1, Math.round(Math.min(t, lead) * 30)); for (let i = 0; i < n; i++) frame(Math.min(t, lead) / n); }, hold(on: boolean) { manual = on; }, step(seconds: number) { manual = true; for (let i = 0; i < Math.round(seconds * 60); i++) frame(1 / 60); },
      sky, space, fly, chapter, /** The last chapter with chosen controls, or a pilot. */
      orbit(over: Partial<import('./sim/flight').FlightInput> | null, frames = 1) { manual = true; bot ??= () => { throw new Error('not on the roof'); }; if (!space.active) chapter('space'); mode = 'playing'; menu.hide(); $('hud').hidden = false; if (over) space.pilot(() => ({ moveX: 0, moveZ: 0, lift: 0, yaw: input.yaw, pitch: input.pitch, guns: false, rockets: false, ...over })); for (let i = 0; i < frames; i++) frame(1 / 60); }, /** Runs the flight with chosen controls, for staged pictures. */
      air(over: Partial<import('./sim/flight').FlightInput> | null, frames = 1) { manual = true; bot ??= () => { throw new Error('not on the roof'); }; if (!sky.active) chapter('sky'); mode = 'playing'; menu.hide(); $('hud').hidden = false; if (over) sky.pilot(() => ({ moveX: 0, moveZ: 0, lift: 0, yaw: input.yaw, pitch: input.pitch, guns: false, rockets: false, ...over })); for (let i = 0; i < frames; i++) frame(1 / 60); },
      wave(n: number) { game.wave = n; restartWave(game); }, world, post, renderer,
      /** Sets up a still scene: creatures by kind, x, z. */
      stage(list: [CreatureKind, number, number][], yaw = 0, pitch = 0) {
        manual = true; bot = null; mode = 'playing'; input.enabled = false; menu.hide(); $('hud').hidden = false; restartWave(game); game.queue = []; killcam.stop(); input.aim(yaw, pitch);
        for (const [kind, x, z] of list) game.creatures.push({ id: game.nextId++, kind, pos: { x, y: 0, z }, facing: Math.atan2(x, z), push: { x: 0, y: 0, z: 0 }, velY: 0, hp: CREATURES[kind].hp, attackIn: 0, falling: false, frozen: false, holdZ: z, screamIn: 3.9 });
      },
      /** One frame with chosen controls, for staged pictures. */
      act(over: Partial<Input> & { scope?: boolean }, frames = 1) { manual = true; for (let i = 0; i < frames; i++) { bot = () => ({ moveX: 0, moveZ: 0, yaw: input.yaw, pitch: input.pitch, fire: false, reload: false, jump: false, sprint: false, gun: null, scope: false, ...over }); frame(1 / 60); } },
      cost(n = 20) { manual = true; const gl = renderer.getContext(), px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { frame(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t) / n; },
    };
    (window as unknown as { __game: typeof api }).__game = api;
  }
}

try { start(); } catch (e) {
  console.error(e);
  $('menu').innerHTML = '<section><h1>NO<br>SIGNAL</h1><p>This game needs WebGL. Try updating your browser or graphics driver.</p></section>';
}
