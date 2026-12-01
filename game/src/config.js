// STARLIGHT SALVAGE — configuration.
// One place for every number the game tunes by. All art is drawn in code;
// the palette below is the whole visual system: deep indigo night, a teal
// ringed planet, amber cargo, red rock. Nothing here is read from the
// network and nothing here changes at run time.

export const WORLD = {
  width: 960,
  height: 540,
};

// The planet the tug orbits. Its centre and radius anchor every lane.
export const PLANET = {
  x: 300,
  y: 270,
  radius: 108,
  // Four orbit lanes, innermost first. The tug, the pods and the rocks all
  // live on one of these rings.
  lanes: [152, 186, 220, 254],
};

// The mothership gate sits at the top of the orbit (angle -PI/2). Flying
// past it with cargo in the hold delivers the load.
export const GATE_ANGLE = -Math.PI / 2;

export const TUG = {
  // Radians per second around the planet at wave 1.
  baseSpeed: 0.62,
  speedPerWave: 0.055,
  // How fast the tug slides between lanes, in lane units per second.
  laneSlide: 7,
  // Dash: a short burst that also smashes rocks.
  dashTime: 0.38,
  dashMultiplier: 2.6,
  dashCooldown: 1.6,
  dashScore: 25,
};

export const RULES = {
  lives: 3,
  invulnerableAfterHit: 1.4, // seconds of blinking safety
  podScore: 10,
  deliveryPerPod: 50,
  maxCombo: 5,
  // A new wave every N deliveries; each wave is faster and busier.
  deliveriesPerWave: 4,
  // Spawning, in seconds between spawns at wave 1 (shrinks per wave).
  podEvery: 1.7,
  rockEvery: 1.5,
  rockEveryMin: 0.55,
  // Rocks drift against the tug's travel, slowly.
  rockDrift: -0.05,
  podDrift: 0.01,
  maxRocks: 14,
  maxPods: 8,
};

export const SCORE = {
  bestKey: 'starlight-salvage-best',
};

// Palette roles. One hue family per thing, so the frame reads at a glance.
export const PALETTE = {
  skyTop: '#0d1338',
  skyBottom: '#04050d',
  star: '#dfe8ff',
  planetSea: '#1b6f7a',
  planetDeep: '#0e3a52',
  planetGlow: '#37e0c8',
  ring: '#8a7cff',
  lane: 'rgba(150, 170, 255, 0.16)',
  laneActive: 'rgba(120, 230, 210, 0.55)',
  tugHull: '#ffe9a8',
  tugTrim: '#ff7a3c',
  tugGlass: '#bff6ff',
  pod: '#ffc53d',
  podCore: '#fff3c4',
  rock: '#8d7d6b',
  rockDark: '#5d4f42',
  gate: '#7dffd4',
  gateDark: '#0f8f6d',
  hud: '#eef4ff',
  hudDim: '#9fb0d8',
  danger: '#ff5d5d',
  heart: '#ff6b81',
};

// Game-feel tiers (see game-feel skill): small / medium / large.
export const FEEL = {
  pickup: { trauma: 0.12, particles: 8 },
  deliver: { trauma: 0.3, hitStop: 0.05, particles: 26 },
  smash: { trauma: 0.55, hitStop: 0.09, particles: 30 },
  crash: { trauma: 0.9, hitStop: 0.13, particles: 36 },
  lane: { trauma: 0.05, particles: 0 },
};
