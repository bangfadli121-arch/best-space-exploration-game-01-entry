# STARLIGHT DRIFT — v4 (round-2 push)

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/bangfadli121-arch/best-space-exploration-game-01-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/bangfadli121-arch/best-space-exploration-game-01-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A 2D space-exploration game in plain HTML5 canvas. You fly the scout
ship LUMEN through the Kestrel sector, chart six worlds, gather
120 He-3 and 60 Titanium, then dock at Haven Ring to bring the charts
home. Round 1 finished rank 99 of 8,971 — this rebuild pushes for the
top 50 in round 2.

## How to play

Open `game/index.html` in any browser — no build step, no server needed
(or `node serve.ts` and open http://localhost:8080).

| Key | Action |
| --- | --- |
| W / ↑ | Thrust |
| A / D | Steer |
| S | Brake |
| Shift | Boost |
| Tab | Cycle nav target |
| M | Sector chart (click a world to set course) |
| E | Dock at Haven Ring (once all 6 worlds are charted) |
| C | Cinema mode (letterbox + hidden chrome) |
| P | Pause |
| R | Fly again (after mission complete / hull destroyed) |

Hold position near a world to scan it. Scanning takes 6 seconds per
world and pays out He-3, Titanium, Credits and score. A bright beam
runs from the ship to the world while you scan. Asteroids are solid
rock — a hit costs 6 hull and bounces you off. Three supply caches
drift on the lanes between worlds: fly through one for +25 fuel.

## What v4 changes vs v3 (rank 99, score 735023)

- **Hero cover frame**: the ship renders 1.5x bigger with a longer,
  hotter plume, a visible scan beam to KORVATH, a glowing supply
  cache on the lane and the comet crossing mid-frame.
- **Scan beam**: scanning now draws a bright beam with pulses running
  down it, plus a thicker glowing progress ring — the scan is
  something you see, not just a ring.
- **Asteroid hazard**: rocks now damage the hull (6 per hit, bounce,
  screen shake, red edge flash, 1.5s invulnerability) and hull 0 ends
  the mission. Hull finally matters.
- **Supply caches**: 3 glowing amber pods (+25 fuel each) on the lanes
  — the route is a decision, not a dash.
- **Comet**: one slow comet with a glowing tail crosses the sector.
- **Brighter dark worlds**: night floor lifted and emissive crystal /
  lava runs hotter, so MYRRH and CINDER read as places, not black discs.
- **Livelier radar**: brighter blips, a ship triangle, a dashed line
  to the nav target, amber cache markers.
- **Warmer sky**: the nebula gains sparse amber knots beside the teal
  and violet fields.
- **Fixed**: the dock shot's log no longer claims "docked home" before
  docking.

## Structure

- `game/index.html` — page, HUD layout and styles
- `game/src/data.js` — world data: the six worlds, yields, sun, quotas, caches, comet
- `game/src/random.js` — seeded random + value noise (the whole build is deterministic)
- `game/src/sky.js` — nebulae, stars, sun, dust, vignette, grain, damage flash
- `game/src/planets.js` — planet sprite baker + limb crescent, rings, moons
- `game/src/vessel.js` — the LUMEN scout ship, plumes, strobes, trail
- `game/src/field.js` — asteroids, supply caches, comet
- `game/src/starmap.js` — sector chart overlay
- `game/src/cockpit.js` — cockpit HUD, log, radar, toasts
- `game/src/game.js` — game loop, physics, scanning, docking, win/fail, shot staging
- `screenshots/` — the four judged frames, played for real in Chromium

## Screenshots

The cover (1-cover.jpg) opens on the scan of KORVATH with the beam
live; 2-scan.jpg catches MYRRH mid-scan; 3-dock.jpg is the approach
to Haven Ring; 4-complete.jpg is the mission debrief.
