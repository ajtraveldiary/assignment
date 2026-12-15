import { describe, expect, it } from 'vitest';
import { formatRupees } from './format';

describe('formatRupees', () => {
  it('uses Indian grouping with no decimals', () => {
    expect(formatRupees(484200)).toBe('₹4,84,200');
  });

  it('shows a missing amount as a plain dash, without the rupee sign', () => {
    expect(formatRupees(null)).toBe('—');
  });
});
