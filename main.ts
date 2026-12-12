// main.ts — hands the game in (Node 22, standard library only, no network).
// Copies game/ (static files; game/index.html plays offline in desktop Chrome) and
// screenshots/ (3-4 real renders, first by name is the cover) to the output directory,
// then writes dossier.json with buildDossier from the vendored make.fun game library,
// unchanged, so the gate's rebuild matches byte for byte.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: only text_max_bytes shapes the dossier bytes; the rest refuse early
// what the scorer would refuse (screenshots, game/ file count, size and path length).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  // Verify after write: the bytes on disk are the bytes buildDossier produced.
  const onDisk = readFileSync(dossierPath);
  if (!onDisk.equals(Buffer.from(dossier))) {
    console.error('main.ts: dossier.json on disk differs from buildDossier output');
    process.exitCode = 1;
  } else {
    console.log(`main.ts: handed in game/, screenshots/ and dossier.json (${statSync(dossierPath).size} bytes) to ${out}`);
  }
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: buildDossier refuses this entry: ${err.message}`);
  process.exitCode = 1;
}
