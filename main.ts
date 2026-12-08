// Ember Derby — the entrypoint for this entry (Node 22, standard library
// only). The game is this directory's game/ folder: plain static files a
// desktop browser loads offline (game/index.html and its ES modules, no
// library and no network request). This program hands it in: it copies
// game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. The game itself is an original 5 v 5 arcade soccer
// match: Ember FC against Azure FC, two minutes on the clock, goals,
// a scoreboard and a full-time result. Its four screenshots (kick-off,
// open play, a goal, full time) are staged renders of the game's own
// code, taken with ?shot=start|play|goal|end&seed=1.
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps, from the competition's gate: the dossier text is
// capped at 160 KiB; at most 4 screenshots of at most 256 KiB each; game/
// holds at most 993 files and directories and 48 MiB in all, every path
// at most 1000 bytes.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exit(1);
  }
  throw err;
}

// A short human-readable summary of what was handed in. Stdout only —
// nothing here changes the bytes in /output, so two runs write the same
// dossier.
const gameEntries = readdirSync(join(out, 'game'), { recursive: true }).filter((e) => typeof e === 'string');
const shots = readdirSync(join(out, 'screenshots'))
  .filter((name) => !name.startsWith('.'))
  .sort()
  .map((name) => `${name} (${lstatSync(join(out, 'screenshots', name)).size.toLocaleString('en-US')} bytes)`);
console.log(`Ember Derby: ${gameEntries.length} game entries, ${shots.length} screenshots -> ${out}`);
for (const shot of shots) console.log(`  screenshot: ${shot}`);
