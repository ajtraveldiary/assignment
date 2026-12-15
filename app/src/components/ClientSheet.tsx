// One client's unpaid entries, each with Mark paid, and Mark all paid at the bottom.
import { useState } from 'react';
import { formatShortDate } from '../../shared/dates';
import type { ClientOwed } from '../lib/derive';
import { formatRupees, plural } from '../lib/format';
import { useStore } from '../lib/store';
import { BottomSheet } from './BottomSheet';
import { ErrorLine } from './ErrorLine';

interface ClientSheetProps {
  readonly owed: ClientOwed;
  readonly today: number;
  readonly onClose: () => void;
}

export function ClientSheet({ owed, today, onClose }: ClientSheetProps) {
  const { setStatus } = useStore();
  const [busyRow, setBusyRow] = useState<number | 'all' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const markPaid = async (rows: ClientOwed['entries'], key: number | 'all') => {
    setBusyRow(key);
    setError(null);
    try {
      const message = rows.length === 1 ? `Marked paid · row ${rows[0].row}` : `${plural(rows.length, 'entry', 'entries')} marked paid`;
      await setStatus(rows, 'Recd', message);
      if (key === 'all' || rows.length === owed.entries.length) onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not save. Try again.');
    } finally {
      setBusyRow(null);
    }
  };

  return (
    <BottomSheet
      title={owed.client}
      sub={`${formatRupees(owed.total)} owed · ${plural(owed.entries.length, 'entry', 'entries')}`}
      onClose={onClose}
      actions={
        owed.entries.length > 1 && (
          <button type="button" className="lg-btn lg-btn--primary lg-btn--block" disabled={busyRow !== null} onClick={() => markPaid(owed.entries, 'all')}>
            {busyRow === 'all' ? 'Saving…' : `Mark all paid · ${formatRupees(owed.total)}`}
          </button>
        )
      }
    >
      <ul className="lg-list app-sheet-list">
        {owed.entries.map((e) => (
          <li key={e.row} className="app-owed-entry">
            <span className="app-owed-entry__title">{e.details}</span>
            <span className="lg-num app-owed-entry__amount">{formatRupees(e.amount)}</span>
            <span className="app-owed-entry__meta">{e.deadline === null ? 'No date' : formatShortDate(e.deadline, today)} · row {e.row}</span>
            <button
              type="button"
              className={`lg-btn lg-btn--sm ${owed.entries.length === 1 ? 'lg-btn--primary' : ''}`}
              disabled={busyRow !== null}
              onClick={() => markPaid([e], e.row)}
            >
              {busyRow === e.row ? 'Saving…' : 'Mark paid'}
            </button>
          </li>
        ))}
      </ul>
      <ErrorLine message={error} />
    </BottomSheet>
  );
}
