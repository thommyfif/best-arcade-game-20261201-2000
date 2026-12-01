// STARLIGHT SALVAGE — seeded random numbers.
//
// The game never calls Math.random for gameplay. Every roll goes through
// one mulberry32 stream created from a seed, so `?seed=0` replays the same
// orbit, the same rocks and the same pods, and the screenshot presets are
// deterministic. A fresh seed is picked once per run from the clock.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A small helper: pick an integer in [min, max] from a stream.
export function intIn(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick one element of an array. (Unused by the current build; kept for
// the spawner to grow into.)
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// A stable per-entity seed, so a rock's craggy shape never changes while it
// lives, even as the shared stream moves on.
export function subSeed(rng) {
  return Math.floor(rng() * 0xffffffff);
}
