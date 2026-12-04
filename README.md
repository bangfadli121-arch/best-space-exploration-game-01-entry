# best-space-exploration-game-01-entry

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/bangfadli121-arch/best-space-exploration-game-01-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/bangfadli121-arch/best-space-exploration-game-01-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

## STARLIGHT DRIFT

You are the survey pilot of the skiff **LUMEN**, charting the Kestrel sector:
six original worlds, one home station, and an asteroid belt that does not
forgive. Chart every world, stockpile **120 Helium-3** and **60 Titanium**,
then dock at **Haven Ring** to bring the charts home.

- **Fly** with WASD / arrow keys (Newtonian thrust and drift), **SPACE** to brake.
- **Scan** a world with **E** (or click it) when you are in range — each scan
  pays ore, credits and a solar fuel scoop, and writes to the Discovery Log.
- **Click any world** to set a course; the nav line shows the distance.
- **Fuel** drains as you burn. Refuel at Haven Ring, or trickle-charge from
  your solar panels. **Hull** takes damage from asteroids — repair at the
  station.
- **Win** by charting all six worlds, filling the stockpile, and docking home.
  **Lose** if your hull hits zero.

Everything is drawn on canvas and synthesized with WebAudio — no external
assets, no network requests. The game is fully offline and deterministic in
its layout: the same sector every time you launch.

## How to run

Serve the `game/` folder with any static server, then open it in a desktop
browser:

```sh
npx serve game
# or
python3 -m http.server --directory game 8000
# or, from this repo root:
node serve.ts
```

Then open http://localhost:8080 and press ENTER to launch.

## Layout

- `game/index.html` — the page; `game/src/main.js` — boot and game loop
- `game/src/config.js` — tuning and world data
- `game/src/world.js` — sector generation (stars, nebulae, planets, belt)
- `game/src/ship.js` — ship physics and drawing
- `game/src/render.js` — scene rendering
- `game/src/hud.js` — HUD, Discovery Log, objective, minimap, screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/shots.js` — deterministic screenshot states (`?shot=start|play|discover|end`)
- `main.ts` — the hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
