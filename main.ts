// main.ts — the hand-in program for AETHER DRIFT, a space exploration game.
//
// It copies the game/ and screenshots/ directories that sit beside this file
// into the output directory and writes the entry's dossier.json there, built
// with buildDossier from the kit's vendor/makefun-game.ts.
//
// Run it with Node 22 and the standard library only, no build step and no
// install:
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader MAKEFUN_OUTPUT_DIR stands in for /output; when it is
// unset the program writes to /output, as the grader expects.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// The caps this bounty hands buildDossier (competition.yaml, "The gate" and
// "The dossier"): the dossier's text holds at most 163,840 UTF-8 bytes; at
// most 4 screenshots, each at most 256 KiB; game/ holds at most 993 files
// and directories together and 48 MiB in all; every game path is at most
// 1,000 UTF-8 bytes.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Every reason a refusal carries, each on its own line. buildDossier throws
// one error, and an AggregateError would carry several, so collect them all
// instead of stopping after the first.
function refusalLines(error: unknown, lines: string[] = []): string[] {
  if (error instanceof AggregateError) {
    for (const inner of error.errors) refusalLines(inner, lines);
  } else if (error instanceof DossierError) {
    const limit = error.limit === null ? '' : ` (limit: ${error.limit})`;
    lines.push(`- ${error.message}${limit}`);
  } else if (error instanceof Error) {
    lines.push(`- ${error.message}`);
  } else {
    lines.push(`- ${String(error)}`);
  }
  return lines;
}

function main(): void {
  // The repository root is the directory this file sits in; the output
  // directory is MAKEFUN_OUTPUT_DIR, or /output when it is unset.
  const repoDir = resolve(dirname(fileURLToPath(import.meta.url)));
  const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
  if (outDir === repoDir) {
    throw new Error(`refusing to write the output into the repository itself (${outDir})`);
  }

  const gameDir = join(repoDir, 'game');
  const shotsDir = join(repoDir, 'screenshots');
  if (!existsSync(gameDir)) throw new Error(`no game/ directory beside main.ts (${gameDir})`);
  if (!existsSync(shotsDir)) throw new Error(`no screenshots/ directory beside main.ts (${shotsDir})`);

  // Start from a clean output so a second run writes exactly what the first
  // did, with no files left over from an earlier run.
  mkdirSync(outDir, { recursive: true });
  for (const name of ['game', 'screenshots', 'dossier.json']) {
    rmSync(join(outDir, name), { recursive: true, force: true });
  }
  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, DOSSIER_CAPS);
  } catch (error) {
    process.stderr.write('main.ts: buildDossier refused the entry:\n');
    for (const line of refusalLines(error)) process.stderr.write(`${line}\n`);
    process.exit(1);
  }

  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  process.stdout.write(`main.ts: wrote ${dossierPath} (${dossier.length} bytes)\n`);
}

try {
  main();
} catch (error) {
  process.stderr.write(`main.ts: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}
