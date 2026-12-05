// AETHER DRIFT — hand-in program for the make.fun competition
// "best-space-exploration-game-20261204-1200".
//
// What it does, in order:
//   1. copies game/ and screenshots/ from beside this file into the
//      output directory,
//   2. builds the entry's dossier from the copied tree with the kit's
//      buildDossier helper,
//   3. writes the dossier as dossier.json in the output directory.
//
// The output directory is MAKEFUN_OUTPUT_DIR, or /output when that
// variable is unset or blank (the grader runs with /output). Node 22,
// standard library only; run it as `node main.ts` with no flags.
//
// Exit codes: 0 when the dossier is written; 1 when the entry is
// refused, with every reason printed to stderr — the input's own
// problems first, then buildDossier's verdict when it refuses.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier, DossierError } from './vendor/makefun-game.ts';

/** The gate's caps for this competition (competition.yaml / RULES.txt). */
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} as const;

/** The output directory: MAKEFUN_OUTPUT_DIR, or /output when unset or blank. */
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR?.trim() ? process.env.MAKEFUN_OUTPUT_DIR : '/output');

/** The repository root: the directory this file lives in. */
const repoRoot = dirname(fileURLToPath(import.meta.url));

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const JPEG_MAGIC = [0xff, 0xd8, 0xff] as const;
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** Whether bytes start with a magic prefix. */
function startsWith(bytes: Uint8Array, magic: readonly number[]): boolean {
  return magic.every((b, i) => bytes[i] === b);
}

/**
 * Every problem the input has that the gate would refuse, collected at
 * once so a bad entry hears all of them instead of one at a time.
 * buildDossier stays the final word: anything this misses, it refuses.
 */
function inputProblems(): string[] {
  const problems: string[] = [];

  const gameDir = join(repoRoot, 'game');
  const gameStat = statSync(gameDir, { throwIfNoEntry: false });
  if (gameStat === undefined) {
    problems.push('game/ is missing: an entry hands in its game as a directory of static files');
  } else if (!gameStat.isDirectory()) {
    problems.push('game/ is not a directory: an entry hands in its game as a directory of static files');
  } else if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push("game/index.html is missing: the game's page belongs at the root of game/");
  }

  const shotsDir = join(repoRoot, 'screenshots');
  const shotsStat = statSync(shotsDir, { throwIfNoEntry: false });
  if (shotsStat === undefined) {
    problems.push('screenshots/ is missing: an entry hands in 3 or 4 renders of its game');
  } else if (!shotsStat.isDirectory()) {
    problems.push('screenshots/ is not a directory: an entry hands in 3 or 4 renders of its game');
  } else {
    const names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
    if (names.length === 0) {
      problems.push('screenshots/ holds no image: the first image by name is the cover');
    }
    if (names.length > CAPS.screenshots.max) {
      problems.push(`screenshots/ holds ${names.length} images, over the ${CAPS.screenshots.max} allowed`);
    }
    for (const name of names) {
      if (!IMAGE_NAME.test(name)) {
        problems.push(`screenshots/${name}: a name holds letters, digits and . _ - only, 1 to 128 characters, not starting with . or -`);
        continue;
      }
      const path = join(shotsDir, name);
      const size = statSync(path).size;
      if (size > CAPS.screenshots.max_bytes) {
        problems.push(`screenshots/${name} is ${size} bytes, over the ${CAPS.screenshots.max_bytes} allowed`);
      }
      const head = readFileSync(path).subarray(0, 8);
      if (!startsWith(head, PNG_MAGIC) && !startsWith(head, JPEG_MAGIC)) {
        problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }

  return problems;
}

/** Report every reason an entry is refused, then stop with code 1. */
function refuse(reasons: string[]): never {
  for (const reason of reasons) console.error(`rejected: ${reason}`);
  process.exit(1);
}

function main(): void {
  const problems = inputProblems();
  if (problems.length > 0) refuse(problems);

  mkdirSync(outputDir, { recursive: true });
  // Clear what an earlier run left, so nothing stale reaches the gate.
  rmSync(join(outputDir, 'game'), { recursive: true, force: true });
  rmSync(join(outputDir, 'screenshots'), { recursive: true, force: true });
  rmSync(join(outputDir, 'dossier.json'), { force: true });

  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outputDir, CAPS);
  } catch (error) {
    if (error instanceof DossierError) {
      const reasons = [error.message];
      if (error.limit !== null) reasons.push(`cap refused: ${error.limit}`);
      refuse(reasons);
    }
    throw error;
  }

  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  console.log(`wrote ${dossierPath} (${dossier.length} bytes)`);
}

main();
