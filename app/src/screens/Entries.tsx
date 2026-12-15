// Entries: every row, filtered by status, who did it, month and a search. Filters live in the URL.
import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { formatShortDate } from '../../shared/dates';
import { EntryRow } from '../components/EntryRow';
import { RefreshButton } from '../components/RefreshButton';
import { StatusBadge } from '../components/status';
import { filterEntries, sumAmount, type EntryFilter, type StatusFilter, type ViewEntry } from '../lib/derive';
import { formatRupees, plural } from '../lib/format';
import { navigate } from '../lib/router';
import { useMediaQuery } from '../lib/useMediaQuery';

const PAGE = 60;
const SEARCH_DEBOUNCE_MS = 200;
const SEGMENTS: readonly { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'due', label: 'Due' },
  { key: 'owed', label: 'Payment pending' },
  { key: 'paid', label: 'Received' },
];

interface EntriesProps {
  readonly entries: readonly ViewEntry[];
  readonly today: number;
  readonly doneBy: readonly string[];
  readonly params: URLSearchParams;
  readonly onOpen: (entry: ViewEntry) => void;
}

function readFilter(params: URLSearchParams): EntryFilter {
  const status = params.get('status');
  return {
    status: SEGMENTS.some((s) => s.key === status) ? (status as StatusFilter) : 'all',
    by: params.getAll('by'),
    q: params.get('q') ?? '',
    month: params.get('month') ?? undefined,
  };
}

const writeFilter = (f: EntryFilter) =>
  navigate('entries', { status: f.status === 'all' ? undefined : f.status, by: f.by, q: f.q || undefined, month: f.month }, true);

function EntryTable({ list, today, onOpen }: { readonly list: readonly ViewEntry[]; readonly today: number; readonly onOpen: (e: ViewEntry) => void }) {
  return (
    <div className="lg-table-wrap app-table-wrap">
      <table className="lg-table">
        <thead>
          <tr><th>#</th><th>Assignment</th><th>Client</th><th>Deadline</th><th>Done by</th><th>Status</th><th className="is-num">Amount</th></tr>
        </thead>
        <tbody>
          {list.map((e) => (
            <tr key={e.row} className="app-row-link" tabIndex={0} onClick={() => onOpen(e)} onKeyDown={(k) => (k.key === 'Enter' || k.key === ' ') && (k.preventDefault(), onOpen(e))}>
              <td className="is-muted">{e.no}</td>
              <td className="lg-table__title" title={e.details}>{e.details}</td>
              <td className="app-table__client" title={e.client}>{e.client}</td>
              <td>{e.deadline === null ? '—' : formatShortDate(e.deadline, today)}</td>
              <td>{e.doneBy}</td>
              <td><StatusBadge status={e.status} fallback={e.statusText} /></td>
              <td className="is-num">{formatRupees(e.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Entries({ entries, today, doneBy, params, onOpen }: EntriesProps) {
  const filter = readFilter(params);
  // The table needs ~1000px before titles get a readable width; tablets get the list.
  const wide = useMediaQuery('(min-width: 1024px)');
  const [query, setQuery] = useState(filter.q);
  const [limit, setLimit] = useState(PAGE);

  // The query string is the filter, so it is a stable key for memoising.
  const filterKey = params.toString();

  // Typing updates the URL after a short pause, so every keystroke doesn't re-filter 2,000 rows.
  useEffect(() => {
    if (query === filter.q) return;
    const t = window.setTimeout(() => writeFilter({ ...filter, q: query }), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, filterKey]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const list = useMemo(() => filterEntries(entries, filter), [entries, filterKey]);
  useEffect(() => setLimit(PAGE), [filterKey]);
  // Keep the box in step when the URL changes from elsewhere (the nav, a stat card, Back).
  useEffect(() => setQuery(filter.q), [filter.q]);

  const toggleBy = (name: string) =>
    writeFilter({ ...filter, by: filter.by.includes(name) ? filter.by.filter((b) => b !== name) : [...filter.by, name] });
  const shown = list.slice(0, limit);

  return (
    <>
      <div className="lg-screen__top">
        <h1 className="lg-screen__title">Entries</h1>
        <span className="app-top-end app-top-end--tight">
          <span className="lg-screen__date">{plural(list.length, 'entry', 'entries')} · {formatRupees(sumAmount(list))}</span>
          <RefreshButton />
        </span>
      </div>

      <div className="app-filters">
        <div className="lg-seg" role="group" aria-label="Status">
          {SEGMENTS.map((s) => (
            <button type="button" key={s.key} className="lg-seg__item" aria-pressed={filter.status === s.key} onClick={() => writeFilter({ ...filter, status: s.key })}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="lg-chips" role="group" aria-label="Done by and month">
          {filter.month && (
            <button type="button" className="lg-chip" aria-pressed="true" onClick={() => writeFilter({ ...filter, month: undefined })} aria-label={`Month ${filter.month}, remove`}>
              {filter.month}<X className="lg-icon lg-icon--sm" aria-hidden />
            </button>
          )}
          {doneBy.map((name) => (
            <button type="button" key={name} className="lg-chip" aria-pressed={filter.by.includes(name)} onClick={() => toggleBy(name)}>{name}</button>
          ))}
        </div>
        <label className="lg-field app-search">
          <span className="app-visually-hidden">Search entries</span>
          <Search className="lg-icon app-search__icon" aria-hidden />
          <input className="lg-field__input" type="search" inputMode="search" placeholder="Search title, client or remarks" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>

      {list.length === 0 ? (
        <p className="app-empty">No entries match these filters.</p>
      ) : wide ? (
        <EntryTable list={shown} today={today} onOpen={onOpen} />
      ) : (
        <ul className="lg-list">{shown.map((e) => <EntryRow key={e.row} entry={e} today={today} onOpen={onOpen} />)}</ul>
      )}
      {list.length > limit && (
        <button type="button" className="lg-btn app-more" onClick={() => setLimit((n) => n + PAGE)}>
          Show {Math.min(PAGE, list.length - limit)} more
        </button>
      )}
    </>
  );
}
