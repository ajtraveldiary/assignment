// Money: who owes what, and six months of billed work.
import { useMemo } from 'react';
import { formatShortDate } from '../../shared/dates';
import { RefreshButton } from '../components/RefreshButton';
import { STATUS_ICON } from '../components/status';
import { monthBars, owedByClient, sumAmount, type ClientOwed, type ViewEntry } from '../lib/derive';
import { formatRupees, plural } from '../lib/format';
import { navigate } from '../lib/router';

interface MoneyProps {
  readonly entries: readonly ViewEntry[];
  readonly today: number;
  readonly onOpenClient: (owed: ClientOwed) => void;
}

const pct = (part: number, whole: number) => (whole > 0 ? `${(part / whole) * 100}%` : '0%');

export function Money({ entries, today, onOpenClient }: MoneyProps) {
  const clients = useMemo(() => owedByClient(entries), [entries]);
  const bars = useMemo(() => monthBars(entries, today), [entries, today]);
  const total = clients.reduce((s, c) => s + c.total, 0);
  const count = clients.reduce((s, c) => s + c.entries.length, 0);
  const tallest = Math.max(...bars.map((b) => b.received + b.pending), 0);
  const largest = clients[0]?.total ?? 0;
  const Owed = STATUS_ICON.owed;
  const thisMonth = bars[bars.length - 1];

  return (
    <>
      <div className="lg-screen__top">
        <h1 className="lg-screen__title">Money</h1>
        <RefreshButton />
      </div>

      <section className="lg-hero" aria-label="Money owed">
        <div className="lg-hero__label">Owed to you</div>
        <div className="lg-hero__value lg-num">{formatRupees(total)}</div>
        <div className="lg-hero__meta">
          <strong>{plural(clients.length, 'client')}</strong> · {plural(count, 'entry', 'entries')} · {formatRupees(thisMonth.received)} received in {thisMonth.label}
        </div>
      </section>

      <section aria-label="Billed per month">
        <div className="lg-bars">
          {bars.map((b) => (
            <button
              type="button"
              key={b.key}
              className={`lg-bars__col app-bars-btn${b.isCurrent ? ' is-current' : ''}`}
              aria-label={`${b.label}: ${formatRupees(b.received)} received, ${formatRupees(b.pending)} pending`}
              onClick={() => navigate('entries', { month: b.key })}
            >
              <span className="lg-bars__stack" style={{ height: pct(b.received + b.pending, tallest) }}>
                {b.pending > 0 && <span className="lg-bars__pend" style={{ height: pct(b.pending, b.received + b.pending) }} />}
                {b.received > 0 && <span className="lg-bars__recd" style={{ height: pct(b.received, b.received + b.pending) }} />}
              </span>
              <span className="lg-bars__label">{b.label}</span>
            </button>
          ))}
        </div>
        <div className="lg-legend">
          <span><i className="lg-legend__recd" />Received</span>
          <span><i className="lg-legend__pend" />Payment pending</span>
        </div>
      </section>

      <header className="lg-section">
        <h2 className="lg-section__title"><Owed className="lg-icon" aria-hidden />Payment pending</h2>
        <span className="lg-section__count">{clients.length}</span>
        <span className="lg-section__total lg-num">{formatRupees(sumAmount(clients.flatMap((c) => c.entries)))}</span>
      </header>
      {clients.length === 0 ? (
        <p className="app-empty">No payments pending.</p>
      ) : (
        <ul className="lg-list">
          {clients.map((c) => (
            <li key={c.client}>
              <button type="button" className="lg-owe app-owe-btn" onClick={() => onOpenClient(c)}>
                <span className="lg-owe__name">{c.client}</span>
                <span className="lg-owe__amount lg-num">{formatRupees(c.total)}</span>
                <span className="lg-owe__meta">
                  {plural(c.entries.length, 'entry', 'entries')}{c.oldest !== null && ` · oldest ${formatShortDate(c.oldest, today)}`}
                </span>
                <span className="lg-owe__bar" aria-hidden><span style={{ width: pct(c.total, largest) }} /></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
