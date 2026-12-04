// The HUD: FTL-clean panels — resource pills, fuel and hull bars, the
// discovery log, the mission checklist and the sector map. Typography is
// small caps monospace with generous spacing; accents stay cyan and amber.
import { TARGETS } from '../config.js';
import { canDock, nearestPlanetInRange } from '../game/state.js';
import { SCAN } from '../config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(7, 12, 30, 0.72)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.38)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (title) {
    ctx.fillStyle = '#67e8f9';
    ctx.font = '700 11px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 10, y + 16);
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.25)';
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 22);
    ctx.lineTo(x + w - 10, y + 22);
    ctx.stroke();
  }
}

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  return `T+${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function bar(ctx, x, y, w, h, frac, color, label, pct) {
  ctx.fillStyle = 'rgba(10, 16, 34, 0.85)';
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 180, 220, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const fw = Math.max(0, Math.min(1, frac)) * (w - 2);
  if (fw > 0) {
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, color);
    g.addColorStop(1, color);
    ctx.fillStyle = g;
    roundRect(ctx, x + 1, y + 1, fw, h - 2, 2);
    ctx.fill();
  }
  ctx.fillStyle = '#0b1020';
  ctx.font = '700 9px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 5, y + h - 3.5);
  ctx.fillStyle = '#dbeafe';
  ctx.textAlign = 'right';
  ctx.fillText(pct, x + w - 5, y + h - 3.5);
}

export function drawHud(ctx, state, vw, vh) {
  const { resources, fuel, hull, score } = state;
  const charted = state.world.planets.filter((p) => p.charted).length;

  // Top-left: title + mission clock.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#67e8f9';
  ctx.font = '700 17px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('STARLIGHT DRIFT', 14, 24);
  ctx.fillStyle = '#8ea3c2';
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(fmtTime(state.elapsed), 14, 42);

  // Top-center: resource pills.
  const pills = [
    { label: 'He-3', value: `${resources.he3}/${TARGETS.he3}`, color: '#67e8f9' },
    { label: 'TITANIUM', value: `${resources.ti}/${TARGETS.ti}`, color: '#fbbf24' },
    { label: 'CREDITS', value: `${resources.credits}`, color: '#f5c542' },
  ];
  let px = vw / 2 - 165;
  for (const p of pills) {
    const w = p.label === 'TITANIUM' ? 128 : 104;
    ctx.fillStyle = 'rgba(7, 12, 30, 0.72)';
    roundRect(ctx, px, 8, w, 26, 4);
    ctx.fill();
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = '700 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = p.color;
    ctx.fillText(p.label, px + 8, 25);
    ctx.fillStyle = '#dbeafe';
    ctx.textAlign = 'right';
    ctx.fillText(p.value, px + w - 8, 25);
    px += w + 8;
  }

  // Top-right: score + worlds.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 15px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`SCORE ${score}`, vw - 14, 24);
  ctx.fillStyle = '#8ea3c2';
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`WORLDS ${charted}/6`, vw - 14, 42);

  // Fuel + hull bars, top center-right.
  const bx = vw / 2 + 190;
  const lowFuel = fuel.value < 25;
  const lowHull = hull < 25;
  bar(ctx, bx, 8, 120, 13, fuel.value / 100, lowFuel ? '#fb7185' : '#38bdf8', 'FUEL', `${Math.round(fuel.value)}%`);
  bar(ctx, bx, 25, 120, 13, hull / 100, lowHull ? '#fb7185' : '#4ade80', 'HULL', `${Math.round(hull)}%`);
  if (lowFuel && Math.sin(state.t * 6) > 0) {
    ctx.fillStyle = '#fb7185';
    ctx.font = '700 10px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('LOW FUEL — SCAN A WORLD', bx, 52);
  }

  // Right column: discovery log.
  const rx = vw - 268;
  panel(ctx, rx, 56, 254, 168, 'DISCOVERY LOG');
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  let ly = 82;
  if (state.log.length === 0) {
    ctx.fillStyle = '#8ea3c2';
    ctx.fillText('No discoveries yet.', rx + 10, ly);
    ctx.fillText('Fly to a world and press E.', rx + 10, ly + 16);
  } else {
    for (const entry of state.log.slice(0, 6)) {
      ctx.fillStyle = entry.kind === 'gain' ? '#f5c542' : entry.kind === 'warn' ? '#fb7185' : '#dbeafe';
      ctx.fillText(entry.text.slice(0, 34), rx + 10, ly);
      ly += 17;
    }
  }

  // Right column: mission checklist.
  panel(ctx, rx, 232, 254, 224, 'MISSION — CHART THE SECTOR');
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  let my = 258;
  for (const p of state.world.planets) {
    ctx.fillStyle = p.charted ? '#4ade80' : '#8ea3c2';
    ctx.fillText(p.charted ? '✓' : '○', rx + 10, my);
    ctx.fillStyle = p.charted ? '#4ade80' : '#dbeafe';
    ctx.fillText(p.name, rx + 26, my);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8ea3c2';
    ctx.fillText(p.charted ? 'charted' : `+${p.he3} He-3  +${p.ti} Ti`, rx + 244, my);
    ctx.textAlign = 'left';
    my += 19;
  }
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.25)';
  ctx.beginPath();
  ctx.moveTo(rx + 10, my + 2);
  ctx.lineTo(rx + 244, my + 2);
  ctx.stroke();
  ctx.fillStyle = '#dbeafe';
  ctx.fillText(`He-3 stockpile ${resources.he3}/${TARGETS.he3}`, rx + 10, my + 20);
  ctx.fillText(`Titanium stockpile ${resources.ti}/${TARGETS.ti}`, rx + 10, my + 37);
  if (state.mode === 'complete') {
    ctx.fillStyle = '#4ade80';
    ctx.font = '700 11px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('MISSION COMPLETE — charts home.', rx + 10, my + 55);
  } else if (canDock(state)) {
    ctx.fillStyle = '#4ade80';
    ctx.font = '700 11px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('→ RETURN TO HAVEN RING TO WIN', rx + 10, my + 55);
  } else {
    ctx.fillStyle = '#8ea3c2';
    ctx.fillText('Then dock at Haven Ring.', rx + 10, my + 55);
  }

  // Bottom-left: sector map.
  const mx = 14, myy = vh - 118, mw = 158, mh = 104;
  panel(ctx, mx, myy, mw, mh, 'SECTOR MAP');
  const sx0 = mx + 8, sy0 = myy + 30, sw = mw - 16, sh = mh - 38;
  const { width: WW, height: WH } = { width: 3600, height: 2600 };
  ctx.fillStyle = 'rgba(103, 232, 249, 0.08)';
  ctx.fillRect(sx0, sy0, sw, sh);
  for (const p of state.world.planets) {
    const dx = sx0 + (p.x / WW) * sw;
    const dy = sy0 + (p.y / WH) * sh;
    ctx.fillStyle = p.charted ? '#4ade80' : p.base;
    ctx.beginPath();
    ctx.arc(dx, dy, p.id === 'korvath' ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const stx = sx0 + (state.world.station.x / WW) * sw;
  const sty = sy0 + (state.world.station.y / WH) * sh;
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(stx, sty, 4.5, 0, Math.PI * 2);
  ctx.stroke();
  if (state.course) {
    const target = state.world.planets.find((p) => p.id === state.course);
    if (target) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(sx0 + (state.ship.x / WW) * sw, sy0 + (state.ship.y / WH) * sh);
      ctx.lineTo(sx0 + (target.x / WW) * sw, sy0 + (target.y / WH) * sh);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.fillStyle = '#ffffff';
  const px2 = sx0 + (state.ship.x / WW) * sw;
  const py2 = sy0 + (state.ship.y / WH) * sh;
  ctx.beginPath();
  ctx.arc(px2, py2, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Bottom-center: contextual hint.
  ctx.textAlign = 'center';
  ctx.font = '12px ui-monospace, Menlo, Consolas, monospace';
  let hint = '';
  if (state.mode === 'playing') {
    const near = nearestPlanetInRange(state);
    if (state.scan.planet) {
      hint = `SCANNING ${state.scan.planet.name} ${Math.round(state.scan.progress * 100)}% — hold position`;
    } else if (canDock(state)) {
      hint = 'All worlds charted — fly to HAVEN RING and dock to win.';
    } else if (near) {
      hint = `In range of ${near.name} — press E to scan.`;
    } else if (state.course) {
      const target = state.world.planets.find((p) => p.id === state.course);
      const km = Math.round(Math.hypot(state.ship.x - target.x, state.ship.y - target.y) / 10);
      hint = `Course set: ${target.name} — ${km} km. Thrust to fly there.`;
    } else {
      hint = 'WASD / arrows — thrust    SPACE — brake    E — scan    Click a world — set course';
    }
  }
  if (hint) {
    const hw = ctx.measureText(hint).width + 24;
    ctx.fillStyle = 'rgba(7, 12, 30, 0.66)';
    roundRect(ctx, vw / 2 - hw / 2, vh - 30, hw, 20, 4);
    ctx.fill();
    ctx.fillStyle = '#dbeafe';
    ctx.fillText(hint, vw / 2, vh - 16);
  }
}
