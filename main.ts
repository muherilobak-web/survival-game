// main.ts — Pintu masuk entri Pulau Bara: menyalin game/ dan screenshots/ ke direktori
// output, lalu menulis dossier.json memakai fungsi pembangun dossier dari pustaka vendor.
// Dijalankan dengan Node 22+: `node main.ts` (tanpa flag, tanpa build, tanpa install).

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const workDir = resolve(import.meta.dirname);
const outDir = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : join(workDir, 'output');

// Output dibuat dari nol supaya tidak ada berkas lama yang tertinggal.
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

cpSync(join(workDir, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(workDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`dossier.json ditulis: ${dossier.length} byte di ${outDir}`);
