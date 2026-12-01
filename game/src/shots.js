// STARLIGHT SALVAGE — deterministic shot presets.
//
// The game answers `?shot=`, `?prewarm=` and `?seed=` so a screenshot is
// the same frame every time it is taken:
//   title        the start screen, tug parked low on its orbit
//   play         mid-flight with pods ahead and rocks closing in
//   char-closeup a 2x zoom on the tug as it lanes past the planet
//   hero-effect  a dash-smash mid-explosion, particles at full bloom
// `?prewarm=N` steps the world N fixed frames (1/60 s) before the first
// paint; `?seed=` picks the random stream (0 for the presets).

import { WORLD, PLANET } from './config.js';

export const SHOTS = ['title', 'play', 'char-closeup', 'hero-effect'];

export function readShotParams(search) {
  const q = new URLSearchParams(search || '');
  return {
    shot: SHOTS.includes(q.get('shot')) ? q.get('shot') : null,
    prewarm: Math.max(0, Math.min(600, parseInt(q.get('prewarm') || '0', 10) || 0)),
    seed: parseInt(q.get('seed') || '0', 10) || 0,
    quality: q.get('q') || 'high',
  };
}

// Set the world up for a shot. Returns the camera view for the shot.
// `stepWorld` advances the simulation one fixed step with a quiet input.
export function applyShot(game, shot, stepWorld) {
  const world = game.world;
  const idle = { up: false, down: false, dash: false, start: false };

  if (shot === 'title') {
    game.state = 'start';
    world.reset();
    world.tug.angle = Math.PI * 0.55;
    // A few pods and rocks placed by hand so the title screen is alive.
    world.pods.push(
      { lane: 2, angle: 2.4, seed: 7, pulse: 0 },
      { lane: 0, angle: 3.6, seed: 8, pulse: 1 },
      { lane: 3, angle: 4.9, seed: 9, pulse: 2 },
    );
    world.rocks.push(makeShotRock(1, 1.2, 20), makeShotRock(3, 5.6, 16));
    return { zoom: 1, x: WORLD.width / 2, y: WORLD.height / 2 };
  }

  if (shot === 'play') {
    game.state = 'playing';
    world.reset();
    world.tug.angle = Math.PI * 0.5;
    world.score = 240;
    world.hold = 2;
    world.wave = 2;
    // Prewarm the world so the field is busy, not freshly spawned.
    for (let i = 0; i < 200; i++) stepWorld(1 / 60, idle);
    return { zoom: 1, x: WORLD.width / 2, y: WORLD.height / 2 };
  }

  if (shot === 'char-closeup') {
    game.state = 'playing';
    world.reset();
    world.tug.angle = Math.PI * 0.35;
    world.tug.lane = 2;
    world.tug.laneFloat = 2;
    world.score = 480;
    world.hold = 3;
    world.wave = 3;
    for (let i = 0; i < 120; i++) stepWorld(1 / 60, idle);
    // Zoom in on the tug, framed against the planet: the camera sits
    // just past halfway from tug to planet centre, so the tug reads big
    // and no edge of the frame is empty night.
    const pos = world.tugPosition();
    const cx = pos.x + (PLANET.x - pos.x) * 0.62;
    const cy = pos.y + (PLANET.y - pos.y) * 0.62;
    return { zoom: 2.0, x: cx, y: cy };
  }

  if (shot === 'hero-effect') {
    game.state = 'playing';
    world.reset();
    // Lower-right of the orbit: clear of the HUD rows, with open night
    // around it for the explosion to read.
    world.tug.angle = Math.PI * 0.3;
    world.tug.dashTime = 0.2;
    world.score = 810;
    world.hold = 1;
    world.wave = 4;
    // Park a rock right in the tug's path and let the dash smash it.
    world.rocks.push(makeShotRock(1, world.tug.angle + 0.06, 18));
    world.pods.push({ lane: 2, angle: world.tug.angle + 0.5, seed: 4, pulse: 0 });
    for (let i = 0; i < 12; i++) stepWorld(1 / 60, idle);
    game.trauma = 0.7;
    game.flash = 0.45;
    return { zoom: 1, x: WORLD.width / 2, y: WORLD.height / 2 };
  }

  return { zoom: 1, x: WORLD.width / 2, y: WORLD.height / 2 };
}

function makeShotRock(lane, angle, size) {
  const verts = [];
  for (let i = 0; i < 8; i++) verts.push(0.75 + ((i * 37) % 10) / 28);
  return { lane, angle, seed: 3, size, spin: 0.3, rot: 0.6, verts };
}
