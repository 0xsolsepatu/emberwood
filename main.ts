// Emberwood — main.ts: the hand-in program. It copies game/ and
// screenshots/ from this repository into the output directory and writes
// /output/dossier.json with the kit's buildDossier, byte for byte what
// the scorer rebuilds. Outside the grader, MAKEFUN_OUTPUT_DIR stands in
// for /output. Node 22, standard library only, no build step.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const root = new URL('.', import.meta.url).pathname;

function copyTree(name) {
  const src = join(root, name);
  if (!existsSync(src)) throw new Error('missing ' + name + '/ in repository');
  cpSync(src, join(outDir, name), { recursive: true });
}

mkdirSync(outDir, { recursive: true });
// Start clean so a stale file from an earlier run can never leak in.
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}
copyTree('game');
copyTree('screenshots');
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log('wrote ' + outDir + '/dossier.json (' + dossier.length + ' bytes)');
