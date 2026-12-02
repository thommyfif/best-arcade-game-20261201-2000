// STARLIGHT SALVAGE — the hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json there with make.fun's own library
// (vendor/makefun-game.ts, the kit's copy, unchanged). Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output, so a local check is:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program is deliberately small: it moves files and calls one library
// function, so the dossier the grader rebuilds from the same library is
// byte for byte the one written here.

import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : '/output';

const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

// Start clean so a stale file from an earlier run can never ride along.
// Clear only the entries inside the output dir — the grader mounts /output
// as a root-owned mount point the program cannot remove, rename or chmod,
// so never remove the directory itself.
mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}
cpSync(gameDir, join(outDir, 'game'), { recursive: true });
cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

// Caps from this bounty's gate: text 160 KiB, 4 screenshots at 256 KiB,
// game/ at most 993 entries and 48 MiB, paths at most 1000 bytes.
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
const gameCount = readdirSync(join(outDir, 'game'), { recursive: true }).length;
const shotCount = readdirSync(join(outDir, 'screenshots')).length;
console.log(`wrote ${join(outDir, 'dossier.json')} (${dossier.length} bytes; ${gameCount} game entries, ${shotCount} screenshots)`);
