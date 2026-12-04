// STARLIGHT DRIFT — HUD and screens.
// Everything the player reads: the top resource bar, the Discovery Log panel,
// the mission objective checklist, the minimap, contextual hints, and the
// title / win / lose / pause overlays. All canvas-drawn so screenshots show
// exactly what the player sees.
import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, MISSION, COLORS, SCAN_RANGE,
} from './config.js';
import { clamp, distance } from './rng.js';

function bar(ctx, x, y, w, h, frac, fill, label, valueText) {
  ctx.fillStyle = 'rgba(4, 8, 20, 0.7)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(frac, 0, 1)), h - 2);
  ctx.strokeStyle = 'rgba(223, 233, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.font = 'bold 11px Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#04081a';
  ctx.fillText(label, x + 5, y + h - 4);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#dfe9ff';
  ctx.fillText(valueText, x + w - 5, y - 4);
}

function drawTopBar(ctx, game) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(0, 0, VIEW_W, 46);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(0, 46, VIEW_W, 1);

  ctx.textAlign = 'left';
  ctx.font = 'bold 17px Consolas, monospace';
  ctx.fillStyle = '#57e6ff';
  ctx.fillText('STARLIGHT DRIFT', 12, 20);
  ctx.font = '11px Consolas, monospace';
  ctx.fillStyle = COLORS.dim;
  const mins = Math.floor(game.time / 60);
  const secs = Math.floor(game.time % 60);
  ctx.fillText(`T+${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`, 12, 36);

  // Resource chips.
  const chips = [
    { label: 'He-3', value: game.resources.he3, need: MISSION.he3Needed, color: COLORS.he3 },
    { label: 'TITANIUM', value: game.resources.ti, need: MISSION.tiNeeded, color: COLORS.ti },
    { label: 'CREDITS', value: game.resources.credits, need: null, color: COLORS.credits },
  ];
  let cx = 250;
  ctx.font = 'bold 13px Consolas, monospace';
  for (const chip of chips) {
    const text = chip.need === null
      ? `${chip.label} ${chip.value}`
      : `${chip.label} ${chip.value}/${chip.need}`;
    const w = ctx.measureText(text).width + 16;
    ctx.fillStyle = 'rgba(4, 8, 20, 0.7)';
    ctx.fillRect(cx, 9, w, 28);
    ctx.strokeStyle = chip.color;
    ctx.lineWidth = 1;
    ctx.strokeRect(cx + 0.5, 9.5, w - 1, 27);
    ctx.fillStyle = chip.color;
    ctx.fillText(text, cx + 8, 28);
    cx += w + 10;
  }

  // Fuel and hull bars, right side.
  bar(ctx, 830, 12, 130, 13, game.fuel / 100, '#57e6ff', 'FUEL', `${Math.round(game.fuel)}%`);
  bar(ctx, 830, 30, 130, 13, game.hull / 100, game.hull > 30 ? '#7ddba4' : '#ff6b6b', 'HULL', `${Math.round(game.hull)}%`);

  ctx.textAlign = 'right';
  ctx.font = 'bold 15px Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`SCORE ${game.score}`, 1268, 20);
  ctx.font = '11px Consolas, monospace';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`WORLDS ${game.worldsCharted()}/6`, 1268, 36);
}

function drawLogPanel(ctx, game) {
  const x = 1010;
  const y = 56;
  const w = 258;
  const h = 208;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.font = 'bold 13px Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#57e6ff';
  ctx.fillText('DISCOVERY LOG', x + 10, y + 20);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(x + 10, y + 27, w - 20, 1);

  ctx.font = '11px Consolas, monospace';
  const entries = game.log.slice(-9);
  let ly = y + 44;
  for (const entry of entries) {
    ctx.fillStyle = entry.kind === 'discovery' ? '#ffd166'
      : entry.kind === 'warn' ? '#ff6b6b'
        : entry.kind === 'good' ? '#7ddba4' : COLORS.text;
    const text = entry.text.length > 34 ? entry.text.slice(0, 33) + '…' : entry.text;
    ctx.fillText(text, x + 10, ly);
    ly += 17;
  }
  if (entries.length === 0) {
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('No discoveries yet.', x + 10, ly);
    ctx.fillText('Fly to a world and scan it.', x + 10, ly + 17);
  }
}

