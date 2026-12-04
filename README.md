# STARLIGHT DRIFT — v3 (Qwen-inspired visual rebuild)

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/bangfadli121-arch/best-space-exploration-game-01-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/bangfadli121-arch/best-space-exploration-game-01-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A 2D space-exploration game in plain HTML5 canvas. You fly the scout
ship LUMEN through the Kestrel sector, chart six worlds, gather
120 He-3 and 60 Titanium, then dock at Haven Ring to bring the charts
home.

## How to play

Open `index.html` in any browser — no build step, no server needed.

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

Hold position near a world to scan it. Scanning takes 6 seconds per
world and pays out He-3, Titanium, Credits and score. The sector chart
shows all six worlds, the route, Haven Ring and your ship.

## What v3 changes

This is a fresh visual rebuild of the same game. The art direction
follows the cinema-first notes from the Qwen design pass: the cover
frame opens directly on gameplay with a giant ringed world filling
the left of the screen and the ship skimming its limb; planets are
shaded as spheres (Lambert day/night, warm terminator band, emissive
night side, sun-side limb crescent, atmosphere halo); the sky is never
pure black (teal, rose and amber nebula clouds over a deep-blue field);
one sun drives an anamorphic streak and a flare-ghost chain; and the
HUD is a glass cockpit interface with segmented fuel/hull gauges, a
rotating radar sweep and a color-coded discovery log. All HUD panels
live in fixed safe zones — nothing overlaps at 1280×720 or 1280×480.

## Structure

- `index.html` — page, HUD layout and styles
- `src/config.js` — world data: the six worlds, yields, sun, quotas
- `src/rng.js` — seeded random + value noise (the whole build is deterministic)
- `src/render/space.js` — nebulae, stars, sun, dust, vignette, grain
- `src/render/planets.js` — planet sprite baker + limb crescent, rings, moons
- `src/render/ship.js` — the LUMEN scout ship, plumes, strobes, trail
- `src/render/chart.js` — sector chart overlay
- `src/ui/hud.js` — cockpit HUD, log, radar, toasts
- `src/main.js` — game loop, physics, scanning, docking, win state
- `screenshots/` — the four judged frames, played for real in Chromium

## Screenshots

1. `1-play-rich.jpg` — the cover: KORVATH approach, scan at 47%
2. `2-scan.jpg` — scanning MYRRH at 70%
3. `3-dock.jpg` — all worlds charted, approaching Haven Ring
4. `4-complete.jpg` — MISSION COMPLETE with final stats

## License

MIT — see `LICENSE`.
