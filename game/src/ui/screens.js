// Title, victory and failure screens. Each one is a glass card over the live
// sector — never a plain box on empty black.
import { TARGETS } from '../config.js';

function glassCard(ctx, vw, vh, w, h, border) {
  const x = (vw - w) / 2;
  const y = (vh - h) / 2;
  ctx.fillStyle = 'rgba(5, 9, 24, 0.78)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Soft top highlight.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 1);
  ctx.lineTo(x + w - 12, y + 1);
  ctx.stroke();
  return { x, y };
}

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  return `T+${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function drawStartScreen(ctx, state, vw, vh) {
  const { x, y } = glassCard(ctx, vw, vh, 560, 330, 'rgba(103, 232, 249, 0.55)');
  const cx = x + 280;
  ctx.textAlign = 'center';

  // Title with a cyan glow.
  ctx.save();
  ctx.shadowColor = 'rgba(103, 232, 249, 0.8)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#a5f3fc';
  ctx.font = '700 40px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('STARLIGHT DRIFT', cx, y + 62);
  ctx.restore();

  ctx.fillStyle = '#8ea3c2';
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('— KESTREL SECTOR · SURVEY SKIFF LUMEN —', cx, y + 86);

  ctx.fillStyle = '#dbeafe';
  ctx.font = '13px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('You are the survey pilot of the skiff LUMEN.', cx, y + 122);
  ctx.fillText('Chart all six worlds of the Kestrel sector,', cx, y + 144);
  ctx.fillText(`stockpile ${TARGETS.he3} He-3 and ${TARGETS.ti} Titanium,`, cx, y + 166);
  ctx.fillText('then dock at Haven Ring to bring the charts home.', cx, y + 188);

  ctx.fillStyle = '#8ea3c2';
  ctx.font = '12px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('WASD / arrows — thrust · SPACE — brake · E — scan', cx, y + 224);
  ctx.fillText('Click a world to set course · dodge the asteroids', cx, y + 244);
  ctx.fillText('Fuel drains as you burn — scan worlds to scoop more.', cx, y + 264);

  const pulse = 0.6 + 0.4 * Math.sin(state.t * 3.2);
  ctx.fillStyle = `rgba(251, 191, 36, ${pulse})`;
  ctx.font = '700 14px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Press ENTER or CLICK to launch', cx, y + 304);
}

export function drawCompleteScreen(ctx, state, vw, vh) {
  const { x, y } = glassCard(ctx, vw, vh, 560, 330, 'rgba(251, 191, 36, 0.7)');
  const cx = x + 280;
  ctx.textAlign = 'center';

  ctx.save();
  ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#fde68a';
  ctx.font = '700 36px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('MISSION COMPLETE', cx, y + 58);
  ctx.restore();

  ctx.fillStyle = '#dbeafe';
  ctx.font = '13px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('All six worlds charted. The charts are home.', cx, y + 92);

  // Stats grid.
  const stats = [
    ['Time', fmtTime(state.elapsed)],
    ['Hull', `${Math.round(state.hull)}%`],
    ['Fuel', `${Math.round(state.fuel.value)}%`],
    ['He-3', `${state.resources.he3}`],
    ['Titanium', `${state.resources.ti}`],
    ['Credits', `${state.resources.credits}`],
    ['Discoveries', `${state.discoveries}`],
    ['Final score', `${state.score}`],
  ];
  ctx.font = '13px ui-monospace, Menlo, Consolas, monospace';
  for (let i = 0; i < stats.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const sx = x + 90 + col * 260;
    const sy = y + 130 + row * 30;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8ea3c2';
    ctx.fillText(stats[i][0], sx, sy);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(stats[i][1], sx + 150, sy);
  }

  ctx.fillStyle = '#dbeafe';
  ctx.textAlign = 'center';
  ctx.fillText('The Kestrel sector is mapped — thanks to you, pilot.', cx, y + 272);

  const pulse = 0.6 + 0.4 * Math.sin(state.t * 3.2);
  ctx.fillStyle = `rgba(251, 191, 36, ${pulse})`;
  ctx.font = '700 14px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Press R to fly again', cx, y + 306);
}

export function drawFailedScreen(ctx, state, vw, vh) {
  const { x, y } = glassCard(ctx, vw, vh, 520, 250, 'rgba(251, 113, 133, 0.7)');
  const cx = x + 260;
  ctx.textAlign = 'center';

  ctx.save();
  ctx.shadowColor = 'rgba(251, 113, 133, 0.85)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#fda4af';
  ctx.font = '700 32px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('MISSION FAILED', cx, y + 56);
  ctx.restore();

  ctx.fillStyle = '#dbeafe';
  ctx.font = '13px ui-monospace, Menlo, Consolas, monospace';
  if (state.failReason === 'hull') {
    ctx.fillText('The LUMEN broke apart on the rocks of the Kestrel sector.', cx, y + 96);
    ctx.fillText('Hull integrity reached zero.', cx, y + 118);
  } else {
    ctx.fillText('The LUMEN drifted dark, out of fuel, far from any world.', cx, y + 96);
    ctx.fillText('Scan worlds to scoop fuel before the tanks run dry.', cx, y + 118);
  }
  ctx.fillStyle = '#8ea3c2';
  ctx.fillText(`Worlds charted: ${state.discoveries} / 6 · Score ${state.score}`, cx, y + 156);

  const pulse = 0.6 + 0.4 * Math.sin(state.t * 3.2);
  ctx.fillStyle = `rgba(251, 191, 36, ${pulse})`;
  ctx.font = '700 14px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Press R to retry', cx, y + 196);
}

export function drawPaused(ctx, vw, vh) {
  ctx.fillStyle = 'rgba(3, 5, 14, 0.55)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#dbeafe';
  ctx.font = '700 26px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('PAUSED', vw / 2, vh / 2 - 8);
  ctx.fillStyle = '#8ea3c2';
  ctx.font = '12px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Press P to resume', vw / 2, vh / 2 + 18);
}
