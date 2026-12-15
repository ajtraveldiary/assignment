// Today: what's late, what's due this week, and what is owed. The search narrows the two lists; Enter takes it to Entries.
import { CircleAlert, Moon, Search, Sun, SunMoon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatWeekdayDate, relativeDeadline } from '../../shared/dates';
import { EntryRow } from '../components/EntryRow';
import { RefreshButton } from '../components/RefreshButton';
import { STATUS_ICON } from '../components/status';
import { searchEntries, summariseToday, sumAmount, type ViewEntry } from '../lib/derive';
import { formatCount, formatRupees, plural } from '../lib/format';
import { hrefFor, navigate } from '../lib/router';
import { nextTheme, readThemeChoice, setThemeChoice, type ThemeChoice } from '../lib/theme';

const LIST_LIMIT = 5;
const THEME_ICON = { system: SunMoon, light: Sun, dark: Moon } as const;
const THEME_LABEL = { system: 'Theme: follows the system', light: 'Theme: light', dark: 'Theme: dark' } as const;

interface TodayProps {
  readonly entries: readonly ViewEntry[];
  readonly today: number;
  readonly onOpen: (entry: ViewEntry) => void;
}

function ThemeButton() {
  const [choice, setChoice] = useState<ThemeChoice>(readThemeChoice);
  const Icon = THEME_ICON[choice];
  const cycle = () => {
    const next = nextTheme(choice);
    setThemeChoice(next);
    setChoice(next);
  };
  return (
    <button type="button" className="lg-iconbtn" onClick={cycle} aria-label={`${THEME_LABEL[choice]}. Change theme`} title={THEME_LABEL[choice]}>
      <Icon className="lg-icon" aria-hidden />
    </button>
  );
}

function TodaySearch({ query, onChange }: { readonly query: string; readonly onChange: (q: string) => void }) {
  const q = query.trim();
  const searchAll = () => navigate('entries', { q });
  return (
    <form role="search" className="app-today-search" onSubmit={(e) => { e.preventDefault(); if (q) searchAll(); }}>
      <label className="lg-field app-search">
        <span className="app-visually-hidden">Search overdue and due this week</span>
        <Search className="lg-icon app-search__icon" aria-hidden />
        <input className="lg-field__input" type="search" inputMode="search" enterKeyHint="search" placeholder="Search title, client or remarks" value={query} onChange={(e) => onChange(e.target.value)} />
      </label>
      {q && (
        <a className="lg-section__link app-today-search__all" href={`${hrefFor('entries')}?${new URLSearchParams({ q })}`} onClick={(e) => { e.preventDefault(); searchAll(); }}>
          Search all entries for “{q}”
        </a>
      )}
    </form>
  );
}

