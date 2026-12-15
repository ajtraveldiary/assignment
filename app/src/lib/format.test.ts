import { describe, expect, it } from 'vitest';
import { formatRupees, formatUpdatedAgo } from './format';

describe('formatUpdatedAgo', () => {
  const now = Date.UTC(2026, 11, 15, 12, 0, 0);
  const ago = (ms: number) => formatUpdatedAgo(now - ms, now);

  it('says "Just now" under a minute', () => {
    expect(ago(0)).toBe('Just now');
    expect(ago(59_000)).toBe('Just now');
  });

  it('counts whole minutes under an hour', () => {
    expect(ago(60_000)).toBe('1 min ago');
    expect(ago(59 * 60_000 + 59_000)).toBe('59 min ago');
  });

  it('counts whole hours after that', () => {
    expect(ago(60 * 60_000)).toBe('1 hr ago');
    expect(ago(5 * 60 * 60_000 + 30 * 60_000)).toBe('5 hr ago');
  });

  it('treats a clock that went backwards as just now', () => {
    expect(ago(-5_000)).toBe('Just now');
  });
});

describe('formatRupees', () => {
  it('uses Indian grouping with no decimals', () => {
    expect(formatRupees(484200)).toBe('₹4,84,200');
  });

  it('shows a missing amount as a plain dash, without the rupee sign', () => {
    expect(formatRupees(null)).toBe('—');
  });
});
