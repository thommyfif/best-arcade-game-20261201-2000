// STARLIGHT SALVAGE — the world.
//
// Everything that moves lives here: the tug, the cargo pods, the rocks,
// the particles and the floating score popups. The world knows nothing
// about drawing or input; it steps forward by a fixed dt and reports
// events (pickup, deliver, smash, crash, wave) for main.js to juice.
//
// Angles are measured around the planet centre, increasing in the tug's
// direction of travel. Two things on the same lane collide when their
// angles are close; the tug's hit circle is deliberately a little smaller
// than its drawn sprite, so near misses feel fair.

import { PLANET, TUG, RULES, GATE_ANGLE } from './config.js';
import { intIn, subSeed } from './random.js';

const TAU = Math.PI * 2;

// Wrap an angle into [0, TAU).
function wrapAngle(a) {
  return ((a % TAU) + TAU) % TAU;
}

// Shortest signed distance between two angles, in (-PI, PI].
function angleDiff(a, b) {
  let d = wrapAngle(a) - wrapAngle(b);
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function makeWorld(rng) {
  const world = {
    tug: {
      lane: 1,
      laneFloat: 1, // eases toward `lane` so switches glide
      angle: Math.PI / 2, // start at the bottom of the orbit
      radius: PLANET.lanes[1],
      dashTime: 0,
      dashCooldown: 0,
      invulnerable: 0,
      squash: 0, // 1 just after a lane change, eases back to 0
    },
    pods: [],
    rocks: [],
    particles: [],
    popups: [],
    score: 0,
    hold: 0, // pods in the cargo hold, waiting for the gate
    combo: 0,
    lives: RULES.lives,
    wave: 1,
    deliveries: 0,
    time: 0,
    podTimer: 1.2,
    rockTimer: 0.8,
    events: [], // drained by main.js each step: {type, x, y, value}
  };

  // --- spawning ---------------------------------------------------------

  function spawnPod() {
    const lane = intIn(rng, 0, PLANET.lanes.length - 1);
    // Ahead of the tug, so the player sees it coming and can plan a lane.
    const angle = wrapAngle(world.tug.angle + 1.6 + rng() * 2.6);
    world.pods.push({
      lane,
      angle,
      seed: subSeed(rng),
      pulse: rng() * TAU,
    });
  }

  function spawnRock() {
    const lane = intIn(rng, 0, PLANET.lanes.length - 1);
    const angle = wrapAngle(world.tug.angle + 2.2 + rng() * 3.4);
    // Craggy outline: 7–9 vertices at seeded radii, fixed for the rock.
    const rockRng = makeRockRng(subSeed(rng));
    const verts = [];
    const n = 7 + Math.floor(rockRng() * 3);
    for (let i = 0; i < n; i++) {
      verts.push(0.72 + rockRng() * 0.45);
    }
    world.rocks.push({
      lane,
      angle,
      seed: subSeed(rng),
      size: 13 + rng() * 9,
      spin: (rng() - 0.5) * 1.2,
      rot: rng() * TAU,
      verts,
    });
  }

  // A rock's own little stream, so its shape is stable.
  function makeRockRng(seed) {
    let a = seed >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // --- particles & popups ----------------------------------------------

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = rng() * TAU;
      const v = speed * (0.3 + rng() * 0.7);
      world.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.45 + rng() * 0.45,
        maxLife: 0.9,
        size: 1.5 + rng() * 2.5,
        color,
      });
    }
    if (world.particles.length > 320) {
      world.particles.splice(0, world.particles.length - 320);
    }
  }

  function popup(x, y, text, color) {
    world.popups.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
  }

  function posOf(lane, angle) {
    const r = PLANET.lanes[lane];
    return {
      x: PLANET.x + Math.cos(angle) * r,
      y: PLANET.y + Math.sin(angle) * r,
    };
  }

  // --- the step ---------------------------------------------------------

  world.step = function step(dt, input) {
    // Once the hull is gone the run is over: the field stops, but the
    // particles and popups keep ageing so the wreck settles gracefully.
    if (world.lives <= 0) {
      ageFx(dt);
      return;
    }
    world.time += dt;
    const tug = world.tug;

    // Lane switching: one lane per press, gliding between rings.
    if (input.up && tug.lane > 0) {
      tug.lane -= 1;
      tug.squash = 1;
      world.events.push({ type: 'lane' });
    } else if (input.down && tug.lane < PLANET.lanes.length - 1) {
      tug.lane += 1;
      tug.squash = 1;
      world.events.push({ type: 'lane' });
    }
    tug.laneFloat += (tug.lane - tug.laneFloat) * Math.min(1, dt * TUG.laneSlide);
    tug.radius = laneRadius(tug.laneFloat);
    tug.squash = Math.max(0, tug.squash - dt * 5);

    // Dash: a burst of speed that smashes rocks it touches.
    if (input.dash && tug.dashCooldown <= 0 && tug.dashTime <= 0) {
      tug.dashTime = TUG.dashTime;
      tug.dashCooldown = TUG.dashCooldown;
      world.events.push({ type: 'dash' });
    }
    tug.dashCooldown = Math.max(0, tug.dashCooldown - dt);
    tug.dashTime = Math.max(0, tug.dashTime - dt);
    tug.invulnerable = Math.max(0, tug.invulnerable - dt);

    // Travel around the planet; speed grows with the wave.
    const speed = TUG.baseSpeed + TUG.speedPerWave * (world.wave - 1);
    const boost = tug.dashTime > 0 ? TUG.dashMultiplier : 1;
    tug.angle = wrapAngle(tug.angle + speed * boost * dt);

    // Delivery: passing the gate with a full hold pays out.
    const beforeGate = angleDiff(GATE_ANGLE, tug.angle - speed * boost * dt);
    const afterGate = angleDiff(GATE_ANGLE, tug.angle);
    if (world.hold > 0 && beforeGate > 0 && afterGate <= 0) {
      const perPod = RULES.deliveryPerPod;
      const gained = world.hold * perPod * Math.max(1, world.combo + 1);
      world.score += gained;
      world.deliveries += 1;
      world.combo = Math.min(RULES.maxCombo, world.combo + 1);
      const at = posOf(tug.lane, GATE_ANGLE);
      popup(at.x, at.y - 30, '+' + gained + ' DELIVERED', '#7dffd4');
      burst(at.x, at.y, '#7dffd4', 26, 130);
      world.events.push({ type: 'deliver', x: at.x, y: at.y, value: gained });
      world.hold = 0;
      if (world.deliveries % RULES.deliveriesPerWave === 0) {
        world.wave += 1;
        world.events.push({ type: 'wave', value: world.wave });
      }
    }

    // Spawning ahead of the tug.
    world.podTimer -= dt;
    if (world.podTimer <= 0 && world.pods.length < RULES.maxPods) {
      spawnPod();
      world.podTimer = RULES.podEvery * (0.8 + rng() * 0.4);
    }
    world.rockTimer -= dt;
    const rockEvery = Math.max(RULES.rockEveryMin, RULES.rockEvery - 0.09 * (world.wave - 1));
    if (world.rockTimer <= 0 && world.rocks.length < RULES.maxRocks) {
      spawnRock();
      world.rockTimer = rockEvery * (0.75 + rng() * 0.5);
    }

    // Drift: pods creep forward, rocks creep back, so the field is alive.
    for (const pod of world.pods) {
      pod.angle = wrapAngle(pod.angle + RULES.podDrift * dt);
      pod.pulse += dt * 3;
    }
    for (const rock of world.rocks) {
      rock.angle = wrapAngle(rock.angle + RULES.rockDrift * dt);
      rock.rot += rock.spin * dt;
    }

    // Pods: collect on the same lane, close angle.
    for (let i = world.pods.length - 1; i >= 0; i--) {
      const pod = world.pods[i];
      if (pod.lane === tug.lane && Math.abs(angleDiff(pod.angle, tug.angle)) < 0.1) {
        world.pods.splice(i, 1);
        world.hold += 1;
        world.score += RULES.podScore;
        const at = posOf(pod.lane, pod.angle);
        popup(at.x, at.y - 18, '+' + RULES.podScore, '#ffc53d');
        burst(at.x, at.y, '#ffc53d', 8, 90);
        world.events.push({ type: 'pickup', x: at.x, y: at.y });
      }
    }

    // Rocks: dash smashes them, anything else costs a life.
    const dashing = tug.dashTime > 0;
    for (let i = world.rocks.length - 1; i >= 0; i--) {
      const rock = world.rocks[i];
      if (rock.lane !== tug.lane) continue;
      if (Math.abs(angleDiff(rock.angle, tug.angle)) > 0.13) continue;
      const at = posOf(rock.lane, rock.angle);
      world.rocks.splice(i, 1);
      if (dashing) {
        world.score += TUG.dashScore;
        popup(at.x, at.y - 18, '+' + TUG.dashScore + ' SMASH', '#ff9d5c');
        burst(at.x, at.y, '#ff9d5c', 30, 170);
        world.events.push({ type: 'smash', x: at.x, y: at.y });
      } else if (tug.invulnerable <= 0) {
        world.lives -= 1;
        world.combo = 0;
        tug.invulnerable = RULES.invulnerableAfterHit;
        burst(at.x, at.y, '#ff5d5d', 36, 190);
        world.events.push({ type: 'crash', x: at.x, y: at.y, lives: world.lives });
        if (world.lives <= 0) {
          world.events.push({ type: 'gameover', score: world.score });
        }
      }
    }

    ageFx(dt);
  };

  // Particles and popups age out, even after the run ends.
  function ageFx(dt) {
    for (let i = world.particles.length - 1; i >= 0; i--) {
      const p = world.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 1.6 * dt;
      p.vy *= 1 - 1.6 * dt;
      if (p.life <= 0) world.particles.splice(i, 1);
    }
    for (let i = world.popups.length - 1; i >= 0; i--) {
      const p = world.popups[i];
      p.life -= dt;
      p.y -= 26 * dt;
      if (p.life <= 0) world.popups.splice(i, 1);
    }
  }

  // Radius for a fractional lane position, easing between rings.
  function laneRadius(laneFloat) {
    const lanes = PLANET.lanes;
    const lo = Math.max(0, Math.min(lanes.length - 1, Math.floor(laneFloat)));
    const hi = Math.min(lanes.length - 1, lo + 1);
    const f = laneFloat - lo;
    return lanes[lo] + (lanes[hi] - lanes[lo]) * f;
  }

  world.tugPosition = function tugPosition() {
    return {
      x: PLANET.x + Math.cos(world.tug.angle) * world.tug.radius,
      y: PLANET.y + Math.sin(world.tug.angle) * world.tug.radius,
    };
  };

  // Where the tug is, as a fractional lane (for the renderer).
  world.tugLaneFloat = function tugLaneFloat() {
    return world.tug.laneFloat;
  };

  world.reset = function reset() {
    world.pods.length = 0;
    world.rocks.length = 0;
    world.particles.length = 0;
    world.popups.length = 0;
    world.events.length = 0;
    world.score = 0;
    world.hold = 0;
    world.combo = 0;
    world.lives = RULES.lives;
    world.wave = 1;
    world.deliveries = 0;
    world.time = 0;
    world.podTimer = 1.2;
    world.rockTimer = 0.8;
    const t = world.tug;
    t.lane = 1;
    t.laneFloat = 1;
    t.angle = Math.PI / 2;
    t.radius = PLANET.lanes[1];
    t.dashTime = 0;
    t.dashCooldown = 0;
    t.invulnerable = 0;
    t.squash = 0;
  };

  return world;
}
