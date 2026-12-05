# AETHER DRIFT — SSV LUMEN · v6.3

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/bangfadli121-arch/best-space-exploration-game-01-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/bangfadli121-arch/best-space-exploration-game-01-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A 3D space-exploration game in Three.js (vendored locally, no CDN).
You fly the scout ship SSV LUMEN through the Kestrel sector, chart
six worlds, gather 120 He-3 and 60 Titanium, then dock at Haven Ring
to bring the charts home. Round 1 finished rank 99 of 8,971 — this
rebuild pushes for the top 50 in round 2.

## How to play

Open `game/index.html` in any browser — no build step, no server needed
(or `node serve.ts` and open http://localhost:8080).

| Key | Action |
| --- | --- |
| W / ↑ | Thrust |
| A / D | Steer |
| S | Brake |
| Shift | Boost |
| E | Scan the world ahead |
| F | Fire the mining laser |
| J | Warp jump (−8 fuel) |
| Mouse / touch drag | Steer |
| On-screen joystick (left) + SCAN / MINE / BOOST / WARP / DOCK buttons (right) | Full touch controls on phone and tablet |

Hold position near a world and press SCAN to chart it. A sonar ring
runs from the ship to the world while you scan. Mine asteroids with
the laser for He-3 and Titanium. Three supply caches drift on the
lanes between worlds: fly through one for +30 fuel. The black hole
The Maw pulls your ship when you get too close, and meteor showers
cross the lanes — the HUD warns yellow, then red, as danger nears.
Dock at Haven Ring once all 6 worlds are charted to win.

## What v6 changes vs v3 (rank 99, score 735023)

- **Real 3D**: Three.js ship, planets, rings, moons, sun, nebulae,
  layered stars and space dust — the sector is a place, not a picture.
- **SSV LUMEN, rebuilt**: pointed nose cone, dark glossy cockpit
  canopy, swept-back wings, vertical stabilizer fin, blinking
  wingtip nav lights, titanium PBR hull, blue-cyan thruster trail.
- **Cinematic juice**: sonar rings on SCAN, mining laser with gold
  mineral sparks and screen shake, hyperspace star streaks and FOV
  punch on BOOST/WARP, hand-rolled bloom on sun, thruster and laser.
- **Waypoint marker**: a live pill points at the nearest uncharted
  world, then the nearest supply cache, then Haven Ring.
- **Hazards that matter**: The Maw's gravity pull, meteor showers
  with yellow/red HUD warnings, asteroid collisions that cost hull.
- **Upgrades at the dock**: sell survey data for credits, buy ION
  DRIVE and more. Hull 0 ends the mission — fly again with R.
- **Procedural Web Audio**: engine hum, scan ping, laser, warp.

## Structure

- `game/index.html` — page, HUD layout and styles
- `game/src/config.js` — world data: the six worlds, yields, sun, quotas, caches
- `game/src/random.js` — seeded random (the whole build is deterministic)
- `game/src/render.js` — Three.js renderer, bloom, planets, nebulae, dust
- `game/src/planets.js` — planet textures, clouds, Fresnel atmosphere, rings
- `game/src/ship.js` — the SSV LUMEN model, thruster, nav lights
- `game/src/world.js` — asteroids, supply caches, The Maw, meteor showers
- `game/src/input.js` — keyboard, mouse, touch joystick and drag steering
- `game/src/audio.js` — procedural Web Audio sounds
- `game/src/shots.js` — dossier screenshot staging
- `game/src/main.js` — game loop, physics, scanning, mining, docking, win/fail
- `game/vendor/three.min.js` — Three.js r160, vendored locally
- `main.ts` — hand-in program: copies game/ + screenshots/ and writes the dossier
- `screenshots/` — the four judged frames, played for real in Chromium

## Screenshots

The cover (1-cover.jpg) opens on VESKAR with the ship in frame;
2-scan.jpg catches a sonar ring mid-scan; 3-mine.jpg is the mining
laser with gold sparks; 4-win.jpg is the mission debrief.
