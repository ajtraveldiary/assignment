// The math behind pull-to-refresh: how far the indicator follows the finger, and when letting go reloads.

/** Once the indicator has dropped this far, letting go reloads the sheet. */
export const PULL_TRIGGER_PX = 64;
/** The indicator never drops further than this, however far the finger goes. */
export const PULL_MAX_PX = 96;
/** The indicator moves this fraction of the finger's travel, so the pull feels weighted. */
const RESISTANCE = 0.5;

/** How far the indicator has dropped for a finger that has moved `dy` px down since touching. */
export function pullDistance(dy: number): number {
  if (dy <= 0) return 0;
  return Math.min(PULL_MAX_PX, dy * RESISTANCE);
}

export function pullTriggers(distance: number): boolean {
  return distance >= PULL_TRIGGER_PX;
}
