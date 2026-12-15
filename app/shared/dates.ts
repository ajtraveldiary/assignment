// Dates are handled as Google Sheets serial day numbers (days since 30 Dec 1899).
// A serial is a calendar day with no time zone, so "today" is always computed in IST.

/** Deadlines closer than this show a weekday ("Thu, 17 Dec") rather than "In n days". */
export const WEEK_DAYS_AHEAD = 7;

const SERIAL_EPOCH_UTC = Date.UTC(1899, 11, 30);
const DAY_MS = 86_400_000;
export const APP_TIME_ZONE = 'Asia/Kolkata';

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export interface CivilDate {
  readonly year: number;
  readonly month: number; // 1-12
  readonly day: number;
}

export function toSerial({ year, month, day }: CivilDate): number {
  return Math.round((Date.UTC(year, month - 1, day) - SERIAL_EPOCH_UTC) / DAY_MS);
}

export function fromSerial(serial: number): CivilDate {
  const d = new Date(SERIAL_EPOCH_UTC + Math.floor(serial) * DAY_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

export function isValidCivilDate({ year, month, day }: CivilDate): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  const back = fromSerial(toSerial({ year, month, day }));
  return back.year === year && back.month === month && back.day === day;
}

/** Today's serial in the app's time zone (IST). */
export function todaySerial(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return toSerial({ year: get('year'), month: get('month'), day: get('day') });
}

export function monthIndex(name: string): number | null {
  const i = MONTHS.findIndex((m) => m.toLowerCase() === name.slice(0, 3).toLowerCase());
  return i === -1 ? null : i + 1;
}

/** Two-digit years are 20xx, matching how the sheet stores D-MMM-YY. */
export function expandYear(year: number): number {
  return year < 100 ? 2000 + year : year;
}

/** Reads a value from a date column: a serial number, or text like "10-Dec-26". */
export function parseSheetDate(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return Math.floor(value);
  if (typeof value !== 'string') return null;
  const m = value.trim().match(/^(\d{1,2})[-\s/]([A-Za-z]{3,9})[-\s/,]*(\d{2,4})$/);
  if (!m) return null;
  const month = monthIndex(m[2]);
  if (month === null) return null;
  const date = { year: expandYear(Number(m[3])), month, day: Number(m[1]) };
  return isValidCivilDate(date) ? toSerial(date) : null;
}

/** "10 Dec", or "1 Feb 2027" when the year differs from today's. */
export function formatShortDate(serial: number, today: number): string {
  const d = fromSerial(serial);
  const base = `${d.day} ${MONTHS[d.month - 1]}`;
  return d.year === fromSerial(today).year ? base : `${base} ${d.year}`;
}

/** "Thu, 17 Dec" */
export function formatWeekdayDate(serial: number, today: number): string {
  const weekday = WEEKDAYS[new Date(SERIAL_EPOCH_UTC + serial * DAY_MS).getUTCDay()];
  return `${weekday}, ${formatShortDate(serial, today)}`;
}

/** "Today", "Tomorrow", "In 5 days", "1 day late", "3 days late". */
export function relativeDeadline(serial: number, today: number): string {
  const diff = serial - today;
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff > 1) return `In ${diff} days`;
  const late = -diff;
  return late === 1 ? '1 day late' : `${late} days late`;
}

/** The sheet's display format: "25-Dec-26". */
export function formatSheetDate(serial: number): string {
  const d = fromSerial(serial);
  return `${d.day}-${MONTHS[d.month - 1]}-${String(d.year % 100).padStart(2, '0')}`;
}

/** Same value as the sheet's =TEXT(date,"mmm yy"): "Dec 26". */
export function monthKey(serial: number): string {
  const d = fromSerial(serial);
  return `${MONTHS[d.month - 1]} ${String(d.year % 100).padStart(2, '0')}`;
}

/** yyyy-mm-dd, for <input type="date">. */
export function toIsoDate(serial: number): string {
  const d = fromSerial(serial);
  return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

export function fromIsoDate(iso: string): number | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const date = { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
  return isValidCivilDate(date) ? toSerial(date) : null;
}
