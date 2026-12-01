# STARLIGHT SALVAGE

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/thommyfif/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/thommyfif/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An original arcade game for the [make.fun bounty "Make the best arcade game"](https://make.fun/bounty/best-arcade-game-20261201-2000).

## The game

You fly the salvage tug *Kestrel* around a ringed planet. Cargo pods drift
on the orbit lanes — catch them, then fly through the mothership gate at
the top of the orbit to deliver them. Rocks share the lanes; a rock costs
one of three hull hearts unless you dash straight through it and smash it
apart. Every four deliveries the orbit gets faster and busier.

- **Score** — shown at the top, centre. Pods are worth 10 on pickup;
  delivering a full hold pays 50 per pod, times a combo that grows with
  consecutive deliveries.
- **Lives** — three hull hearts, top left.
- **Wave** — top right, next to the best score.
- **Game over** — shows the final score, the best score, and how many
  waves and deliveries the run reached.

## How to play

| Action | Keyboard | Touch / mouse |
| --- | --- | --- |
| Switch orbit lane | ↑ / ↓ or W / S | Tap the top or bottom half of the screen |
| Dash (smashes rocks) | Space | Tap while playing — Space also starts |
| Start / restart | Space or Enter | Tap anywhere |
| Pause | P | — |
| Mute / calm mode | M / R | — |

## Running it

No build step, no network: every file the game needs is under `game/`.

```
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser.

Deterministic screenshots: `game/index.html?shot=title|play|char-closeup|hero-effect&seed=0`
with an optional `&prewarm=N` (frames of simulation before the first paint).

## Verified

- 8-point browser play-test, headless Chromium: load with no console
  errors, start screen, Space/tap start, input moves the tug, score
  increases, game over triggers, restart is fresh with the best score
  persisting, and the 375×667 phone viewport fits with no scroll.
- Four deterministic screenshots (1280×720) re-shot after two rounds of
  visual self-review against the nine-axis rubric.

## Files

- `game/index.html` — the page; the world is 960×540 and letterboxes.
- `game/src/config.js` — tuning numbers and the palette.
- `game/src/random.js` — the seeded random stream (deterministic replays).
- `game/src/input.js` — keyboard + pointer, one verb set for every device.
- `game/src/audio.js` — synthesized WebAudio effects, no audio files.
- `game/src/world.js` — the tug, pods, rocks, particles, scoring, waves.
- `game/src/render.js` — every pixel, drawn in code.
- `game/src/shots.js` — the deterministic `?shot=` presets.
- `game/src/main.js` — states, the fixed-timestep loop, and the juice.
- `main.ts` — the hand-in: copies `game/` + `screenshots/` and writes `dossier.json`.
- `vendor/makefun-game.ts` — make.fun's dossier library, the kit's copy.

## License

MIT. All art, sound and names are original, drawn and synthesized in code.
