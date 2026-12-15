import { CircleAlert, Clock } from 'lucide-react';
import { formatWeekdayDate, relativeDeadline, WEEK_DAYS_AHEAD } from '../../shared/dates';
import { shortType } from '../../shared/entries';
import type { ViewEntry } from '../lib/derive';
import { formatRupees } from '../lib/format';

interface EntryRowProps {
  readonly entry: ViewEntry;
  readonly today: number;
  readonly onOpen: (entry: ViewEntry) => void;
}

function When({ entry, today }: { readonly entry: ViewEntry; readonly today: number }) {
  if (entry.deadline === null) return <span className="lg-entry__when">No date</span>;
  if (entry.status === 'overdue') {
    return (
      <span className="lg-entry__when lg-entry__when--overdue">
        <CircleAlert className="lg-icon lg-icon--sm" aria-hidden />
        {relativeDeadline(entry.deadline, today)}
      </span>
    );
  }
  if (entry.status === 'due' && entry.deadline - today <= 1) {
    return (
      <span className="lg-entry__when lg-entry__when--due">
        <Clock className="lg-icon lg-icon--sm" aria-hidden />
        {relativeDeadline(entry.deadline, today)}
      </span>
    );
  }
  if (entry.status === 'due') {
    const ahead = entry.deadline - today;
    return <span className="lg-entry__when">{ahead < WEEK_DAYS_AHEAD ? formatWeekdayDate(entry.deadline, today) : relativeDeadline(entry.deadline, today)}</span>;
  }
  return <span className="lg-entry__when">{formatWeekdayDate(entry.deadline, today)}</span>;
}

/** One ledger line. Tapping it opens the entry's sheet. */
export function EntryRow({ entry, today, onOpen }: EntryRowProps) {
  const meta = [entry.client, shortType(entry.type), entry.remarks].filter(Boolean).join(' · ');
  return (
    <li>
      <button type="button" className="lg-entry app-entry-btn" onClick={() => onOpen(entry)}>
        <span className="lg-entry__title">{entry.details}</span>
        <span className="lg-entry__amount">{formatRupees(entry.amount)}</span>
        <span className="lg-entry__meta">{meta}</span>
        <When entry={entry} today={today} />
      </button>
    </li>
  );
}
