// SONAR DEPTH — a blind-trench fishing game where the water is too dark to see a single
// fish. You lower a glowing lure on a winch into a 240-metre trench, fire sonar pings,
// and read the fading echoes: each ring that crosses a fish paints its silhouette and
// name for a few seconds before the dark takes it back. Strike while an echo still
// burns near the lure, then reel against tension surges — hold through a surge and
// the line snaps. Deeper bands hide rarer, pricier species, so every metre of line
// you pay out is a wager. Entry hand-in (Node 22, standard library only): copies the
// static game/ folder and screenshots/ beside this file into the output directory
// (MAKEFUN_OUTPUT_DIR, default /output) and writes dossier.json with the vendored
// make.fun library, under the same caps the starter kit ships.
// Play it locally by serving game/ with any static server, e.g.
//   python3 -m http.server 8080 --directory game   →   http://localhost:8080
// and hand it in outside the grader with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Scorer caps, identical to the kit starter: dossier text budget, at most four
// screenshots of at most 256 KiB each, and the game/ tree limits.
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
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('SONAR DEPTH handed in: game/, screenshots/ and dossier.json written to', out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('SONAR DEPTH hand-in refused:', err.message);
  process.exitCode = 1;
}
