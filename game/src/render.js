// STARLIGHT DRIFT — scene rendering.
// Draws the sector: gradient space, parallax stars, nebulae, planets with
// seeded surface detail, the ringed gas giant, Haven Ring station, drifting
// asteroids, particles, the scan ring and the nav-target line. The camera
// follows the ship; HUD lives in hud.js.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, COLORS } from './config.js';
import { clamp, distance } from './rng.js';

export function createCamera() {
  return { x: 0, y: 0 };
}

export function followCamera(camera, focusX, focusY) {
  const targetX = clamp(focusX - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  const targetY = clamp(focusY - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  camera.x += (targetX - camera.x) * 0.12;
  camera.y += (targetY - camera.y) * 0.12;
}

function drawBackground(ctx, camera, world, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, COLORS.spaceTop);
  grad.addColorStop(1, COLORS.spaceBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Nebulae, fixed in world space, drawn soft and large.
  for (const neb of world.nebulae) {
    const sx = neb.x - camera.x;
    const sy = neb.y - camera.y;
    if (sx < -neb.radius || sx > VIEW_W + neb.radius || sy < -neb.radius || sy > VIEW_H + neb.radius) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.radius);
    g.addColorStop(0, hexWithAlpha(neb.color, neb.alpha));
    g.addColorStop(1, hexWithAlpha(neb.color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(sx - neb.radius, sy - neb.radius, neb.radius * 2, neb.radius * 2);
  }

  // Parallax stars: layer 0 moves least, layer 2 most.
  for (const star of world.stars) {
    const par = 0.25 + star.layer * 0.3;
    const sx = ((star.x - camera.x * par) % WORLD_W + WORLD_W) % WORLD_W;
    const sy = ((star.y - camera.y * par) % WORLD_H + WORLD_H) % WORLD_H;
    if (sx > VIEW_W || sy > VIEW_H) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
    ctx.fillStyle = star.warm
      ? `rgba(255, 224, 178, ${(0.85 * tw).toFixed(3)})`
      : `rgba(223, 233, 255, ${(0.9 * tw).toFixed(3)})`;
    ctx.fillRect(sx, sy, star.size, star.size);
  }
}

function hexWithAlpha(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function drawPlanet(ctx, planet, camera, time, hovered) {
  const sx = planet.x - camera.x;
  const sy = planet.y - camera.y;
  const r = planet.radius;
  if (sx < -r - 260 || sx > VIEW_W + r + 260 || sy < -r - 260 || sy > VIEW_H + r + 260) return;

  ctx.save();
  ctx.translate(sx, sy);

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(0, 0, r * 0.85, 0, 0, r * 1.45);
  glow.addColorStop(0, hexWithAlpha(planet.atmo, planet.charted ? 0.22 : 0.30));
  glow.addColorStop(1, hexWithAlpha(planet.atmo, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Ring behind the body for the gas giant.
  if (planet.ring) drawRing(ctx, r, true);

  // Body: lit from the upper-left.
  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
  body.addColorStop(0, planet.light);
  body.addColorStop(0.55, planet.base);
  body.addColorStop(1, planet.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface detail, clipped to the disc, slowly rotating.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(planet.phase + time * planet.spin * 0.2);
  if (planet.feature === 'bands') {
    for (const band of planet.bands) {
      ctx.fillStyle = band.shade === 'light'
        ? `rgba(245, 217, 160, ${band.alpha.toFixed(3)})`
        : `rgba(90, 50, 20, ${band.alpha.toFixed(3)})`;
      ctx.fillRect(-r, band.y - band.h / 2, r * 2, band.h);
    }
    // Great storm spot.
    ctx.fillStyle = 'rgba(200, 90, 60, 0.5)';
    ctx.beginPath();
    ctx.ellipse(r * 0.3, r * 0.25, r * 0.22, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (const spot of planet.spots) {
      ctx.fillStyle = spot.shade === 'dark'
        ? `rgba(10, 10, 30, ${spot.alpha.toFixed(3)})`
        : `rgba(255, 255, 255, ${spot.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, spot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (planet.feature === 'lava') {
      ctx.strokeStyle = 'rgba(255, 122, 60, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, r * 0.1);
      ctx.bezierCurveTo(-r * 0.2, -r * 0.3, r * 0.3, r * 0.45, r * 0.75, -r * 0.15);
      ctx.stroke();
    }
    if (planet.feature === 'waves') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(0, r * 0.1 + i * 12, r * (0.35 + i * 0.18), Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    }
  }
  // Night side shading.
  const shade = ctx.createLinearGradient(r * 0.4, r * 0.4, -r * 0.6, -r * 0.6);
  shade.addColorStop(0, 'rgba(0, 0, 10, 0.42)');
  shade.addColorStop(0.6, 'rgba(0, 0, 10, 0)');
  ctx.fillStyle = shade;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();

  if (planet.ring) drawRing(ctx, r, false);

  // Charted badge: a thin gold ring.
  if (planet.charted) {
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Hover / target highlight.
  if (hovered) {
    ctx.strokeStyle = 'rgba(87, 230, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Name label under the planet.
  ctx.font = 'bold 13px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4, 8, 20, 0.65)';
  const labelW = ctx.measureText(planet.name).width + 14;
  ctx.fillRect(-labelW / 2, r + 10, labelW, 20);
  ctx.fillStyle = planet.charted ? '#ffd166' : '#dfe9ff';
  ctx.fillText(planet.name, 0, r + 24);
  if (planet.charted) {
    ctx.font = '11px Consolas, monospace';
    ctx.fillStyle = '#7ddba4';
    ctx.fillText('CHARTED', 0, r + 40);
  }
  ctx.restore();
}

function drawRing(ctx, r, behind) {
  ctx.save();
  ctx.rotate(-0.32);
  ctx.scale(1, 0.30);
  ctx.strokeStyle = behind ? 'rgba(220, 190, 130, 0.35)' : 'rgba(240, 210, 150, 0.75)';
  ctx.lineWidth = behind ? 12 : 9;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.55, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = behind ? 'rgba(220, 190, 130, 0.2)' : 'rgba(240, 210, 150, 0.45)';
  ctx.lineWidth = behind ? 5 : 4;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.85, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawStation(ctx, station, camera, time) {
  const sx = station.x - camera.x;
  const sy = station.y - camera.y;
  if (sx < -160 || sx > VIEW_W + 160 || sy < -160 || sy > VIEW_H + 160) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.sin(time * 0.25) * 0.06);
  // Docking arms and ring.
  ctx.strokeStyle = '#9fb8dd';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#57e6ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 46, time * 0.4, time * 0.4 + Math.PI * 1.2);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + 0.4;
    ctx.strokeStyle = '#7d94b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 46, Math.sin(a) * 46);
    ctx.lineTo(Math.cos(a) * 58, Math.sin(a) * 58);
    ctx.stroke();
  }
  // Hub.
  const hub = ctx.createRadialGradient(-6, -8, 2, 0, 0, 26);
  hub.addColorStop(0, '#e8f4ff');
  hub.addColorStop(1, '#5a7ba8');
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  // Blinking beacon.
  const blink = (Math.sin(time * 3) + 1) / 2;
  ctx.fillStyle = `rgba(255, 107, 107, ${(0.4 + blink * 0.6).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(0, -34, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.font = 'bold 13px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4, 8, 20, 0.65)';
  const labelW = ctx.measureText(station.name).width + 14;
  ctx.fillRect(sx - labelW / 2, sy + 66, labelW, 20);
  ctx.fillStyle = '#57e6ff';
  ctx.fillText(station.name, sx, sy + 80);
}

function drawAsteroids(ctx, world, camera) {
  for (const ast of world.asteroids) {
    const sx = ast.x - camera.x;
    const sy = ast.y - camera.y;
    if (sx < -60 || sx > VIEW_W + 60 || sy < -60 || sy > VIEW_H + 60) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ast.rot);
    ctx.fillStyle = `rgb(${Math.round(120 * ast.shade + 40)}, ${Math.round(115 * ast.shade + 38)}, ${Math.round(110 * ast.shade + 40)})`;
    ctx.beginPath();
    for (let i = 0; i < ast.verts.length; i += 1) {
      const a = (i / ast.verts.length) * Math.PI * 2;
      const rr = ast.radius * ast.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 225, 240, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, particles, camera) {
  for (const p of particles) {
    const sx = p.x - camera.x;
    const sy = p.y - camera.y;
    if (sx < -20 || sx > VIEW_W + 20 || sy < -20 || sy > VIEW_H + 20) continue;
    ctx.fillStyle = p.color.replace('A', (p.life / p.maxLife).toFixed(3));
    ctx.beginPath();
    ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScanRing(ctx, game, camera) {
  const scan = game.scan;
  if (!scan) return;
  const planet = scan.planet;
  const sx = planet.x - camera.x;
  const sy = planet.y - camera.y;
  const r = planet.radius + 26 + Math.sin(game.time * 6) * 3;
  ctx.save();
  ctx.strokeStyle = 'rgba(87, 230, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Progress arc.
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(sx, sy, r + 8, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
  ctx.stroke();
  ctx.font = 'bold 13px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#57e6ff';
  ctx.fillText(`SCANNING ${planet.name} ${Math.round(scan.progress * 100)}%`, sx, sy - r - 16);
  ctx.restore();
}

function drawNavLine(ctx, game, camera) {
  const target = game.navTarget;
  if (!target) return;
  const ship = game.ship;
  const tx = target.x - camera.x;
  const ty = target.y - camera.y;
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  ctx.save();
  ctx.strokeStyle = 'rgba(87, 230, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  const d = Math.round(distance(ship.x, ship.y, target.x, target.y));
  const midX = (sx + tx) / 2;
  const midY = (sy + ty) / 2;
  ctx.font = 'bold 12px Consolas, monospace';
  ctx.textAlign = 'center';
  const label = `${d} km`;
  const labelW = ctx.measureText(label).width + 16;
  ctx.fillStyle = 'rgba(4, 8, 20, 0.8)';
  ctx.fillRect(midX - labelW / 2, midY - 17, labelW, 17);
  ctx.fillStyle = '#57e6ff';
  ctx.fillText(label, midX, midY - 4);
  ctx.restore();
}

export function drawScene(ctx, game, hoveredPlanet) {
  const { world, camera } = game;
  drawBackground(ctx, camera, world, game.time);
  for (const planet of world.planets) {
    drawPlanet(ctx, planet, camera, game.time, hoveredPlanet === planet);
  }
  drawStation(ctx, world.station, camera, game.time);
  drawAsteroids(ctx, world, camera);
  drawNavLine(ctx, game, camera);
  drawParticles(ctx, game.particles, camera);
  drawScanRing(ctx, game, camera);
}
