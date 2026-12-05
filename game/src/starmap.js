/* STARLIGHT DRIFT v4 — sector chart overlay [M].
   The chart shows all 6 worlds (baked planet sprites on a grid), the
   animated dashed route, Haven Ring, supply caches and the ship. ONE
   mapping function (worldToChart) converts world -> chart pixels for
   everything — planets, routes, Haven, caches and ship — so the
   chart can never disagree with itself. Click a world to set it as
   the nav target. */
(function () {
  'use strict';
  var CFG = SD.data;

  var overlay = null, canvas = null, ctx = null;
  var open = false;
  var hit = [];   // {id, x, y, r} screen hit zones, rebuilt each draw
  var navTarget = null;
  var ORDER = ['VESKAR', 'THALASSA', 'KORVATH', 'MYRRH', 'CINDER', 'PALE ECHO'];

  var BOUNDS = { minX: 600, maxX: 5100, minY: 300, maxY: 2900 };

  // THE mapping. Every chart element goes through this one function.
  function worldToChart(wx, wy, cw, ch) {
    var pad = 64;
    var x = pad + (wx - BOUNDS.minX) / (BOUNDS.maxX - BOUNDS.minX) * (cw - pad * 2);
    var y = pad + (wy - BOUNDS.minY) / (BOUNDS.maxY - BOUNDS.minY) * (ch - pad * 2);
    return { x: x, y: y };
  }

  function byId(id) {
    var ps = CFG.WORLDS;
    for (var i = 0; i < ps.length; i++) if (ps[i].id === id) return ps[i];
    return null;
  }

  function build() {
    overlay = document.getElementById('chartOverlay');
    canvas = document.getElementById('chartCanvas');
    ctx = canvas.getContext('2d');
    document.getElementById('chartClose').addEventListener('click', close);
    canvas.addEventListener('click', function (ev) {
      var rect = canvas.getBoundingClientRect();
      var mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
      for (var i = 0; i < hit.length; i++) {
        var h = hit[i];
        var dx = mx - h.x, dy = my - h.y;
        if (dx * dx + dy * dy < h.r * h.r) {
          navTarget = h.id;
          if (window.SD && SD.game) SD.game.setNav(h.id);
          return;
        }
      }
    });
  }

  function isOpen() { return open; }
  function getNav() { return navTarget; }
  function setNav(id) { navTarget = id; }

  function show() {
    if (!overlay) build();
    open = true;
    overlay.classList.add('visible');
  }
  function close() {
    open = false;
    if (overlay) overlay.classList.remove('visible');
  }
  function toggle() { if (open) close(); else show(); }

  function draw(state, t) {
    if (!open || !ctx) return;
    var cw = canvas.width, ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);
    // Deep field + grid.
    ctx.fillStyle = '#070d20';
    ctx.fillRect(0, 0, cw, ch);
    ctx.strokeStyle = 'rgba(110,180,255,0.08)';
    ctx.lineWidth = 1;
    for (var gx = 40; gx < cw; gx += 44) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, ch); ctx.stroke();
    }
    for (var gy = 40; gy < ch; gy += 44) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(cw, gy); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(110,180,255,0.16)';
    ctx.strokeRect(20.5, 20.5, cw - 41, ch - 41);

    hit = [];
    var pts = {};
    // Route: dashed line through the mission order, animated dash.
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -t * 14;
    ctx.strokeStyle = 'rgba(127,232,255,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (var oi = 0; oi < ORDER.length; oi++) {
      var p = worldToChart(byId(ORDER[oi]).x, byId(ORDER[oi]).y, cw, ch);
      pts[ORDER[oi]] = p;
      if (oi === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    var hv = worldToChart(CFG.HAVEN.x, CFG.HAVEN.y, cw, ch);
    pts.HAVEN = hv;
    ctx.lineTo(hv.x, hv.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Nav target: dashed line from ship + pulsing diamond.
    var shipP = worldToChart(state.ship.x, state.ship.y, cw, ch);
    pts.SHIP = shipP;
    if (navTarget) {
      var tp = pts[navTarget] || worldToChart(byId(navTarget).x, byId(navTarget).y, cw, ch);
      ctx.setLineDash([4, 5]);
      ctx.lineDashOffset = -t * 22;
      ctx.strokeStyle = '#ffb36b';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(shipP.x, shipP.y); ctx.lineTo(tp.x, tp.y); ctx.stroke();
      ctx.setLineDash([]);
      var pulse = 10 + 3 * Math.sin(t * 5);
      ctx.strokeStyle = '#ffb36b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tp.x, tp.y - pulse); ctx.lineTo(tp.x + pulse, tp.y);
      ctx.lineTo(tp.x, tp.y + pulse); ctx.lineTo(tp.x - pulse, tp.y);
      ctx.closePath(); ctx.stroke();
    }

    // Supply caches: amber diamonds.
    var caches = SD.field.caches();
    for (var ci = 0; ci < caches.length; ci++) {
      if (caches[ci].taken) continue;
      var cp = worldToChart(caches[ci].x, caches[ci].y, cw, ch);
      ctx.strokeStyle = '#ffb36b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cp.x, cp.y - 5); ctx.lineTo(cp.x + 5, cp.y);
      ctx.lineTo(cp.x, cp.y + 5); ctx.lineTo(cp.x - 5, cp.y);
      ctx.closePath(); ctx.stroke();
    }

    // Planets: baked sprite thumbnails + names + charted ticks.
    for (var i = 0; i < CFG.WORLDS.length; i++) {
      var def = CFG.WORLDS[i];
      var pp = pts[def.id];
      var spr = SD.planets.get(def.id);
      var sz = 46;
      ctx.drawImage(spr.cv, pp.x - sz / 2, pp.y - sz / 2, sz, sz);
      // Ring hint for KORVATH.
      if (def.rings) {
        ctx.strokeStyle = 'rgba(217,203,176,0.7)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(pp.x, pp.y, 34, 8, -0.32, 0, Math.PI * 2); ctx.stroke();
      }
      var charted = state.charted[def.id];
      ctx.font = '600 11px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = charted ? '#5fff8a' : '#9fc2ff';
      ctx.fillText((charted ? '✓ ' : '○ ') + def.name, pp.x + 28, pp.y - 2);
      ctx.font = '10px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(159,194,255,0.65)';
      ctx.fillText(def.sub.toUpperCase(), pp.x + 28, pp.y + 12);
      hit.push({ id: def.id, x: pp.x, y: pp.y, r: 34 });
    }

    // Haven Ring: ring icon + label.
    ctx.strokeStyle = '#ffd9a0';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(hv.x, hv.y, 15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(hv.x, hv.y, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hv.x - 22, hv.y); ctx.lineTo(hv.x + 22, hv.y); ctx.stroke();
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText('◇ HAVEN RING', hv.x + 28, hv.y - 2);
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(255,217,160,0.65)';
    ctx.fillText(state.chartedCount >= 6 ? 'DOCK TO WIN' : 'LOCKED — CHART 6 WORLDS', hv.x + 28, hv.y + 12);
    hit.push({ id: 'HAVEN', x: hv.x, y: hv.y, r: 30 });

    // Ship marker: pulsing cyan triangle, always on top.
    var sa = state.ship.angle;
    ctx.save();
    ctx.translate(shipP.x, shipP.y);
    ctx.rotate(sa);
    ctx.fillStyle = '#7fe8ff';
    ctx.shadowColor = '#7fe8ff'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-4, 0); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.fillStyle = '#7fe8ff';
    ctx.textAlign = 'left';
    ctx.fillText('LUMEN', shipP.x + 14, shipP.y + 4);

    // Footer readout.
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(159,194,255,0.8)';
    ctx.fillText('CLICK A WORLD TO SET NAV  ·  M / ESC TO CLOSE', 28, ch - 16);
    if (navTarget) {
      ctx.fillStyle = '#ffb36b';
      ctx.fillText('COURSE SET: ' + navTarget, cw - 260, ch - 16);
    }
  }

  // Verification helper: what the chart is showing right now.
  function info(state) {
    var cw = canvas ? canvas.width : 0, ch = canvas ? canvas.height : 0;
    var list = [];
    for (var i = 0; i < CFG.WORLDS.length; i++) {
      var p = worldToChart(CFG.WORLDS[i].x, CFG.WORLDS[i].y, cw, ch);
      list.push({ id: CFG.WORLDS[i].id, x: Math.round(p.x), y: Math.round(p.y) });
    }
    var hv = worldToChart(CFG.HAVEN.x, CFG.HAVEN.y, cw, ch);
    var sp = worldToChart(state.ship.x, state.ship.y, cw, ch);
    return {
      open: open, planets: list.length,
      planetPts: list,
      haven: { x: Math.round(hv.x), y: Math.round(hv.y) },
      ship: { x: Math.round(sp.x), y: Math.round(sp.y) },
      nav: navTarget
    };
  }

  window.SD = window.SD || {};
  SD.starmap = {
    build: build, show: show, close: close, toggle: toggle, isOpen: isOpen,
    draw: draw, info: info, getNav: getNav, setNav: setNav, worldToChart: worldToChart
  };
})();
