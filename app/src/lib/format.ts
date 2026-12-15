// Money in rupees with Indian grouping and no decimals: ₹4,84,200.
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const count = new Intl.NumberFormat('en-IN');

// A missing amount is a plain dash, like every other empty field in the app.
export const formatRupees = (n: number | null): string => (n === null ? '—' : rupees.format(n));
export const formatCount = (n: number): string => count.format(n);
export const plural = (n: number, one: string, many = `${one}s`): string => `${formatCount(n)} ${n === 1 ? one : many}`;

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/** How long ago the sheet was loaded, short enough for a header: "Just now", "4 min ago", "2 hr ago". */
export function formatUpdatedAgo(loadedAt: number, now: number): string {
  const elapsed = now - loadedAt;
  if (elapsed < MINUTE_MS) return 'Just now';
  if (elapsed < HOUR_MS) return `${Math.floor(elapsed / MINUTE_MS)} min ago`;
  return `${Math.floor(elapsed / HOUR_MS)} hr ago`;
}
