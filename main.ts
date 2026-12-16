// main.ts — Velvet Shadow's hand-in program for the make.fun stealth bounty.
// It copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with the kit's buildDossier. The output
// directory is used exactly as handed over: created if missing, never
// deleted or emptied, so it works the same in the grader's /output (owned
// by another user) and in a local folder. Two runs write identical bytes.

import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function listFiles(root: string): string[] {
  const found: string[] = [];
  const walk = (dir: string) => {
    const entries = readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) found.push(relative(root, full));
    }
  };
  walk(root);
  return found;
}

function copyTree(sourceRoot: string, targetRoot: string): number {
  let copied = 0;
  for (const rel of listFiles(sourceRoot)) {
    const target = join(targetRoot, rel);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(sourceRoot, rel), target);
    copied += 1;
  }
  return copied;
}

function screenshotNames(): string[] {
  return readdirSync(join(repoDir, 'screenshots'))
    .filter((name) => /\.(png|jpe?g)$/i.test(name) && !name.startsWith('.'))
    .sort();
}

function runCheck(): void {
  const problems: string[] = [];
  if (!existsSync(join(repoDir, 'game', 'index.html'))) problems.push('game/index.html is missing');
  const shots = screenshotNames();
  if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images, want 3 or 4`);
  for (const name of shots) {
    const size = statSync(join(repoDir, 'screenshots', name)).size;
    if (size > 256 * 1024) problems.push(`screenshots/${name} is ${size} bytes, over the 256 KiB cap`);
  }
  // Building the dossier from the repository proves the game tree is readable
  // and inside every cap before anything is copied anywhere.
  const dossier = buildDossier(repoDir, DOSSIER_CAPS);
  if (problems.length > 0) {
    for (const problem of problems) console.error('check failed: ' + problem);
    process.exit(1);
  }
  console.log(`check ok: Velvet Shadow, ${listFiles(join(repoDir, 'game')).length} game files, ${shots.length} screenshots, dossier ${dossier.length} bytes`);
}

function runSummary(): void {
  const gameFiles = listFiles(join(repoDir, 'game'));
  let gameBytes = 0;
  for (const rel of gameFiles) gameBytes += statSync(join(repoDir, 'game', rel)).size;
  const shots = screenshotNames();
  console.log('Velvet Shadow — a moonlit stealth game in five nights');
  console.log(`game/: ${gameFiles.length} files, ${gameBytes} bytes (static, no network, no build step)`);
  console.log(`screenshots/: ${shots.join(', ')}`);
  console.log('play: node serve.ts, then open the printed address in desktop Chrome');
}

function handIn(): void {
  mkdirSync(outputDir, { recursive: true });
  const gameCount = copyTree(join(repoDir, 'game'), join(outputDir, 'game'));
  const shotCount = copyTree(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'));
  const dossier = buildDossier(outputDir, DOSSIER_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`handed in Velvet Shadow: ${gameCount} game files, ${shotCount} screenshots, dossier.json ${dossier.length} bytes -> ${outputDir}`);
}

const mode = process.argv[2];
if (mode === '--check') runCheck();
else if (mode === '--summary') runSummary();
else if (mode === undefined) handIn();
else {
  console.error(`unknown mode ${mode}; use --check, --summary, or no argument to hand in`);
  process.exit(2);
}
