// Tagcheck's hand-in program (Node 22, standard library only, no network).
//
// The site itself is the static app/ folder: index.html, css/ledger.css, the ES modules under js/ and the checked
// deals in data/deals.js. This program copies app/ and screenshots/ to the output directory and writes dossier.json
// there with the kit's unchanged library, vendor/makefun-frontend.ts. It reads nothing but this repository's files
// and writes the same bytes on every run.
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts      (the grader writes to /output)

import { cpSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const repository = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps, as the kit's rules give them.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};

const SCREENSHOT = /^[A-Za-z0-9_][A-Za-z0-9._-]*\.(png|jpe?g)$/;

// Copy one of the repository's folders into the output directory, replacing whatever an earlier run left there.
function handIn(folder: string, keep: (name: string) => boolean = () => true): number {
  const from = join(repository, folder);
  const to = join(outputDir, folder);
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  let copied = 0;
  for (const name of readdirSync(from).sort()) {
    if (!keep(name)) continue;
    cpSync(join(from, name), join(to, name), { recursive: true });
    copied += 1;
  }
  return copied;
}

mkdirSync(outputDir, { recursive: true });
handIn('app');
const shots = handIn('screenshots', (name) => SCREENSHOT.test(name) && statSync(join(repository, 'screenshots', name)).isFile());
if (shots < 3 || shots > CAPS.screenshots.max) {
  throw new Error(`screenshots/ must hold 3 or 4 PNG or JPEG files, found ${shots}`);
}
writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, CAPS));
