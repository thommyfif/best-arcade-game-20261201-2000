// STARLIGHT SALVAGE — the game itself.
//
// States: start → playing → over, with a wave banner and a pause. The
// loop is fixed-timestep (1/60 s simulation, render every animation
// frame), so the orbit is the same speed on every machine. Juice lives
// here and nowhere else: trauma shake, hit-stop, a red flash, squash on
// the tug, particles in the world. None of it moves a body or blocks
// input; the shake decays in real time so it never freezes off-centre.
//
// Debug hooks for scripted play-tests: window.__game (read-only state)
// and window.advanceTime(ms) / window.render_game_to_text().

import { WORLD, PLANET, FEEL, SCORE } from './config.js';
import { makeRng } from './random.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { makeWorld } from './world.js';
import { render, drawHud, drawTitle, drawGameOver } from './render.js';
import { readShotParams, applyShot } from './shots.js';

const STEP = 1 / 60;

export function boot(canvas) {
  const ctx = canvas.getContext('2d');
  const params = readShotParams(window.location.search);
  const seed = params.shot ? params.seed : (Date.now() % 2147483647);
  const rng = makeRng(seed);
  const input = makeInput(canvas);
  const audio = makeAudio();
  const world = makeWorld(rng);

  const game = {
    state: 'start',
    world,
    trauma: 0,
    flash: 0,
    hitStop: 0,
    hitStopId: 0,
    best: 0,
    isNewBest: false,
    waveBanner: 0,
    waveBannerText: '',
    paused: false,
    muted: false,
    reduceShake: false,
    overAt: 0, // performance.now() when the run ended (input guard)
    view: { zoom: 1, x: WORLD.width / 2, y: WORLD.height / 2, trauma: 0, flash: 0 },
    shot: params.shot,
  };

  // Best score, kept across sessions in localStorage.
  try {
    game.best = parseInt(window.localStorage.getItem(SCORE.bestKey) || '0', 10) || 0;
  } catch (err) {
    game.best = 0;
  }
  function saveBest() {
    try {
      window.localStorage.setItem(SCORE.bestKey, String(game.best));
    } catch (err) {
      /* private browsing can throw; the run still counts */
    }
  }

  // --- juice -------------------------------------------------------------

  function addTrauma(amount) {
    if (game.reduceShake) amount *= 0.25;
    game.trauma = Math.min(1, game.trauma + amount);
  }

  // Hit-stop in real time: only the newest call restores the clock, so two
  // hits 30 ms apart never end the freeze early.
  function hitStop(duration) {
    const id = ++game.hitStopId;
    game.hitStop = duration;
    window.setTimeout(() => {
      if (id === game.hitStopId) game.hitStop = 0;
    }, duration * 1000);
  }

  function handleEvents() {
    for (const ev of world.events) {
      if (ev.type === 'pickup') {
        audio.pickup();
        addTrauma(FEEL.pickup.trauma);
      } else if (ev.type === 'deliver') {
        audio.deliver(world.combo);
        addTrauma(FEEL.deliver.trauma);
        hitStop(FEEL.deliver.hitStop);
      } else if (ev.type === 'smash') {
        audio.smash();
        addTrauma(FEEL.smash.trauma);
        hitStop(FEEL.smash.hitStop);
      } else if (ev.type === 'crash') {
        audio.crash();
        addTrauma(FEEL.crash.trauma);
        hitStop(FEEL.crash.hitStop);
        game.flash = 1;
        if (ev.lives <= 0) {
          game.state = 'over';
          game.overAt = performance.now();
          game.isNewBest = world.score > game.best;
          if (game.isNewBest) {
            game.best = world.score;
            saveBest();
          }
        }
      } else if (ev.type === 'wave') {
        audio.wave();
        game.waveBanner = 2.2;
        game.waveBannerText = 'WAVE ' + ev.value + ' — FASTER ORBIT';
      } else if (ev.type === 'dash') {
        audio.dash();
        addTrauma(0.18);
      }
    }
    world.events.length = 0;
  }

  // One fixed simulation step. `quiet` skips sound (used by shot prewarm).
  game.stepWorld = function stepWorld(dt, inp, quiet) {
    world.step(dt, inp);
    if (quiet) world.events.length = 0;
    else handleEvents();
  };

  // --- state transitions --------------------------------------------------

  function startGame() {
    audio.unlock();
    audio.click();
    world.reset();
    game.state = 'playing';
    game.isNewBest = false;
    game.trauma = 0;
    game.flash = 0;
    game.waveBanner = 0;
  }

  function toTitle() {
    world.reset();
    game.state = 'start';
  }

  // --- the loop -----------------------------------------------------------

  let last = performance.now();
  let acc = 0;

  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;

    // Decay juice in real time, even during hit-stop.
    game.trauma = Math.max(0, game.trauma - 1.4 * elapsed);
    game.flash = Math.max(0, game.flash - 2.2 * elapsed);
    game.waveBanner = Math.max(0, game.waveBanner - elapsed);

    if (!game.paused && game.hitStop <= 0) {
      acc += elapsed;
      let guard = 0;
      while (acc >= STEP && guard < 5) {
        update(STEP);
        acc -= STEP;
        guard++;
      }
      if (guard >= 5) acc = 0; // a background tab never teleports the tug
    }

    draw();
    input.consume();
    requestAnimationFrame(frame);
  }

  function update(dt) {
    // Snapshot the edge-triggered inputs and clear them at once: the
    // fixed-timestep loop can run update() twice in one frame, and a
    // second read of the same press would switch two lanes at once.
    const pressed = { up: input.up, down: input.down, dash: input.dash, start: input.start };
    input.consume();
    if (game.state === 'playing') {
      game.stepWorld(dt, pressed, false);
    } else if (pressed.start && performance.now() - game.overAt > 500) {
      // Menus: any tap / Space / Enter starts (or restarts) the run. The
      // 500 ms guard stops a held dash key from skipping the game-over
      // screen the moment the run ends.
      startGame();
    }
    // Mute and calm-mode toggles, checked on keydown via a tiny queue.
    if (pendingKeys.has('KeyM')) {
      game.muted = audio.toggleMute();
      pendingKeys.delete('KeyM');
    }
    if (pendingKeys.has('KeyR')) {
      game.reduceShake = !game.reduceShake;
      pendingKeys.delete('KeyR');
    }
    if (pendingKeys.has('KeyP')) {
      game.paused = !game.paused;
      pendingKeys.delete('KeyP');
    }
    if (pendingKeys.has('Escape')) {
      game.paused = false;
      toTitle();
      pendingKeys.delete('Escape');
    }
  }

  const pendingKeys = new Set();
  window.addEventListener('keydown', (e) => {
    if (['KeyM', 'KeyR', 'KeyP', 'Escape'].includes(e.code) && !e.repeat) {
      pendingKeys.add(e.code);
    }
  });

  function draw() {
    // The shot presets own the camera; normal play is a plain 1:1 frame.
    const view = game.shot ? game.view : { zoom: 1, x: WORLD.width / 2, y: WORLD.height / 2 };
    view.trauma = game.reduceShake ? game.trauma * 0.25 : game.trauma;
    view.flash = game.reduceShake ? game.flash * 0.3 : game.flash;
    render(ctx, world, view);

    if (game.state === 'playing' || game.state === 'over') {
      drawHud(ctx, world, game.best, game.muted, game.reduceShake);
    }
    if (game.state === 'start') {
      drawTitle(ctx, world, game.best, performance.now() / 1000);
    }
    if (game.state === 'over') {
      drawGameOver(ctx, world, game.best, game.isNewBest);
    }
    if (game.waveBanner > 0 && game.state === 'playing') {
      ctx.save();
      ctx.globalAlpha = Math.min(1, game.waveBanner);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dffd4';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText(game.waveBannerText, WORLD.width / 2, 150);
      ctx.restore();
    }
    if (game.paused) {
      ctx.fillStyle = 'rgba(4, 5, 13, 0.6)';
      ctx.fillRect(0, 0, WORLD.width, WORLD.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eef4ff';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.fillText('PAUSED', WORLD.width / 2, 270);
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText('P to resume   •   Esc for the title screen', WORLD.width / 2, 306);
    }
  }

  // --- deterministic shots -------------------------------------------------

  if (params.shot) {
    game.view = applyShot(game, params.shot, (dt, inp) => game.stepWorld(dt, inp, true));
    // A requested prewarm advances the world further, still silently.
    const idle = { up: false, down: false, dash: false, start: false };
    for (let i = 0; i < params.prewarm; i++) game.stepWorld(STEP, idle, true);
    draw();
  } else {
    requestAnimationFrame(frame);
  }

  // --- scripted play-test hooks -------------------------------------------

  window.__game = {
    get state() { return game.state; },
    get score() { return world.score; },
    get lives() { return world.lives; },
    get wave() { return world.wave; },
    get hold() { return world.hold; },
    get best() { return game.best; },
    get tugAngle() { return world.tug.angle; },
    get tugLane() { return world.tug.lane; },
    get pods() { return world.pods.length; },
    get rocks() { return world.rocks.length; },
  };

  window.advanceTime = function advanceTime(ms) {
    const steps = Math.round(ms / (STEP * 1000));
    const idle = { up: false, down: false, dash: false, start: false };
    // Loud steps: events run their handlers, so a long advance can end
    // the run (lives 0 flips the state to 'over') just like live play.
    for (let i = 0; i < steps; i++) game.stepWorld(STEP, idle, false);
    draw();
  };

  window.render_game_to_text = function renderGameToText() {
    const pos = world.tugPosition();
    return [
      'state=' + game.state,
      'score=' + world.score,
      'lives=' + world.lives,
      'wave=' + world.wave,
      'hold=' + world.hold,
      'tug lane=' + world.tug.lane + ' angle=' + world.tug.angle.toFixed(2),
      'tug x=' + Math.round(pos.x) + ' y=' + Math.round(pos.y),
      'pods=' + world.pods.length + ' rocks=' + world.rocks.length,
      'best=' + game.best,
    ].join('\n');
  };

  return game;
}
