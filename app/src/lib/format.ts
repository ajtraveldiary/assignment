// Money in rupees with Indian grouping and no decimals: ₹4,84,200.
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const count = new Intl.NumberFormat('en-IN');

// A missing amount is a plain dash, like every other empty field in the app.
export const formatRupees = (n: number | null): string => (n === null ? '—' : rupees.format(n));
export const formatCount = (n: number): string => count.format(n);
export const plural = (n: number, one: string, many = `${one}s`): string => `${formatCount(n)} ${n === 1 ? one : many}`;
