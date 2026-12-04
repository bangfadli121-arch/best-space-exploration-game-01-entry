// Fuel: the route decision. Thrusting burns it, finishing a scan scoops more
// back. There is no free regeneration — a pilot who burns fuel with no plan
// gets stranded.
import { FUEL, SCAN } from '../config.js';

export function makeFuel() {
  return { value: FUEL.start, stranded: 0 };
}

// Returns true while the ship may thrust.
export function drainFuel(fuel, thrusting, dt) {
  if (thrusting && fuel.value > 0) {
    fuel.value = Math.max(0, fuel.value - FUEL.drainPerSecond * dt);
  }
  if (fuel.value <= 0) {
    fuel.stranded += dt;
  } else {
    fuel.stranded = 0;
  }
  return fuel.value > 0;
}

export function scoopFuel(fuel) {
  fuel.value = Math.min(100, fuel.value + SCAN.fuelBonus);
  fuel.stranded = 0;
}

// Seconds of drifting on empty before the mission is declared failed.
export const STRANDED_LIMIT = 4;
