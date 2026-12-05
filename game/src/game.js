/* STARLIGHT DRIFT v4 — game core.
   Fly the LUMEN, chart 6 worlds (120 He-3 + 60 Ti), dock at Haven
   Ring to win. Fixed timestep (1/60), seeded everything, no
   Math.random. Shot mode (?shot=cover|scan|dock|complete) stages a
   deterministic save-state and renders one frame — that is how the
   screenshots are taken, from the real game loop.
   v4 gameplay additions: asteroids damage the hull (6 per hit, with
   bounce, screen shake and a red edge flash), supply caches restore
   +25 fuel, and scanning draws a bright beam from the ship to the
   world — the scan is something you SEE, not just a ring. */
(function () {
  'use strict';
  var R = SD.random, CFG = SD.data;

  var DT = 1 / 60;
  var canvas = null, ctx = null;
  var vw = 1280, vh = 480, dpr = 1;

  var state = null;
  var cam = { x: 0, y: 0, z: 0.7 };
  var keys = {};
  var trail = [];
  var rafId = 0, acc = 0, lastTs = 0;
  var shotMode = false, ready = false;
  var params = {};

  function worldById(id) {
    for (var i = 0; i < CFG.WORLDS.length; i++) if (CFG.WORLDS[i].id === id) return CFG.WORLDS[i];
    return null;
  }

  function freshState() {
    return {
      t: 0, fuel: 100, hull: 100, he3: 0, ti: 0, credits: 0, score: 0,
      charted: {}, chartedCount: 0, navTarget: null,
      scan: null, complete: false, failed: false, paused: false, cinema: false,
      shake: 0, flash: 0, invuln: 0, heroScale: 0,
      log: [],
      ship: { x: 1450, y: 1150, vx: 0, vy: 0, angle: -0.5, thrust: 0, boost: false, turning: 0 }
    };
  }

  function baseZoom() {
    return R.clamp(Math.min(vw / 1500, vh / 650), 0.5, 1.05);
  }

  // Place the camera so a world point lands at a screen position.
  function placeCameraFor(wx, wy, sx, sy, zoom) {
    cam.z = zoom;
    cam.x = wx - (sx - vw / 2) / zoom;
    cam.y = wy - (sy - vh / 2) / zoom;
  }
  function worldFromScreen(sx, sy) {
    return { x: cam.x + (sx - vw / 2) / cam.z, y: cam.y + (sy - vh / 2) / cam.z };
  }
  function toScreen(wx, wy) {
    return { x: (wx - cam.x) * cam.z + vw / 2, y: (wy - cam.y) * cam.z + vh / 2 };
  }

  function dist(ax, ay, bx, by) {
    var dx = ax - bx, dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function chartWorld(def) {
    if (state.charted[def.id]) return;
    state.charted[def.id] = true;
    state.chartedCount++;
    state.he3 += def.he3;
    state.ti += def.ti;
    state.credits += def.cr;
    state.score += def.score;
    SD.cockpit.log(state, def.name + ' charted — ' + def.sub, 'ok');
    SD.cockpit.log(state, '+' + def.he3 + ' He-3 · +' + def.ti + ' Ti · +' + def.cr + ' Credits', 'gain');
    SD.cockpit.toast(def.name + ' CHARTED  +' + def.he3 + ' He-3  +' + def.ti + ' Ti', 'ok');
    if (state.chartedCount >= 6) {
      SD.cockpit.log(state, 'ALL WORLDS CHARTED — dock at Haven Ring', 'warn');
      SD.cockpit.toast('ALL WORLDS CHARTED — RETURN TO HAVEN RING', 'warn');
    }
  }

  function hitAsteroid(rock) {
    if (state.invuln > 0 || state.complete || state.failed) return;
    state.hull = Math.max(0, state.hull - 6);
    state.invuln = 1.5;
    state.shake = 1;
    state.flash = 1;
    // Bounce: push the ship away from the rock along the normal.
    var nx = state.ship.x - rock.x, ny = state.ship.y - rock.y;
    var nl = Math.sqrt(nx * nx + ny * ny) || 1;
    nx /= nl; ny /= nl;
    var vn = state.ship.vx * nx + state.ship.vy * ny;
    state.ship.vx -= 2 * vn * nx;
    state.ship.vy -= 2 * vn * ny;
    state.ship.vx *= 0.5; state.ship.vy *= 0.5;
    state.ship.x = rock.x + nx * (rock.r + 22);
    state.ship.y = rock.y + ny * (rock.r + 22);
    SD.cockpit.log(state, 'Hull hit — asteroid strike, -6 hull', 'warn');
    SD.cockpit.toast('HULL -6 — ASTEROID STRIKE', 'warn');
    if (state.hull <= 0) failMission();
  }

  function failMission() {
    state.failed = true;
    state.scan = null;
    SD.cockpit.log(state, 'Hull destroyed — LUMEN lost', 'warn');
    var ov = document.getElementById('failOverlay');
    if (ov) ov.classList.add('visible');
  }

  function step(dt) {
    if (state.complete || state.failed || state.paused) return;
    state.t += dt;
    if (state.invuln > 0) state.invuln -= dt;
    state.shake *= Math.pow(0.02, dt);
    state.flash *= Math.pow(0.05, dt);
    var sh = state.ship;
    // Steering.
    var turn = 0;
    if (keys.ArrowLeft || keys.KeyA) turn -= 1;
    if (keys.ArrowRight || keys.KeyD) turn += 1;
    sh.turning = turn;
    sh.angle += turn * CFG.SHIP.turn * dt;
    // Thrust.
    var thrusting = !!(keys.ArrowUp || keys.KeyW);
    sh.boost = !!(keys.ShiftLeft || keys.ShiftRight) && thrusting;
    sh.thrust = thrusting ? 1 : 0;
    if (thrusting && state.fuel > 0) {
      var acc = CFG.SHIP.accel * (sh.boost ? CFG.SHIP.boostMul : 1);
      sh.vx += Math.cos(sh.angle) * acc * dt;
      sh.vy += Math.sin(sh.angle) * acc * dt;
      state.fuel = Math.max(0, state.fuel - CFG.SHIP.fuelDrain * (sh.boost ? 2 : 1) * dt);
    }
    // Brake.
    if (keys.ArrowDown || keys.KeyS) {
      sh.vx *= Math.pow(0.12, dt);
      sh.vy *= Math.pow(0.12, dt);
    }
    // Drag + clamp.
    var damp = Math.pow(1 - CFG.SHIP.damping, dt);
    sh.vx *= damp; sh.vy *= damp;
    var sp = Math.sqrt(sh.vx * sh.vx + sh.vy * sh.vy);
    if (sp > CFG.SHIP.maxSpeed) {
      sh.vx *= CFG.SHIP.maxSpeed / sp;
      sh.vy *= CFG.SHIP.maxSpeed / sp;
    }
    sh.x = R.clamp(sh.x + sh.vx * dt, 500, 5300);
    sh.y = R.clamp(sh.y + sh.vy * dt, 200, 3000);

    // Trail (rebuilt every frame from world positions).
    trail.unshift({ x: sh.x, y: sh.y });
    if (trail.length > 14) trail.length = 14;

    // Supply caches: fly through one for +25 fuel.
    var caches = SD.field.caches();
    for (var ci = 0; ci < caches.length; ci++) {
      var c = caches[ci];
      if (c.taken) continue;
      if (dist(sh.x, sh.y, c.x, c.y) < CFG.CACHE_RADIUS + 20) {
        c.taken = true;
        state.fuel = Math.min(100, state.fuel + CFG.CACHE_FUEL);
        SD.cockpit.log(state, 'Supply cache — +25 fuel', 'gain');
        SD.cockpit.toast('SUPPLY CACHE  +25 FUEL', 'ok');
      }
    }

    // Asteroids: solid rock, hull damage on contact.
    var rocks = SD.field.rocks();
    for (var ri = 0; ri < rocks.length; ri++) {
      var rk = rocks[ri];
      if (dist(sh.x, sh.y, rk.x, rk.y) < rk.r + 18) hitAsteroid(rk);
      if (state.failed) return;
    }

    // Scanning: hold near an uncharted world at low speed.
    var speed = Math.sqrt(sh.vx * sh.vx + sh.vy * sh.vy);
    var near = null, nearD = 1e9;
    for (var i = 0; i < CFG.WORLDS.length; i++) {
      var d = CFG.WORLDS[i];
      var dd = dist(sh.x, sh.y, d.x, d.y);
      if (dd < d.r + CFG.SCAN_RANGE && dd < nearD) { near = d; nearD = dd; }
    }
    if (near && !state.charted[near.id] && speed < 70) {
      if (!state.scan || state.scan.id !== near.id) state.scan = { id: near.id, p: 0 };
      state.scan.p += dt / CFG.SCAN_TIME;
      if (state.scan.p >= 1) {
        state.scan = null;
        chartWorld(near);
      }
    } else {
      state.scan = null;
    }

    // Camera follows the ship (not in shot mode — staging pins it).
    if (!shotMode) {
      var tz = baseZoom() * (state.cinema ? 1.15 + 0.02 * Math.sin(state.t * 0.35) : 1);
      cam.z += (tz - cam.z) * 0.06;
      cam.x += (sh.x - cam.x) * 0.08;
      cam.y += (sh.y - cam.y) * 0.08;
    }
  }

  function tryDock() {
    if (state.chartedCount < 6 || state.complete || state.failed) return false;
    var hv = CFG.HAVEN;
    var sh = state.ship;
    var spd = Math.sqrt(sh.vx * sh.vx + sh.vy * sh.vy);
    if (dist(sh.x, sh.y, hv.x, hv.y) < CFG.DOCK_RANGE && spd < 60) {
      win();
      return true;
    }
    return false;
  }

  function win() {
    state.complete = true;
    state.scan = null;
    SD.cockpit.log(state, 'ALL WORLDS CHARTED — docked home', 'ok');
    var s = document.getElementById('completeStats');
    if (s) {
      s.innerHTML =
        '<div><span>Time</span><b>' + SD.cockpit.fmtTime(state.t) + '</b></div>' +
        '<div><span>Hull</span><b>' + Math.round(state.hull) + '%</b></div>' +
        '<div><span>Fuel</span><b>' + Math.round(state.fuel) + '%</b></div>' +
        '<div><span>He-3</span><b>' + state.he3 + '</b></div>' +
        '<div><span>Titanium</span><b>' + state.ti + '</b></div>' +
        '<div><span>Credits</span><b>' + state.credits + '</b></div>' +
        '<div><span>Discoveries</span><b>6</b></div>' +
        '<div><span>Final score</span><b>' + state.score + '</b></div>';
    }
    var ov = document.getElementById('completeOverlay');
    if (ov) ov.classList.add('visible');
  }

  function cycleNav() {
    var cands = [];
    for (var i = 0; i < CFG.WORLDS.length; i++) {
      if (!state.charted[CFG.WORLDS[i].id]) cands.push(CFG.WORLDS[i].id);
    }
    if (state.chartedCount >= 6) cands.push('HAVEN');
    if (!cands.length) return;
    var idx = cands.indexOf(state.navTarget);
    state.navTarget = cands[(idx + 1) % cands.length];
    SD.starmap.setNav(state.navTarget === 'HAVEN' ? null : state.navTarget);
    SD.cockpit.toast('COURSE SET: ' + state.navTarget, 'info');
    SD.cockpit.log(state, 'Course set: ' + state.navTarget, 'sys');
  }

  function setNav(id) {
    state.navTarget = id;
    SD.cockpit.toast('COURSE SET: ' + id, 'info');
  }

  function toggleCinema() {
    state.cinema = !state.cinema;
    document.body.classList.toggle('cinema', state.cinema);
    SD.cockpit.toast(state.cinema ? 'CINEMA MODE — C TO RESTORE HUD' : 'HUD RESTORED', 'info');
  }

  function drawHaven() {
    var hv = CFG.HAVEN;
    var p = toScreen(hv.x, hv.y);
    var r = hv.r * cam.z;
    if (p.x < -r * 2 || p.x > vw + r * 2 || p.y < -r * 2 || p.y > vh + r * 2) return;
    // Dock range ring (only when unlocked).
    if (state.chartedCount >= 6) {
      ctx.strokeStyle = 'rgba(255,217,160,' + (0.35 + 0.2 * Math.sin(state.t * 3)).toFixed(3) + ')';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, (hv.r + CFG.DOCK_RANGE) * cam.z * 0.42, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    // Station: outer torus + hub + spokes.
    ctx.save();
    ctx.translate(p.x, p.y);
    var glow = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.5);
    glow.addColorStop(0, 'rgba(255,217,160,0.20)');
    glow.addColorStop(1, 'rgba(255,217,160,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c8d4e8';
    ctx.lineWidth = Math.max(2, r * 0.14);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#7a8aa5';
    ctx.lineWidth = Math.max(1.5, r * 0.07);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.stroke();
    for (var s = 0; s < 4; s++) {
      var a = (s / 4) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
      ctx.lineTo(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8eef7';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7fe8ff';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2); ctx.fill();
    // Dock lights.
    var blink = Math.sin(state.t * 4) > 0;
    ctx.fillStyle = blink ? '#ffd9a0' : 'rgba(255,217,160,0.3)';
    for (var li = 0; li < 4; li++) {
      var la = (li / 4) * Math.PI * 2 + 0.4;
      ctx.beginPath(); ctx.arc(Math.cos(la) * r, Math.sin(la) * r, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText('HAVEN RING', p.x, p.y + r + 18);
  }

  // The scan beam: a bright line from the ship's nose to the world
  // being scanned, with pulses running along it. The scan is
  // something you SEE, not just a ring.
  function drawScanBeam() {
    if (!state.scan) return;
    var def = worldById(state.scan.id);
    var a = toScreen(state.ship.x, state.ship.y);
    var b = toScreen(def.x, def.y);
    var nx = Math.cos(state.ship.angle), ny = Math.sin(state.ship.angle);
    var ax = a.x + nx * 46, ay = a.y + ny * 46;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var bg = ctx.createLinearGradient(ax, ay, b.x, b.y);
    bg.addColorStop(0, 'rgba(127,232,255,0.85)');
    bg.addColorStop(0.7, 'rgba(127,232,255,0.35)');
    bg.addColorStop(1, 'rgba(127,232,255,0.12)');
    ctx.strokeStyle = bg;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(b.x, b.y); ctx.stroke();
    // Pulses running down the beam.
    for (var i = 0; i < 3; i++) {
      var u = (state.t * 0.55 + i / 3) % 1;
      var px = ax + (b.x - ax) * u, py = ay + (b.y - ay) * u;
      ctx.fillStyle = 'rgba(220,250,255,0.95)';
      ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawScan() {
    if (!state.scan) return;
    var def = worldById(state.scan.id);
    var p = toScreen(def.x, def.y);
    var r = def.r * cam.z + 26;
    var pct = Math.round(state.scan.p * 100);
    ctx.save();
    // Outer dashed ring.
    ctx.strokeStyle = 'rgba(127,232,255,0.4)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    // Progress arc: thick, glowing, impossible to miss.
    ctx.shadowColor = '#7fe8ff';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#7fe8ff';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + state.scan.p * Math.PI * 2); ctx.stroke();
    ctx.restore();
    var label = 'SCANNING ' + def.name + ' ' + pct + '%';
    var lx = R.clamp(p.x, 130, vw - 130);
    // HUD-safe zone: never under the top bar, never under the bottom
    // pill/hint strip. Above the planet first; below it if there is
    // room; otherwise tucked just under the top bar.
    var ly = p.y - r - 34;
    if (ly < 66) ly = p.y + r + 14;
    if (ly > 376) ly = 66;
    ly = R.clamp(ly, 66, 376);
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    var w = ctx.measureText(label).width + 20;
    ctx.fillStyle = 'rgba(8,16,34,0.78)';
    ctx.fillRect(lx - w / 2, ly, w, 22);
    ctx.strokeStyle = 'rgba(127,232,255,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(lx - w / 2, ly, w, 22);
    ctx.fillStyle = '#7fe8ff';
    ctx.fillText(label, lx, ly + 15);
  }

  function drawNav() {
    if (!state.navTarget || state.complete || state.failed) return;
    var target = state.navTarget === 'HAVEN' ? CFG.HAVEN : worldById(state.navTarget);
    if (!target) return;
    var a = toScreen(state.ship.x, state.ship.y);
    var b = toScreen(target.x, target.y);
    ctx.save();
    ctx.setLineDash([5, 7]);
    ctx.lineDashOffset = -state.t * 20;
    ctx.strokeStyle = 'rgba(255,179,107,0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.setLineDash([]);
    var km = Math.round(dist(state.ship.x, state.ship.y, target.x, target.y) / 10);
    var label = target.name + ' — ' + km + ' km';
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    var w = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(8,16,34,0.8)';
    ctx.fillRect(mx - w / 2, my - 20, w, 18);
    ctx.fillStyle = '#ffb36b';
    ctx.fillText(label, mx, my - 7);
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, vw, vh);
    // Screen shake: deterministic wobble from mission time.
    if (state.shake > 0.01) {
      var shx = state.shake * 6 * Math.sin(state.t * 91);
      var shy = state.shake * 6 * Math.cos(state.t * 83);
      ctx.save();
      ctx.translate(shx, shy);
    }
    SD.sky.draw(ctx, cam, vw, vh, state.t);
    // Planets, far to near (by screen y).
    var order = CFG.WORLDS.slice().sort(function (a, b) { return a.y - b.y; });
    for (var i = 0; i < order.length; i++) {
      var d = order[i];
      var p = toScreen(d.x, d.y);
      var r = d.r * cam.z;
      if (p.x < -r * 2 || p.x > vw + r * 2 || p.y < -r * 2 || p.y > vh + r * 2) continue;
      SD.planets.draw(ctx, d, p.x, p.y, r, state.t);
    }
    drawHaven();
    SD.field.drawComet(ctx, toScreen, vw, vh, state.t, cam.z);
    SD.field.drawRocks(ctx, toScreen, vw, vh, state.t, cam.z);
    SD.field.drawCaches(ctx, toScreen, vw, vh, state.t, cam.z);
    drawNav();
    drawScanBeam();
    // Ship trail + ship.
    var spts = [];
    for (var ti = trail.length - 1; ti >= 0; ti--) {
      spts.push(toScreen(trail[ti].x, trail[ti].y));
    }
    SD.vessel.drawTrail(ctx, spts);
    var sp = toScreen(state.ship.x, state.ship.y);
    // Hero ship never renders smaller than ~70px on screen; staged
    // shots can pin a bigger hero scale.
    var shipScale = state.heroScale > 0
      ? state.heroScale
      : Math.max(1, 70 / (CFG.SHIP.length * cam.z));
    SD.vessel.draw(ctx, sp.x, sp.y, state.ship.angle, state.ship.thrust, state.ship.boost, state.ship.turning, state.t, shipScale);
    drawScan();
    if (state.shake > 0.01) ctx.restore();
    SD.sky.drawForeground(ctx, cam, vw, vh, state.t, Math.floor(state.t * 60), state.flash);
    // HUD + chart.
    SD.cockpit.update(state);
    if (SD.starmap.isOpen()) SD.starmap.draw(state, state.t);
    // Dock prompt.
    var pill = document.getElementById('scanPill');
    if (state.chartedCount >= 6 && !state.complete && !state.failed) {
      var hv = CFG.HAVEN;
      var spd = Math.sqrt(state.ship.vx * state.ship.vx + state.ship.vy * state.ship.vy);
      if (dist(state.ship.x, state.ship.y, hv.x, hv.y) < CFG.DOCK_RANGE + 120 && spd < 90) {
        SD.cockpit.scanPill('E — DOCK AT HAVEN RING');
      } else if (!state.scan) {
        SD.cockpit.scanPill(null);
      }
    } else if (!state.scan) {
      SD.cockpit.scanPill(null);
    }
    if (state.scan) {
      SD.cockpit.scanPill('SCANNING ' + state.scan.id + ' — HOLD POSITION');
    }
  }

  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    if (!lastTs) lastTs = ts;
    var elapsed = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    acc += elapsed;
    while (acc >= DT) { step(DT); acc -= DT; }
    render();
  }

  function resize() {
    vw = window.innerWidth; vh = window.innerHeight;
    canvas.width = vw; canvas.height = vh;
    canvas.style.width = vw + 'px'; canvas.style.height = vh + 'px';
  }

  // ---- Shot staging (deterministic save-states for screenshots) ----
  function stageShot(name) {
    var z = 0.62;
    function placeWorld(id, sx, sy, zoom) {
      var d = worldById(id);
      placeCameraFor(d.x, d.y, sx, sy, zoom);
      return d;
    }
    function placeShip(sx, sy, angleDeg, heroScale) {
      var w = worldFromScreen(sx, sy);
      state.ship.x = w.x; state.ship.y = w.y;
      state.ship.angle = angleDeg * Math.PI / 180;
      state.ship.vx = 0; state.ship.vy = 0;
      state.ship.thrust = 1;
      state.heroScale = heroScale || 0;
      // Seed a short trail behind the ship.
      trail = [];
      for (var i = 1; i <= 10; i++) {
        trail.push({
          x: w.x - Math.cos(state.ship.angle) * i * 16,
          y: w.y - Math.sin(state.ship.angle) * i * 16
        });
      }
    }
    function grant(ids) {
      for (var i = 0; i < ids.length; i++) {
        var d = worldById(ids[i]);
        state.charted[d.id] = true;
        state.chartedCount++;
        state.he3 += d.he3; state.ti += d.ti;
        state.credits += d.cr; state.score += d.score;
      }
    }
    function seedLog(lines) {
      state.log = [];
      for (var i = lines.length - 1; i >= 0; i--) {
        state.log.push({ t: state.t, text: lines[i][0], kind: lines[i][1] });
      }
      var box = document.getElementById('logList');
      if (box) {
        var html = '';
        for (var j = 0; j < state.log.length; j++) {
          html += '<div class="logline ' + state.log[j].kind + '">' + state.log[j].text + '</div>';
        }
        box.innerHTML = html;
      }
    }
    if (name === 'cover') {
      // HERO frame: KORVATH fills the left, the LUMEN is big and
      // bright at centre-right with plume + scan beam running to
      // the planet, the sun flares top-right, a supply cache glows
      // on the ship's lane and the comet crosses mid-frame.
      placeWorld('KORVATH', 400, 250, 0.5);
      placeShip(880, 300, 195, 1.5);
      // Park a cache on the lane so the frame shows the fuel game.
      // Screen (1010, 380): clear of the log/mission panels (x < 1060)
      // and clear of the hint strip below.
      var caches = SD.field.caches();
      if (caches.length > 1) {
        var cw = worldFromScreen(1010, 380);
        caches[1].x = cw.x; caches[1].y = cw.y; caches[1].taken = false;
      }
      // t = 204 puts the comet in open sky (screen ~712, 155), clear
      // of the planet disc and the sun.
      state.t = 204; state.fuel = 64; state.hull = 88;
      state.navTarget = 'KORVATH';
      SD.starmap.setNav('KORVATH');
      grant(['VESKAR', 'THALASSA']);
      state.scan = { id: 'KORVATH', p: 0.62 };
      seedLog([
        ['Course set: KORVATH — 95 km', 'sys'],
        ['+12 He-3 · +26 Titanium', 'gain'],
        ['VESKAR charted — rust deserts', 'ok'],
        ['+22 He-3 · +80 Credits', 'gain'],
        ['THALASSA charted — endless ocean', 'ok']
      ]);
    } else if (name === 'scan') {
      placeWorld('MYRRH', 770, 240, z);
      placeShip(430, 300, -8, 1.3);
      state.t = 342; state.fuel = 92; state.hull = 92;
      state.navTarget = 'MYRRH';
      SD.starmap.setNav('MYRRH');
      grant(['VESKAR', 'THALASSA', 'KORVATH']);
      state.scan = { id: 'MYRRH', p: 0.70 };
      seedLog([
        ['MYRRH in range — scanning…', 'sys'],
        ['VESKAR charted — rust deserts', 'ok'],
        ['THALASSA charted — endless ocean', 'ok'],
        ['+48 He-3 · +120 Credits', 'gain'],
        ['KORVATH charted — helium clouds', 'ok']
      ]);
    } else if (name === 'dock') {
      cam.z = 0.7;
      placeCameraFor(CFG.HAVEN.x, CFG.HAVEN.y, 560, 300, 0.7);
      placeShip(830, 330, 195, 1.3);
      // One rock drifting into the frame so the hazard reads.
      var rocks = SD.field.rocks();
      if (rocks.length > 5) {
        var rw = worldFromScreen(300, 150);
        rocks[5].x = rw.x; rocks[5].y = rw.y;
      }
      state.t = 492; state.fuel = 42; state.hull = 81;
      state.navTarget = 'HAVEN';
      grant(['VESKAR', 'THALASSA', 'KORVATH', 'MYRRH', 'CINDER', 'PALE ECHO']);
      seedLog([
        ['KORVATH charted — helium clouds', 'ok'],
        ['MYRRH charted — xenocrystal spores', 'ok'],
        ['CINDER charted — lava rivers', 'ok'],
        ['+30 He-3 · +10 Titanium', 'gain'],
        ['PALE ECHO charted — humming ice', 'ok'],
        ['ALL WORLDS CHARTED — dock at Haven Ring', 'warn']
      ]);
    } else if (name === 'complete') {
      cam.z = 0.7;
      placeCameraFor(CFG.HAVEN.x, CFG.HAVEN.y, 560, 300, 0.7);
      placeShip(830, 330, 195, 1.3);
      state.t = 524; state.fuel = 42; state.hull = 81;
      grant(['VESKAR', 'THALASSA', 'KORVATH', 'MYRRH', 'CINDER', 'PALE ECHO']);
      seedLog([
        ['THALASSA charted — endless ocean', 'ok'],
        ['KORVATH charted — helium clouds', 'ok'],
        ['MYRRH charted — xenocrystal spores', 'ok'],
        ['CINDER charted — lava rivers', 'ok'],
        ['PALE ECHO charted — humming ice', 'ok']
      ]);
      // win() logs 'ALL WORLDS CHARTED — docked home' itself, so the
      // seeded log stops at PALE ECHO — no duplicated line.
      win();
    }
  }

  function init() {
    var q = new URLSearchParams(window.location.search);
    params.shot = q.get('shot');
    params.cinema = q.get('cinema') === '1';
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    state = freshState();
    SD.field.seedField();
    SD.sky.build();
    SD.planets.build();
    SD.starmap.build();
    SD.cockpit.build();
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', function (ev) {
      if (ev.code === 'Tab') { ev.preventDefault(); cycleNav(); return; }
      keys[ev.code] = true;
      if (ev.code === 'KeyM') SD.starmap.toggle();
      if (ev.code === 'KeyC') toggleCinema();
      if (ev.code === 'KeyE') tryDock();
      if (ev.code === 'KeyR' && (state.complete || state.failed)) window.location.reload();
      if (ev.code === 'Escape' && SD.starmap.isOpen()) SD.starmap.close();
      if (ev.code === 'KeyP') state.paused = !state.paused;
    });
    window.addEventListener('keyup', function (ev) { keys[ev.code] = false; });

    // Boot straight into gameplay (no title screen): the cover frame
    // IS the first frame.
    cam.x = state.ship.x; cam.y = state.ship.y;
    cam.z = baseZoom();
    SD.cockpit.log(state, 'LUMEN online — chart the Kestrel sector', 'sys');
    SD.cockpit.log(state, 'Course set: VESKAR', 'sys');

    if (params.shot) {
      shotMode = true;
      stageShot(params.shot);
      if (params.cinema) { state.cinema = true; document.body.classList.add('cinema'); }
      render();
      ready = true;
      window.__game.ready = true;
    } else {
      if (params.cinema) toggleCinema();
      requestAnimationFrame(loop);
      ready = true;
      window.__game.ready = true;
    }
  }

  // Debug / verification hooks (used by the Playwright checks only).
  window.__game = {
    ready: false,
    version: 'v4-round2',
    state: function () { return state; },
    starmapInfo: function () { return SD.starmap.info(state); },
    hudRects: function () {
      var out = {};
      var ids = ['topLeft', 'cargoBar', 'topRight', 'logPanel', 'missionPanel', 'radarPanel', 'hintStrip'];
      for (var i = 0; i < ids.length; i++) {
        var n = document.getElementById(ids[i]);
        if (!n) continue;
        var r = n.getBoundingClientRect();
        out[ids[i]] = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
      }
      return out;
    },
    debug: {
      teleport: function (x, y) { state.ship.x = x; state.ship.y = y; state.ship.vx = 0; state.ship.vy = 0; },
      chartAll: function () {
        for (var i = 0; i < CFG.WORLDS.length; i++) chartWorld(CFG.WORLDS[i]);
      },
      setFuel: function (v) { state.fuel = v; },
      setHull: function (v) { state.hull = v; },
      openChart: function () { SD.starmap.show(); },
      closeChart: function () { SD.starmap.close(); }
    }
  };

  window.SD = window.SD || {};
  SD.game = {
    init: init, setNav: setNav, tryDock: tryDock,
    state: function () { return state; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
