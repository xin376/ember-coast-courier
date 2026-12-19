// Ember Coast Courier — Node 22 submission hand-in program (standard library only).
// Copies game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output inside the grader)
// and emits canonical dossier.json via the unmodified vendored makefun-game.ts library.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_ROOT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAX_DOSSIER_BYTES = 1_572_864;

const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: {
    max: 4,
    max_bytes: 262_144,
  },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

function copyDirectoryIfPresent(srcDir: string, dstDir: string, required: boolean): void {
  if (!existsSync(srcDir)) {
    if (required) {
      throw new Error(`Required directory missing: ${srcDir}`);
    }
    mkdirSync(dstDir, { recursive: true });
    return;
  }
  cpSync(srcDir, dstDir, { recursive: true });
}

function handInEntry(): void {
  mkdirSync(OUTPUT_ROOT, { recursive: true });
  copyDirectoryIfPresent(join(REPO_ROOT, 'game'), join(OUTPUT_ROOT, 'game'), true);
  copyDirectoryIfPresent(join(REPO_ROOT, 'screenshots'), join(OUTPUT_ROOT, 'screenshots'), true);

  let dossierBytes: Uint8Array;
  try {
    dossierBytes = buildDossier(OUTPUT_ROOT, SCORER_CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier validation failed (${err.limit ?? 'input'}): ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }

  if (dossierBytes.byteLength > MAX_DOSSIER_BYTES) {
    console.error(`dossier.json is ${dossierBytes.byteLength} bytes, above the ${MAX_DOSSIER_BYTES} byte cap`);
    process.exitCode = 1;
    return;
  }

  const dossierPath = join(OUTPUT_ROOT, 'dossier.json');
  writeFileSync(dossierPath, dossierBytes);
  console.log(`Ember Coast Courier staged at ${OUTPUT_ROOT} (dossier.json: ${dossierBytes.byteLength} bytes)`);
}

handInEntry();