function drawObjectivePanel(ctx, game) {
  const x = 1010;
  const y = 274;
  const w = 258;
  const h = 196;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.font = 'bold 13px Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#57e6ff';
  ctx.fillText('MISSION — CHART THE SECTOR', x + 10, y + 20);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(x + 10, y + 27, w - 20, 1);

  ctx.font = '12px Consolas, monospace';
  let ly = y + 44;
  for (const planet of game.world.planets) {
    ctx.fillStyle = planet.charted ? '#7ddba4' : COLORS.text;
    ctx.fillText(planet.charted ? '✓ ' : '○ ', x + 10, ly);
    ctx.fillText(planet.name, x + 30, ly);
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(planet.charted ? 'charted' : `+${planet.yield.he3} He-3  +${planet.yield.ti} Ti`, x + w - 10, ly);
    ctx.textAlign = 'left';
    ly += 17;
  }
  ly += 2;
  ctx.fillStyle = game.resources.he3 >= MISSION.he3Needed ? '#7ddba4' : COLORS.text;
  ctx.fillText(`He-3 stockpile ${game.resources.he3}/${MISSION.he3Needed}`, x + 10, ly);
  ly += 17;
  ctx.fillStyle = game.resources.ti >= MISSION.tiNeeded ? '#7ddba4' : COLORS.text;
  ctx.fillText(`Titanium stockpile ${game.resources.ti}/${MISSION.tiNeeded}`, x + 10, ly);
  ly += 17;
  const ready = game.missionReady();
  ctx.fillStyle = ready ? '#ffd166' : COLORS.dim;
  ctx.fillText(ready ? '► RETURN TO HAVEN RING TO WIN' : 'Then dock at Haven Ring.', x + 10, ly);
}

