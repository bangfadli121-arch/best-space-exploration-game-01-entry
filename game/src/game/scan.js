// Scanning: hold position near a world and press E. The scan takes a few
// seconds, answers with a progress ring, and pays out the world's resources
// when it completes. Leaving range cancels it.
import { SCAN } from '../config.js';

export function makeScan() {
  return { planet: null, progress: 0 };
}

export function inScanRange(ship, planet) {
  const dx = ship.x - planet.x;
  const dy = ship.y - planet.y;
  return Math.hypot(dx, dy) < planet.radius + SCAN.range;
}

export function startScan(scan, ship, planet) {
  if (planet.charted) return false;
  if (!inScanRange(ship, planet)) return false;
  scan.planet = planet;
  scan.progress = 0;
  return true;
}

// Advances an active scan. Returns 'done' | 'cancelled' | 'running'.
export function updateScan(scan, ship, dt) {
  if (!scan.planet) return 'idle';
  if (!inScanRange(ship, scan.planet)) {
    scan.planet = null;
    scan.progress = 0;
    return 'cancelled';
  }
  scan.progress += dt / SCAN.duration;
  if (scan.progress >= 1) {
    const done = scan.planet;
    scan.planet = null;
    scan.progress = 0;
    return done;
  }
  return 'running';
}
