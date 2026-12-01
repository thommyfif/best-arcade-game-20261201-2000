// STARLIGHT SALVAGE — rendering.
//
// Every pixel is drawn in code: a gradient night sky, a three-layer
// parallax starfield, a ringed teal planet with a glowing atmosphere, neon
// orbit lanes, a mothership gate, amber cargo pods, craggy rocks, and the
// little salvage tug itself. The camera is a fixed frame with a trauma
// shake offset; nothing here moves a body, only the view.

import { WORLD, PLANET, PALETTE, GATE_ANGLE, TUG } from './config.js';
import { makeRng } from './random.js';

const TAU = Math.PI * 2;

// Stars are seeded once per page load so the sky is stable within a run.
const skyRng = makeRng(20261201);
const STARS = [];
for (let layer = 0; layer < 3; layer++) {
  const stars = [];
  const count = [70, 46, 26][layer];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: skyRng() * WORLD.width,
      y: skyRng() * WORLD.height,
      r: 0.5 + skyRng() * (1.1 + layer * 0.5),
      tw: skyRng() * TAU,
    });
  }
  STARS.push(stars);
}

// A few soft nebula blobs, fixed positions, drawn under the stars.
const NEBULAE = [
  { x: 830, y: 90, r: 150, color: 'rgba(122, 92, 255, 0.10)' },
  { x: 120, y: 470, r: 130, color: 'rgba(55, 224, 200, 0.07)' },
  { x: 700, y: 460, r: 110, color: 'rgba(255, 122, 60, 0.06)' },
];

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  for (const neb of NEBULAE) {
    const ng = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
    ng.addColorStop(0, neb.color);
    ng.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ng;
    ctx.fillRect(neb.x - neb.r, neb.y - neb.r, neb.r * 2, neb.r * 2);
  }

  for (let layer = 0; layer < STARS.length; layer++) {
    const drift = time * (1.5 + layer * 1.5);
    for (const s of STARS[layer]) {
      const x = ((s.x - drift) % WORLD.width + WORLD.width) % WORLD.width;
      const alpha = 0.45 + 0.4 * Math.sin(time * 1.4 + s.tw);
      ctx.globalAlpha = Math.max(0.1, alpha) * (0.5 + layer * 0.25);
      ctx.fillStyle = PALETTE.star;
      circle(ctx, x, s.y, s.r);
    }
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, time) {
  const { x, y, radius } = PLANET;

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, radius * 0.85, x, y, radius * 1.55);
  glow.addColorStop(0, 'rgba(55, 224, 200, 0.28)');
  glow.addColorStop(1, 'rgba(55, 224, 200, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius * 1.6, y - radius * 1.6, radius * 3.2, radius * 3.2);

  // The ring system, drawn behind the planet's front edge.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.42);
  ctx.strokeStyle = PALETTE.ring;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.75, radius * 0.42, 0, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.95, radius * 0.5, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;

  // The body: teal seas over a deep gradient, with a terminator shadow.
  const body = ctx.createRadialGradient(x - radius * 0.4, y - radius * 0.45, radius * 0.1, x, y, radius);
  body.addColorStop(0, '#2fa8a0');
  body.addColorStop(0.55, PALETTE.planetSea);
  body.addColorStop(1, PALETTE.planetDeep);
  ctx.fillStyle = body;
  circle(ctx, x, y, radius);

  // Craters and cloud swirls, fixed so the planet reads as a place.
  ctx.fillStyle = 'rgba(6, 32, 48, 0.35)';
  circle(ctx, x - 38, y + 18, 16);
  circle(ctx, x + 30, y - 34, 11);
  circle(ctx, x + 52, y + 42, 8);
  circle(ctx, x - 8, y + 58, 6);
  ctx.strokeStyle = 'rgba(190, 245, 235, 0.35)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x - 10, y - 12, 34, 0.4, 2.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 14, y + 26, 22, 2.6, 4.4);
  ctx.stroke();

  // Night side: a soft dark crescent on the lower right.
  ctx.fillStyle = 'rgba(2, 4, 14, 0.42)';
  ctx.beginPath();
  ctx.arc(x, y, radius, -0.3, Math.PI * 0.85);
  ctx.arc(x - radius * 0.28, y - radius * 0.1, radius * 0.92, Math.PI * 0.85, -0.3, true);
  ctx.fill();

  // Rim light on the sun side.
  ctx.strokeStyle = 'rgba(120, 255, 230, 0.7)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, radius - 1, Math.PI * 0.75, Math.PI * 1.55);
  ctx.stroke();
}

