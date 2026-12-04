// STARLIGHT DRIFT — the survey ship.
// Newtonian drift: thrust accelerates, space drags gently, braking is a
// deliberate burn. The ship draws as a slim dart with a flickering engine
// flame and a soft shield glow when it takes a hit.
import {
  SHIP_ACCEL, SHIP_MAX_SPEED, SHIP_DRAG, SHIP_RADIUS,
  FUEL_MAX, FUEL_THRUST_DRAIN, FUEL_BRAKE_DRAIN, FUEL_SOLAR_TRICKLE,
} from './config.js';
import { clamp } from './rng.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose up
    thrusting: false,
    braking: false,
    flame: 0,
    shieldFlash: 0,
    trail: [],
  };
}

export function stepShip(ship, input, fuel, dt) {
  const ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  ship.thrusting = false;
  ship.braking = false;
  let nextFuel = fuel + FUEL_SOLAR_TRICKLE * dt;

  if ((ix !== 0 || iy !== 0) && fuel > 0) {
    const len = Math.hypot(ix, iy);
    const ax = (ix / len) * SHIP_ACCEL;
    const ay = (iy / len) * SHIP_ACCEL;
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    ship.angle = Math.atan2(ay, ax);
    ship.thrusting = true;
    ship.flame = 1;
    nextFuel -= FUEL_THRUST_DRAIN * dt;
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 6);
  }

  if (input.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1 && fuel > 0) {
      const k = Math.max(0, 1 - (SHIP_ACCEL * 1.6 * dt) / speed);
      ship.vx *= k;
      ship.vy *= k;
      ship.braking = true;
      nextFuel -= FUEL_BRAKE_DRAIN * dt;
    }
  }

  // Gentle drag keeps drift controllable without killing the floaty feel.
  const drag = Math.exp(-SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = clamp(ship.x, 30, 3570);
  ship.y = clamp(ship.y, 30, 2570);
  if (ship.x <= 30 || ship.x >= 3570) ship.vx *= -0.4;
  if (ship.y <= 30 || ship.y >= 2570) ship.vy *= -0.4;

  ship.shieldFlash = Math.max(0, ship.shieldFlash - dt * 2.5);
  ship.trail.push({ x: ship.x, y: ship.y, life: 0.35 });
  if (ship.trail.length > 26) ship.trail.shift();
  for (const dot of ship.trail) dot.life -= dt;
  ship.trail = ship.trail.filter((dot) => dot.life > 0);

  return clamp(nextFuel, 0, FUEL_MAX);
}

export function drawShip(ctx, ship, time) {
  const { x, y, angle } = ship;
  ctx.save();
  ctx.translate(x, y);

  // Soft cyan glow so the little ship reads against dark space.
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  glow.addColorStop(0, 'rgba(87, 230, 255, 0.28)');
  glow.addColorStop(1, 'rgba(87, 230, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();

  // Exhaust trail.
  for (const dot of ship.trail) {
    const a = (dot.life / 0.35) * 0.35;
    ctx.fillStyle = `rgba(87, 230, 255, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(dot.x - x, dot.y - y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Engine flame, flickering with time.
  if (ship.flame > 0.05) {
    const flick = 1 + Math.sin(time * 42) * 0.25 + Math.sin(time * 97) * 0.15;
    const len = 26 * ship.flame * flick;
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(-10, 0, -10 - len, 0);
    grad.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    grad.addColorStop(0.5, 'rgba(255, 120, 50, 0.8)');
    grad.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - len, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-angle);
  }

  ctx.rotate(angle);
  // Hull: slim dart, cyan-white with a dark canopy.
  ctx.fillStyle = '#e8f4ff';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-6, -3);
  ctx.lineTo(-6, 3);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1d6fb8';
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(2, -5);
  ctx.lineTo(-4, -3);
  ctx.lineTo(-4, 3);
  ctx.lineTo(2, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0b1030';
  ctx.beginPath();
  ctx.arc(5, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#57e6ff';
  ctx.beginPath();
  ctx.arc(5, 0, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(-angle);

  // Shield flash after an asteroid hit.
  if (ship.shieldFlash > 0) {
    ctx.strokeStyle = `rgba(255, 107, 107, ${(ship.shieldFlash * 0.9).toFixed(3)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, SHIP_RADIUS + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