export function Today({ entries, today, onOpen }: TodayProps) {
  const s = useMemo(() => summariseToday(entries, today), [entries, today]);
  const [query, setQuery] = useState('');
  const overdue = useMemo(() => searchEntries(s.overdue, query), [s.overdue, query]);
  const dueThisWeek = useMemo(() => searchEntries(s.dueThisWeek, query), [s.dueThisWeek, query]);
  const searching = query.trim() !== '';
  const q = query.trim() || undefined;
  const Owed = STATUS_ICON.owed;
  const Due = STATUS_ICON.due;
  const Paid = STATUS_ICON.paid;
  const nextDue = s.dueThisWeek[0]?.deadline;

  return (
    <>
      <div className="lg-screen__top">
        <h1 className="lg-screen__title">Today</h1>
        <span className="app-top-end">
          <span className="lg-screen__date">{formatWeekdayDate(today, today)}</span>
          <RefreshButton />
          <ThemeButton />
        </span>
      </div>

      <section className="lg-hero" aria-label="Money owed">
        <div className="lg-hero__label">Owed to you</div>
        <div className="lg-hero__value lg-num">{formatRupees(sumAmount(s.owed))}</div>
        <div className="lg-hero__meta">
          <strong>{plural(s.owed.length, 'entry', 'entries')}</strong> delivered and not yet paid · {formatRupees(sumAmount(s.receivedThisMonth))} received this month
        </div>
      </section>

      <div className="lg-stats">
        <a className="lg-stat lg-stat--overdue" href={`${hrefFor('entries')}?status=due`} onClick={(e) => { e.preventDefault(); navigate('entries', { status: 'due' }); }}>
          <span className="lg-stat__label"><CircleAlert className="lg-icon lg-icon--sm" aria-hidden />Overdue</span>
          <span className="lg-stat__value lg-num">{formatCount(s.overdue.length)}</span>
          <span className="lg-stat__sub">{formatRupees(sumAmount(s.overdue))} of work</span>
        </a>
        <a className="lg-stat lg-stat--due" href={`${hrefFor('entries')}?status=due`} onClick={(e) => { e.preventDefault(); navigate('entries', { status: 'due' }); }}>
          <span className="lg-stat__label"><Due className="lg-icon lg-icon--sm" aria-hidden />Due this week</span>
          <span className="lg-stat__value lg-num">{formatCount(s.dueThisWeek.length)}</span>
          <span className="lg-stat__sub">{nextDue === undefined || nextDue === null ? 'Nothing due' : `Next: ${relativeDeadline(nextDue, today).toLowerCase()}`}</span>
        </a>
        <a className="lg-stat lg-stat--owed" href={hrefFor('money')} onClick={(e) => { e.preventDefault(); navigate('money'); }}>
          <span className="lg-stat__label"><Owed className="lg-icon lg-icon--sm" aria-hidden />Payment pending</span>
          <span className="lg-stat__value lg-num">{formatCount(s.owed.length)}</span>
          <span className="lg-stat__sub">{formatRupees(sumAmount(s.owed))}</span>
        </a>
        <a className="lg-stat lg-stat--paid" href={`${hrefFor('entries')}?status=paid`} onClick={(e) => { e.preventDefault(); navigate('entries', { status: 'paid' }); }}>
          <span className="lg-stat__label"><Paid className="lg-icon lg-icon--sm" aria-hidden />Received this month</span>
          <span className="lg-stat__value lg-num">{formatCount(s.receivedThisMonth.length)}</span>
          <span className="lg-stat__sub">{formatRupees(sumAmount(s.receivedThisMonth))}</span>
        </a>
      </div>

      <TodaySearch query={query} onChange={setQuery} />

      <div className="app-columns">
        <section>
          <header className="lg-section lg-section--overdue">
            <h2 className="lg-section__title"><CircleAlert className="lg-icon" aria-hidden />Overdue</h2>
            <span className="lg-section__count">{formatCount(overdue.length)}</span>
            {overdue.length > LIST_LIMIT && (
              <a className="lg-section__link" href={`${hrefFor('entries')}?${new URLSearchParams({ status: 'due', ...(q ? { q } : {}) })}`} onClick={(e) => { e.preventDefault(); navigate('entries', { status: 'due', q }); }}>See all</a>
            )}
          </header>
          {overdue.length === 0 ? (
            <p className="app-empty">{searching ? 'No overdue entries match.' : 'Nothing overdue.'}</p>
          ) : (
            <ul className="lg-list">{overdue.slice(0, LIST_LIMIT).map((e) => <EntryRow key={e.row} entry={e} today={today} onOpen={onOpen} />)}</ul>
          )}
        </section>

        <section>
          <header className="lg-section">
            <h2 className="lg-section__title"><Due className="lg-icon" aria-hidden />Due this week</h2>
            <span className="lg-section__count">{formatCount(dueThisWeek.length)}</span>
            <span className="lg-section__total lg-num">{formatRupees(sumAmount(dueThisWeek))}</span>
          </header>
          {dueThisWeek.length === 0 ? (
            <p className="app-empty">{searching ? 'Nothing due this week matches.' : 'Nothing due in the next 7 days.'}</p>
          ) : (
            <ul className="lg-list">{dueThisWeek.map((e) => <EntryRow key={e.row} entry={e} today={today} onOpen={onOpen} />)}</ul>
          )}
        </section>
      </div>
    </>
  );
}