function drawLanes(ctx, activeLane) {
  for (let i = 0; i < PLANET.lanes.length; i++) {
    ctx.beginPath();
    ctx.arc(PLANET.x, PLANET.y, PLANET.lanes[i], 0, TAU);
    if (i === activeLane) {
      ctx.strokeStyle = PALETTE.laneActive;
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
    } else {
      ctx.strokeStyle = PALETTE.lane;
      ctx.lineWidth = 1;
      ctx.setLineDash([]);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawGate(ctx, time) {
  const r = PLANET.lanes[PLANET.lanes.length - 1];
  const x = PLANET.x + Math.cos(GATE_ANGLE) * r;
  const y = PLANET.y + Math.sin(GATE_ANGLE) * r;
  const blink = 0.6 + 0.4 * Math.sin(time * 4);

  // Dock arc on the outer lane.
  ctx.strokeStyle = PALETTE.gate;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(PLANET.x, PLANET.y, r, GATE_ANGLE - 0.14, GATE_ANGLE + 0.14);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // The station: a small hull with an antenna and a blinking beacon.
  // The antenna points up, away from the planet, and the label sits
  // BELOW the station: at the top of the orbit there is no room above.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(GATE_ANGLE + Math.PI / 2);
  ctx.fillStyle = '#dfe8ff';
  ctx.fillRect(-16, -7, 32, 14);
  ctx.fillStyle = PALETTE.gateDark;
  ctx.fillRect(-16, 7, 32, 4);
  ctx.fillStyle = '#9fb0d8';
  ctx.fillRect(-2, -15, 4, 8);
  ctx.fillStyle = `rgba(125, 255, 212, ${blink})`;
  circle(ctx, 0, -17, 3.5);
  ctx.restore();

  ctx.fillStyle = PALETTE.gate;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MOTHERSHIP GATE', x, y + 34);
}

function drawPod(ctx, pod) {
  const r = PLANET.lanes[pod.lane];
  const x = PLANET.x + Math.cos(pod.angle) * r;
  const y = PLANET.y + Math.sin(pod.angle) * r;
  const pulse = 1 + 0.14 * Math.sin(pod.pulse);

  const glow = ctx.createRadialGradient(x, y, 0, x, y, 26);
  glow.addColorStop(0, 'rgba(255, 197, 61, 0.5)');
  glow.addColorStop(1, 'rgba(255, 197, 61, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 26, y - 26, 52, 52);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(pod.pulse * 0.25);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = PALETTE.pod;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(10, 0);
  ctx.lineTo(0, 11);
  ctx.lineTo(-10, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.podCore;
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(5, 0);
  ctx.lineTo(0, 5);
  ctx.lineTo(-5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRock(ctx, rock) {
  const r = PLANET.lanes[rock.lane];
  const x = PLANET.x + Math.cos(rock.angle) * r;
  const y = PLANET.y + Math.sin(rock.angle) * r;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rock.rot);
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  rock.verts.forEach((v, i) => {
    const a = (i / rock.verts.length) * TAU;
    const rr = rock.size * v;
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  });
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  rock.verts.forEach((v, i) => {
    const a = (i / rock.verts.length) * TAU;
    const rr = rock.size * v * 0.82;
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  });
  ctx.closePath();
  ctx.fill();
  // A crater or two, so rocks are not flat blobs.
  ctx.fillStyle = 'rgba(40, 30, 22, 0.5)';
  circle(ctx, -rock.size * 0.25, rock.size * 0.1, rock.size * 0.18);
  circle(ctx, rock.size * 0.3, -rock.size * 0.2, rock.size * 0.12);
  ctx.restore();
}

function drawTug(ctx, world, time) {
  const tug = world.tug;
  const pos = world.tugPosition();
  const heading = tug.angle + Math.PI / 2; // tangent to the orbit
  const blink = tug.invulnerable > 0 && Math.floor(time * 14) % 2 === 0;
  if (blink) return; // invulnerability blink

  // Squash and stretch: wide on a lane change, long on a dash.
  const sq = tug.squash;
  const dashing = tug.dashTime > 0;
  const sx = 1 + sq * 0.25 + (dashing ? 0.3 : 0);
  const sy = 1 - sq * 0.2 - (dashing ? 0.15 : 0);

  // Engine flame, flickering, longer while dashing.
  const flame = (dashing ? 26 : 12) + Math.sin(time * 40) * 3;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(heading);
  ctx.scale(sx, sy);

  const fg = ctx.createLinearGradient(0, 14, 0, 14 + flame);
  fg.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
  fg.addColorStop(1, 'rgba(255, 90, 40, 0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-6, 13);
  ctx.lineTo(0, 13 + flame);
  ctx.lineTo(6, 13);
  ctx.closePath();
  ctx.fill();

  // Hull: a little arrow-shaped tug with a cargo claw at the nose.
  ctx.fillStyle = PALETTE.tugTrim;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(13, 10);
  ctx.lineTo(6, 14);
  ctx.lineTo(-6, 14);
  ctx.lineTo(-13, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.tugHull;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(9, 8);
  ctx.lineTo(0, 12);
  ctx.lineTo(-9, 8);
  ctx.closePath();
  ctx.fill();
  // Cockpit glass.
  ctx.fillStyle = PALETTE.tugGlass;
  circle(ctx, 0, -4, 4.5);
  // Claw prongs at the nose.
  ctx.strokeStyle = PALETTE.tugTrim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-4, -18);
  ctx.lineTo(-8, -25);
  ctx.moveTo(4, -18);
  ctx.lineTo(8, -25);
  ctx.stroke();
  ctx.restore();

  // Dash cooldown ring under the tug.
  if (tug.dashCooldown > 0) {
    const frac = 1 - tug.dashCooldown / TUG.dashCooldown;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 26, -Math.PI / 2, -Math.PI / 2 + TAU * frac);
    ctx.stroke();
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    circle(ctx, p.x, p.y, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawPopups(ctx, world) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (const p of world.popups) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

// --- HUD -----------------------------------------------------------------

function drawHud(ctx, world, best, muted, reduceShake) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Score, top centre, big.
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(world.score), WORLD.width / 2, 44);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('S C O R E', WORLD.width / 2, 62);

  // Lives, top left corner: hearts.
  ctx.textAlign = 'left';
  for (let i = 0; i < 3; i++) {
    const x = 24 + i * 30;
    const y = 30;
    ctx.fillStyle = i < world.lives ? PALETTE.heart : 'rgba(255,255,255,0.18)';
    drawHeart(ctx, x, y, 9);
  }
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('HULL', 24, 52);

  // Wave, top right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('WAVE ' + world.wave, WORLD.width - 24, 40);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('BEST ' + best, WORLD.width - 24, 58);

  // Cargo in the hold, under the score.
  if (world.hold > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.pod;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('CARGO ' + '◆'.repeat(Math.min(world.hold, 8)) + '  →  FLY TO THE GATE', WORLD.width / 2, 84);
  }

  // Combo, when it matters.
  if (world.combo >= 2) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dffd4';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('COMBO x' + (world.combo + 1), WORLD.width / 2, 106);
  }

  // Dash hint, bottom centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(238, 244, 255, 0.55)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('↑ ↓ switch lane   •   SPACE dash-smash   •   M mute', WORLD.width / 2, WORLD.height - 14);

  // Toggles, bottom left, drawn as small text buttons (hit-tested by main).
  ctx.textAlign = 'left';
  ctx.fillStyle = muted ? PALETTE.danger : PALETTE.hudDim;
  ctx.fillText(muted ? 'SOUND OFF [M]' : 'SOUND ON [M]', 16, WORLD.height - 14);
  ctx.fillStyle = reduceShake ? PALETTE.danger : PALETTE.hudDim;
  ctx.fillText(reduceShake ? 'CALM MODE [R]' : 'SHAKE ON [R]', 150, WORLD.height - 14);
}

function drawHeart(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.3, y, x - s * 0.7, y - s, x, y - s * 0.3);
  ctx.bezierCurveTo(x + s * 0.7, y - s, x + s * 1.3, y, x, y + s * 0.9);
  ctx.fill();
}

// --- screens --------------------------------------------------------------

function drawTitle(ctx, world, best, time) {
  // Dim the orbit behind the title.
  ctx.fillStyle = 'rgba(4, 5, 13, 0.55)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('STARLIGHT', WORLD.width / 2, 168);
  ctx.fillStyle = PALETTE.planetGlow;
  ctx.fillText('SALVAGE', WORLD.width / 2, 228);

  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Catch the cargo. Dodge the rocks. Deliver at the gate.', WORLD.width / 2, 268);

  ctx.fillStyle = PALETTE.hud;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('↑ / ↓  or  W / S  — switch orbit lane', WORLD.width / 2, 316);
  ctx.fillText('SPACE — dash and smash rocks', WORLD.width / 2, 340);
  ctx.fillText('Tap top / bottom half on touch screens', WORLD.width / 2, 364);

  const pulse = 0.65 + 0.35 * Math.sin(time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.pod;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('PRESS SPACE OR TAP TO LAUNCH', WORLD.width / 2, 420);
  ctx.globalAlpha = 1;

  if (best > 0) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('BEST SCORE  ' + best, WORLD.width / 2, 456);
  }
}

function drawGameOver(ctx, world, best, isNewBest) {
  ctx.fillStyle = 'rgba(10, 2, 6, 0.62)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('SIGNAL LOST', WORLD.width / 2, 168);

  ctx.fillStyle = PALETTE.hud;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('The Kestrel broke apart on the rocks.', WORLD.width / 2, 206);

  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(String(world.score), WORLD.width / 2, 282);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('F I N A L   S C O R E', WORLD.width / 2, 304);

  ctx.fillStyle = isNewBest ? PALETTE.pod : PALETTE.hudDim;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(isNewBest ? '★ NEW BEST SCORE ★' : 'BEST  ' + best, WORLD.width / 2, 344);

  ctx.fillStyle = PALETTE.hud;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Waves cleared: ' + (world.wave - 1) + '   •   Deliveries: ' + world.deliveries, WORLD.width / 2, 384);

  const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 300);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.pod;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('PRESS SPACE OR TAP TO FLY AGAIN', WORLD.width / 2, 440);
  ctx.globalAlpha = 1;
}

// --- the frame -------------------------------------------------------------

// Draw one frame. `view` carries the camera: {zoom, x, y} for the shot
// presets; normal play uses zoom 1 centred on the world.
export function render(ctx, world, view) {
  const time = world.time;
  ctx.save();
  ctx.clearRect(0, 0, WORLD.width, WORLD.height);

  // Camera: trauma shake first, then the shot zoom.
  const t = view.trauma * view.trauma;
  const shx = (Math.sin(time * 47.3) + Math.sin(time * 23.7)) * 7 * t;
  const shy = (Math.cos(time * 39.1) + Math.sin(time * 29.3)) * 7 * t;
  ctx.translate(WORLD.width / 2 + shx, WORLD.height / 2 + shy);
  ctx.scale(view.zoom, view.zoom);
  ctx.translate(-view.x, -view.y);

  drawSky(ctx, time);
  drawPlanet(ctx, time);
  drawLanes(ctx, world.tug.lane);
  drawGate(ctx, time);
  for (const pod of world.pods) drawPod(ctx, pod);
  for (const rock of world.rocks) drawRock(ctx, rock);
  drawTug(ctx, world, time);
  drawParticles(ctx, world);
  drawPopups(ctx, world);
  ctx.restore();

  // Hit flash, drawn unshaken over the whole frame.
  if (view.flash > 0) {
    ctx.fillStyle = `rgba(255, 70, 70, ${view.flash * 0.28})`;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  }

  // A soft vignette so the HUD reads over the sky.
  const vg = ctx.createRadialGradient(480, 270, 240, 480, 270, 620);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
}

export { drawHud, drawTitle, drawGameOver };
