# STARLIGHT DRIFT — Best Space Exploration Game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/bangfadli121-arch/best-space-exploration-game-01-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/bangfadli121-arch/best-space-exploration-game-01-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Pilot the survey ship **SSV Lumen** through the Kestrel sector. Chart six
worlds, mine He-3, mind your fuel and hull, and come home through Haven Ring.

## How to play

- **W** thrust · **A/D** steer · **S** brake · **SHIFT** boost
- **E** scan a world (hold position in range) / dock at Haven Ring
- **F** mine a charted world · **J** warp to the next uncharted world
- **TAB** sector map (click a world to warp there) · **R** restart

Chart all six worlds to unlock Haven Ring, then dock there to complete the
sector. A full run takes about ten minutes.

## What it is

A 2D canvas game, drawn entirely in code — no image or audio assets, no
network. One giant ringed gas giant anchors the cover frame; the discovery
log and mission checklist prove the game is complete, and four screenshots
tell the whole loop: scan, warp, mine, complete.

## Files

- `game/index.html` — the page; `game/src/` — one file per job
  (`config`, `rng`, `planet`, `starfield`, `ship`, `hud`, `world`,
  `audio`, `shots`, `main`)
- `screenshots/` — 1 cover + warp + mining + win state
- `main.ts` — hands the entry in (`MAKEFUN_OUTPUT_DIR=out node main.ts`)
