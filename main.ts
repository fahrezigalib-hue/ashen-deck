// ASHEN DECK: Three Wardens — make.fun entry hand-in (Node 22+, standard library only).
//
// The playable game is the static site in game/ (open game/index.html in a desktop
// browser; it runs fully offline, no libraries, no network requests). This program
// copies game/ and screenshots/ next to itself into the output directory
// (/output in the grader, or $MAKEFUN_OUTPUT_DIR locally) and writes dossier.json
// there with the vendored make.fun library, under the bounty's caps.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The bounty's scorer caps: dossier text budget, at most 4 screenshots of 256 KiB,
// and the game/ tree limits that keep /output inside its own entry cap.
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
  writeFileSync(join(out, 'dossier.json'), dossier);
  const bytes = Buffer.byteLength(dossier);
  console.log(`ASHEN DECK handed in: game/ + screenshots/ copied to ${out}, ` +
              `dossier.json written (${bytes} bytes, images embedded).`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: dossier refused: ${err.message}`);
  process.exitCode = 1;
}
