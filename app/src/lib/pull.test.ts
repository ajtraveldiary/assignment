import { describe, expect, it } from 'vitest';
import { PULL_MAX_PX, PULL_TRIGGER_PX, pullDistance, pullTriggers } from './pull';

describe('pullDistance', () => {
  it('stays at 0 when the finger moves up or not at all', () => {
    expect(pullDistance(0)).toBe(0);
    expect(pullDistance(-40)).toBe(0);
  });

  it('moves the indicator half as far as the finger', () => {
    expect(pullDistance(40)).toBe(20);
    expect(pullDistance(100)).toBe(50);
  });

  it('never goes past the cap', () => {
    expect(pullDistance(10_000)).toBe(PULL_MAX_PX);
  });
});

describe('pullTriggers', () => {
  it('reloads only once the indicator reaches the trigger point', () => {
    expect(pullTriggers(PULL_TRIGGER_PX - 1)).toBe(false);
    expect(pullTriggers(PULL_TRIGGER_PX)).toBe(true);
    expect(pullTriggers(PULL_MAX_PX)).toBe(true);
  });
});
