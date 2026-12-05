/* STARLIGHT DRIFT v4 — cockpit HUD (DOM over canvas, so text stays
   crisp in screenshots). Chamfered glass panels, cyan hairlines,
   small-caps labels, monospace numerals, segmented fuel/hull gauges,
   rotating radar sweep, color-coded discovery log. Panels live in
   fixed HUD-safe zones: nothing overlaps at 1280x720 or 1280x480.
   v4: the radar draws brighter blips, a ship triangle instead of a
   dot, and a dashed line to the nav target — the bottom-left panel
   was the emptiest corner of the v3 cover. */
(function () {
  'use strict';
  var R = SD.random, CFG = SD.data;

  var els = {};
  var radar = null, rctx = null;
  var lastVals = {};

  function el(id) { return document.getElementById(id); }

  function segBar(id, pct) {
    var bar = el(id);
    if (!bar) return;
    var cells = bar.children;
    var filled = Math.round(R.clamp(pct, 0, 100) / 10);
    for (var i = 0; i < cells.length; i++) {
      cells[i].className = 'cell' + (i < filled ? ' on' : '');
      if (pct < 20 && i < filled) cells[i].className += ' low';
    }
  }

  function pulse(id, val) {
    if (lastVals[id] === val) return;
    lastVals[id] = val;
    var n = el(id);
    if (!n) return;
    n.textContent = val;
    n.classList.remove('pulse');
    void n.offsetWidth;
    n.classList.add('pulse');
  }

  function build() {
    els.title = el('hudTitle');
    radar = el('radarCanvas');
    if (radar) rctx = radar.getContext('2d');
    radar.addEventListener('click', function () { SD.starmap.show(); });
    // Segmented bars: 10 cells each.
    [['fuelBar'], ['hullBar']].forEach(function (pair) {
      var bar = el(pair[0]);
      for (var i = 0; i < 10; i++) {
        var c = document.createElement('i');
        c.className = 'cell';
        bar.appendChild(c);
      }
    });
  }

  function fmtTime(sec) {
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return 'T+' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function update(state) {
    pulse('hudTimer', fmtTime(state.t));
    pulse('he3Val', state.he3 + '/' + CFG.QUOTA.he3);
    pulse('tiVal', state.ti + '/' + CFG.QUOTA.ti);
    pulse('crVal', '' + state.credits);
    pulse('scoreVal', '' + state.score);
    pulse('worldsVal', state.chartedCount + '/6');
    pulse('fuelVal', Math.round(state.fuel) + '%');
    pulse('hullVal', Math.round(state.hull) + '%');
    segBar('fuelBar', state.fuel);
    segBar('hullBar', state.hull);
    // Mission checklist.
    var list = el('missionList');
    if (list && list._key !== state.chartedCount + '|' + state.navTarget) {
      list._key = state.chartedCount + '|' + state.navTarget;
      var html = '';
      for (var i = 0; i < CFG.WORLDS.length; i++) {
        var d = CFG.WORLDS[i];
        var done = !!state.charted[d.id];
        var nav = state.navTarget === d.id;
        html += '<div class="mrow' + (done ? ' done' : '') + (nav ? ' nav' : '') + '">' +
          '<span class="tick">' + (done ? '✓' : '○') + '</span>' +
          '<span class="mname">' + d.name + '</span>' +
          '<span class="mreward">' + (done ? 'charted' : '+' + d.he3 + ' He-3 · +' + d.ti + ' Ti') + '</span></div>';
      }
      html += '<div class="mrow haven' + (state.chartedCount >= 6 ? ' open' : '') + '">' +
        '<span class="tick">' + (state.chartedCount >= 6 ? '◆' : '◇') + '</span>' +
        '<span class="mname">HAVEN RING</span>' +
        '<span class="mreward">' + (state.chartedCount >= 6 ? 'dock to win' : 'locked') + '</span></div>';
      list.innerHTML = html;
    }
    // Stockpile footer.
    var foot = el('missionFoot');
    if (foot) {
      foot.innerHTML = 'He-3 stockpile ' + state.he3 + '/' + CFG.QUOTA.he3 +
        '<br>Titanium stockpile ' + state.ti + '/' + CFG.QUOTA.ti +
        '<br><span class="dim">' + (state.chartedCount >= 6
          ? 'Then dock at Haven Ring.'
          : 'Chart all 6 worlds to unlock Haven.') + '</span>';
    }
    drawRadar(state);
  }

  function drawRadar(state) {
    if (!rctx) return;
    var W = radar.width, H = radar.height;
    var cx = W / 2, cy = H / 2;
    rctx.clearRect(0, 0, W, H);
    rctx.fillStyle = 'rgba(6,12,28,0.72)';
    rctx.fillRect(0, 0, W, H);
    // Range rings, scaled to the canvas so they never clip.
    var R0 = Math.min(W, H) / 2 - 6;
    rctx.strokeStyle = 'rgba(127,232,255,0.18)';
    rctx.lineWidth = 1;
    rctx.beginPath(); rctx.arc(cx, cy, R0 * 0.37, 0, Math.PI * 2); rctx.stroke();
    rctx.beginPath(); rctx.arc(cx, cy, R0 * 0.69, 0, Math.PI * 2); rctx.stroke();
    rctx.beginPath(); rctx.arc(cx, cy, R0 * 0.98, 0, Math.PI * 2); rctx.stroke();
    // Sweep.
    var sa = state.t * 1.4;
    rctx.save();
    rctx.translate(cx, cy);
    rctx.rotate(sa);
    var grad = rctx.createLinearGradient(0, 0, R0, 0);
    grad.addColorStop(0, 'rgba(127,232,255,0.5)');
    grad.addColorStop(1, 'rgba(127,232,255,0)');
    rctx.fillStyle = grad;
    rctx.beginPath(); rctx.moveTo(0, 0); rctx.arc(0, 0, R0, -0.5, 0.12); rctx.closePath(); rctx.fill();
    rctx.restore();
    // Blips: planets bright until charted, Haven diamond, caches amber.
    var span = 2600; // world units across the radar
    function toRadar(wx, wy) {
      return {
        x: cx + (wx - state.ship.x) / span * (W - 16),
        y: cy + (wy - state.ship.y) / span * (H - 16)
      };
    }
    // Nav line first (under the blips).
    if (state.navTarget) {
      var tgt = state.navTarget === 'HAVEN' ? CFG.HAVEN : null;
      if (!tgt) {
        for (var wi = 0; wi < CFG.WORLDS.length; wi++) {
          if (CFG.WORLDS[wi].id === state.navTarget) tgt = CFG.WORLDS[wi];
        }
      }
      if (tgt) {
        var tp = toRadar(tgt.x, tgt.y);
        rctx.setLineDash([3, 3]);
        rctx.strokeStyle = 'rgba(255,179,107,0.8)';
        rctx.lineWidth = 1;
        rctx.beginPath(); rctx.moveTo(cx, cy); rctx.lineTo(tp.x, tp.y); rctx.stroke();
        rctx.setLineDash([]);
      }
    }
    var caches = SD.field.caches();
    for (var ci = 0; ci < caches.length; ci++) {
      if (caches[ci].taken) continue;
      var cp = toRadar(caches[ci].x, caches[ci].y);
      if (cp.x < 3 || cp.x > W - 3 || cp.y < 3 || cp.y > H - 3) continue;
      rctx.fillStyle = '#ffb36b';
      rctx.fillRect(cp.x - 2, cp.y - 2, 4, 4);
    }
    for (var i = 0; i < CFG.WORLDS.length; i++) {
      var d = CFG.WORLDS[i];
      var p = toRadar(d.x, d.y);
      if (p.x < 3 || p.x > W - 3 || p.y < 3 || p.y > H - 3) continue;
      if (state.charted[d.id]) {
        rctx.fillStyle = d.accent;
        rctx.beginPath(); rctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2); rctx.fill();
      } else {
        rctx.strokeStyle = 'rgba(207,230,255,0.95)';
        rctx.lineWidth = 1.4;
        rctx.beginPath(); rctx.arc(p.x, p.y, 3, 0, Math.PI * 2); rctx.stroke();
      }
    }
    var hp = toRadar(CFG.HAVEN.x, CFG.HAVEN.y);
    rctx.strokeStyle = '#ffd9a0';
    rctx.lineWidth = 1.4;
    rctx.beginPath();
    rctx.moveTo(hp.x, hp.y - 4); rctx.lineTo(hp.x + 4, hp.y);
    rctx.lineTo(hp.x, hp.y + 4); rctx.lineTo(hp.x - 4, hp.y);
    rctx.closePath(); rctx.stroke();
    // Ship at center: small triangle pointing along its heading.
    rctx.save();
    rctx.translate(cx, cy);
    rctx.rotate(state.ship.angle);
    rctx.fillStyle = '#7fe8ff';
    rctx.beginPath(); rctx.moveTo(6, 0); rctx.lineTo(-4, -4); rctx.lineTo(-2, 0); rctx.lineTo(-4, 4); rctx.closePath(); rctx.fill();
    rctx.restore();
    rctx.strokeStyle = 'rgba(127,232,255,0.6)';
    rctx.beginPath(); rctx.arc(cx, cy, 8, 0, Math.PI * 2); rctx.stroke();
  }

  // Discovery log: newest on top, color-coded, capped at 6 lines.
  function log(state, text, kind) {
    var box = el('logList');
    if (!box) return;
    state.log.unshift({ t: state.t, text: text, kind: kind || 'sys' });
    if (state.log.length > 6) state.log.length = 6;
    var html = '';
    for (var i = 0; i < state.log.length; i++) {
      var e = state.log[i];
      html += '<div class="logline ' + e.kind + '">' + e.text + '</div>';
    }
    box.innerHTML = html;
  }

  var toastTimer = null;
  function toast(text, kind) {
    var t = el('toast');
    if (!t) return;
    t.textContent = text;
    t.className = 'toast show ' + (kind || 'info');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = 'toast'; }, 2600);
  }

  // Scan pill: clamped into the HUD-safe zone, never at the viewport edge.
  function scanPill(text) {
    var p = el('scanPill');
    if (!p) return;
    if (!text) { p.classList.remove('show'); return; }
    p.textContent = text;
    p.classList.add('show');
  }

  window.SD = window.SD || {};
  SD.cockpit = { build: build, update: update, log: log, toast: toast, scanPill: scanPill, fmtTime: fmtTime };
})();
