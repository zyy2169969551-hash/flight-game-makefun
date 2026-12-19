// Aurora Skies — Ring Runner entrypoint.
// Copies the playable game and its screenshots into the output folder,
// sanity-checks the flight course baked into the page, then writes the
// dossier the scorer reads.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyInto(sourceName: string): void {
  const from = join(rootDir, sourceName);
  if (!existsSync(from)) {
    throw new Error(`Aurora Skies: missing ${sourceName}/ beside main.ts`);
  }
  cpSync(from, join(outputDir, sourceName), { recursive: true });
}

// The game must be self-contained: one page, no network references,
// three missions and three aircraft defined inline.
function checkFlightPage(): void {
  const page = readFileSync(join(rootDir, 'game', 'index.html'), 'utf8');
  if (/https?:\/\//.test(page)) {
    throw new Error('Aurora Skies: game/index.html must not reference the network');
  }
  for (const marker of ['DAWN COAST', 'CANYON DUSK', 'AURORA NIGHT', 'KESTREL K-2', 'VIPER V-9', 'ALBATROSS A-7']) {
    if (!page.includes(marker)) {
      throw new Error(`Aurora Skies: game/index.html is missing ${marker}`);
    }
  }
  const shots = readdirSync(join(rootDir, 'screenshots')).filter((n) => /\.(png|jpe?g)$/i.test(n));
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`Aurora Skies: expected 3-4 screenshots, found ${shots.length}`);
  }
  console.log(`Aurora Skies: page checks passed (${page.length} bytes, ${shots.length} screenshots)`);
}

checkFlightPage();
mkdirSync(outputDir, { recursive: true });
copyInto('game');
copyInto('screenshots');

const limits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, limits);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log('Aurora Skies: dossier.json written to', outputDir);
} catch (error) {
  if (error instanceof DossierError) {
    console.error('Aurora Skies: dossier refused -', error.message);
  } else {
    console.error('Aurora Skies: unexpected failure -', error);
  }
  process.exitCode = 1;
}
