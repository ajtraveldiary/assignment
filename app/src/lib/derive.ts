// Pure summaries of the entries for each screen. No React here, so it is easy to test.
import { fromSerial, monthKey, MONTHS, toSerial, WEEK_DAYS_AHEAD } from '../../shared/dates';
import { computeStatus, type Entry, type Status } from '../../shared/entries';

export interface ViewEntry extends Entry {
  readonly status: Status;
}

export function withStatus(entries: readonly Entry[], today: number): ViewEntry[] {
  return entries.map((e) => ({ ...e, status: computeStatus(e.statusText, e.deadline, today) }));
}

export const sumAmount = (list: readonly Entry[]): number => list.reduce((s, e) => s + (e.amount ?? 0), 0);

const byDeadline = (a: Entry, b: Entry) => (a.deadline ?? Infinity) - (b.deadline ?? Infinity) || a.row - b.row;

export interface TodaySummary {
  readonly overdue: ViewEntry[]; // most days late first
  readonly dueThisWeek: ViewEntry[]; // soonest first
  readonly owed: ViewEntry[];
  readonly receivedThisMonth: ViewEntry[];
}

export function summariseToday(entries: readonly ViewEntry[], today: number): TodaySummary {
  const { year, month } = fromSerial(today);
  const monthStart = toSerial({ year, month, day: 1 });
  const nextMonthStart = toSerial({ year: month === 12 ? year + 1 : year, month: month === 12 ? 1 : month + 1, day: 1 });
  return {
    overdue: entries.filter((e) => e.status === 'overdue').sort(byDeadline),
    dueThisWeek: entries.filter((e) => e.status === 'due' && e.deadline !== null && e.deadline < today + WEEK_DAYS_AHEAD).sort(byDeadline),
    owed: entries.filter((e) => e.status === 'owed'),
    receivedThisMonth: entries.filter((e) => e.status === 'paid' && e.deadline !== null && e.deadline >= monthStart && e.deadline < nextMonthStart),
  };
}

export interface ClientOwed {
  readonly client: string;
  readonly total: number;
  readonly entries: ViewEntry[];
  readonly oldest: number | null;
}

/** Clients with work delivered and not paid for, largest total first. Names match regardless of case and spacing. */
export function owedByClient(entries: readonly ViewEntry[]): ClientOwed[] {
  const groups = new Map<string, ViewEntry[]>();
  for (const e of entries) {
    if (e.status !== 'owed') continue;
    const key = e.client.toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.values()]
    .map((list) => {
      const sorted = [...list].sort(byDeadline);
      return { client: sorted[0].client, total: sumAmount(sorted), entries: sorted, oldest: sorted[0].deadline };
    })
    .sort((a, b) => b.total - a.total || a.client.localeCompare(b.client));
}

export interface MonthBar {
  readonly key: string; // "Dec 26", like the sheet's Month column
  readonly label: string; // "Dec"
  readonly year: number;
  readonly month: number;
  readonly received: number;
  readonly pending: number;
  readonly isCurrent: boolean;
}

/** The last `count` months by deadline month, oldest first. */
export function monthBars(entries: readonly ViewEntry[], today: number, count = 6): MonthBar[] {
  const now = fromSerial(today);
  return Array.from({ length: count }, (_, i) => {
    const offset = count - 1 - i;
    const total = now.year * 12 + (now.month - 1) - offset;
    const year = Math.floor(total / 12);
    const month = (total % 12) + 1;
    const inMonth = entries.filter((e) => {
      if (e.deadline === null) return false;
      const d = fromSerial(e.deadline);
      return d.year === year && d.month === month;
    });
    return {
      key: monthKey(toSerial({ year, month, day: 1 })),
      label: MONTHS[month - 1],
      year,
      month,
      received: sumAmount(inMonth.filter((e) => e.status === 'paid')),
      pending: sumAmount(inMonth.filter((e) => e.status === 'owed')),
      isCurrent: offset === 0,
    };
  });
}

export type StatusFilter = 'all' | 'due' | 'owed' | 'paid';

export interface EntryFilter {
  readonly status: StatusFilter;
  readonly by: readonly string[];
  readonly q: string;
  readonly month?: string; // "Dec 26"
}

const matchesStatus = (e: ViewEntry, f: StatusFilter) =>
  f === 'all' || (f === 'due' ? e.status === 'due' || e.status === 'overdue' : e.status === f);

/** `q` must already be trimmed and lower-cased. Matches title, client, remarks and number. */
const matchesQuery = (e: ViewEntry, q: string) => !q || `${e.details} ${e.client} ${e.remarks} ${e.no}`.toLowerCase().includes(q);

/** The entries that match a free-text search, in their original order; the same list when the search is blank. */
export function searchEntries<T extends ViewEntry>(list: readonly T[], query: string): readonly T[] {
  const q = query.trim().toLowerCase();
  return q ? list.filter((e) => matchesQuery(e, q)) : list;
}

/** Newest deadline first, undated rows last; on the same date the row lower in the sheet (added later) comes first. */
const byNewestDate = (a: Entry, b: Entry) => (b.deadline ?? -Infinity) - (a.deadline ?? -Infinity) || b.row - a.row;

/** Due work comes soonest deadline first (most overdue at the top); same date, later sheet row first; undated last. */
const bySoonestDate = (a: Entry, b: Entry) => (a.deadline ?? Infinity) - (b.deadline ?? Infinity) || b.row - a.row;

/** Due sorts by `bySoonestDate`; every other filter by `byNewestDate`. */
export function filterEntries(entries: readonly ViewEntry[], filter: EntryFilter): ViewEntry[] {
  const q = filter.q.trim().toLowerCase();
  const by = new Set(filter.by.map((b) => b.toLowerCase()));
  const result = entries.filter((e) => {
    if (!matchesStatus(e, filter.status)) return false;
    if (by.size > 0 && !by.has(e.doneBy.toLowerCase())) return false;
    if (filter.month && (e.deadline === null || monthKey(e.deadline) !== filter.month)) return false;
    return matchesQuery(e, q);
  });
  return result.sort(filter.status === 'due' ? bySoonestDate : byNewestDate);
}