function drawMinimap(ctx, game) {
  const x = 12;
  const y = VIEW_H - 128;
  const w = 190;
  const h = 116;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.font = 'bold 10px Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('SECTOR MAP', x + 8, y + 13);
  const mx = x + 8;
  const my = y + 18;
  const mw = w - 16;
  const mh = h - 24;
  const px = (wx) => mx + (wx / WORLD_W) * mw;
  const py = (wy) => my + (wy / WORLD_H) * mh;
  // Viewport rectangle.
  ctx.strokeStyle = 'rgba(87, 230, 255, 0.5)';
  ctx.strokeRect(px(game.camera.x), py(game.camera.y), (VIEW_W / WORLD_W) * mw, (VIEW_H / WORLD_H) * mh);
  // Station.
  ctx.fillStyle = '#57e6ff';
  ctx.fillRect(px(game.world.station.x) - 3, py(game.world.station.y) - 3, 6, 6);
  // Planets.
  for (const planet of game.world.planets) {
    ctx.fillStyle = planet.charted ? '#ffd166' : planet.base;
    ctx.beginPath();
    ctx.arc(px(planet.x), py(planet.y), planet.charted ? 4 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(game.ship.x), py(game.ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(game.ship.x), py(game.ship.y), 6, 0, Math.PI * 2);
  ctx.stroke();
}

function drawHint(ctx, game) {
  ctx.textAlign = 'center';
  ctx.font = '12px Consolas, monospace';
  let hint = 'WASD / arrows — thrust    SPACE — brake    E — scan    Click a world — set course    M — mute    P — pause';
  if (game.fuel <= 0) hint = 'FUEL EMPTY — solar panels trickle-charge you. Drift toward Haven Ring or a world to scan.';
  else if (game.nearStation) hint = 'DOCKED AT HAVEN RING — refuelling and repairing. Fly out when ready.';
  else if (game.nearestPlanet && distance(game.ship.x, game.ship.y, game.nearestPlanet.x, game.nearestPlanet.y) < game.nearestPlanet.radius + SCAN_RANGE) {
    hint = `In scan range of ${game.nearestPlanet.name} — press E (or click it) to SCAN`;
  } else if (game.navTarget) {
    hint = `Course set: ${game.navTarget.name} — ${Math.round(distance(game.ship.x, game.ship.y, game.navTarget.x, game.navTarget.y))} km. Thrust to fly there.`;
  }
  ctx.fillStyle = 'rgba(4, 8, 20, 0.7)';
  const w = ctx.measureText(hint).width + 20;
  ctx.fillRect((VIEW_W - w) / 2, VIEW_H - 26, w, 20);
  ctx.fillStyle = '#dfe9ff';
  ctx.fillText(hint, VIEW_W / 2, VIEW_H - 12);
}

function drawScanPrompt(ctx, game) {
  if (!game.nearestPlanet || game.scan) return;
  const planet = game.nearestPlanet;
  const d = distance(game.ship.x, game.ship.y, planet.x, planet.y);
  if (d >= planet.radius + SCAN_RANGE) return;
  const sx = planet.x - game.camera.x;
  const sy = planet.y - game.camera.y;
  ctx.save();
  ctx.font = 'bold 13px Consolas, monospace';
  ctx.textAlign = 'center';
  const label = 'PRESS E TO SCAN';
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(4, 8, 20, 0.8)';
  ctx.fillRect(sx - w / 2, sy - planet.radius - 52, w, 22);
  ctx.strokeStyle = '#57e6ff';
  ctx.strokeRect(sx - w / 2 + 0.5, sy - planet.radius - 52 + 0.5, w - 1, 21);
  ctx.fillStyle = '#57e6ff';
  ctx.fillText(label, sx, sy - planet.radius - 37);
  ctx.restore();
}

function overlayPanel(ctx, title, titleColor, lines, footer) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 640;
  const h = 330;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  ctx.fillStyle = 'rgba(8, 16, 38, 0.9)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = titleColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px Consolas, monospace';
  ctx.fillStyle = titleColor;
  ctx.fillText(title, VIEW_W / 2, y + 56);
  ctx.font = '14px Consolas, monospace';
  ctx.fillStyle = COLORS.text;
  let ly = y + 96;
  for (const line of lines) {
    ctx.fillText(line, VIEW_W / 2, ly);
    ly += 24;
  }
  if (footer) {
    ctx.font = 'bold 15px Consolas, monospace';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(footer, VIEW_W / 2, y + h - 28);
  }
}

export function drawTitle(ctx, game) {
  overlayPanel(ctx, 'STARLIGHT DRIFT', '#57e6ff', [
    'You are the survey pilot of the skiff LUMEN.',
    'Chart all six worlds of the Kestrel sector,',
    'stockpile 120 He-3 and 60 Titanium,',
    'then dock at Haven Ring to bring the charts home.',
    '',
    'WASD / arrows thrust · SPACE brake · E scan',
    'Click a world to set course · dodge the asteroids',
    'Fuel drains as you burn — scan worlds to scoop more.',
  ], 'Press ENTER or CLICK to launch');
  // Small ship silhouette strip under the panel.
  ctx.save();
  ctx.translate(VIEW_W / 2, 428);
  ctx.fillStyle = '#e8f4ff';
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(-14, -12);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-14, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawWin(ctx, game) {
  const mins = Math.floor(game.time / 60);
  const secs = Math.floor(game.time % 60);
  overlayPanel(ctx, 'MISSION COMPLETE', '#ffd166', [
    'All six worlds charted. The charts are home.',
    `Time  T+${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}      Hull ${Math.round(game.hull)}%      Fuel ${Math.round(game.fuel)}%`,
    `He-3 ${game.resources.he3} · Titanium ${game.resources.ti} · Credits ${game.resources.credits}`,
    `Discoveries ${game.discoveries} · Final score ${game.score}`,
    '',
    'The Kestrel sector is mapped — thanks to you, pilot.',
  ], 'Press R to fly again');
}

export function drawLose(ctx, game) {
  overlayPanel(ctx, 'HULL BREACH', '#ff6b6b', [
    'The LUMEN broke apart in the dark.',
    `Worlds charted ${game.worldsCharted()}/6 · Score ${game.score}`,
    'Asteroids do not forgive. Neither does the void.',
  ], 'Press R to try again');
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px Consolas, monospace';
  ctx.fillStyle = '#dfe9ff';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 8);
  ctx.font = '14px Consolas, monospace';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Press P to resume', VIEW_W / 2, VIEW_H / 2 + 22);
}

export function drawHud(ctx, game, hoveredPlanet) {
  drawTopBar(ctx, game);
  drawLogPanel(ctx, game);
  drawObjectivePanel(ctx, game);
  drawMinimap(ctx, game);
  drawHint(ctx, game);
  drawScanPrompt(ctx, game);
}
