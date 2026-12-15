// One entry's details, with the next step for its status.
import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { formatShortDate, relativeDeadline } from '../../shared/dates';
import type { SheetStatus } from '../../shared/entries';
import type { ViewEntry } from '../lib/derive';
import { formatRupees } from '../lib/format';
import { useStore } from '../lib/store';
import { BottomSheet } from './BottomSheet';
import { ErrorLine } from './ErrorLine';
import { StatusBadge } from './status';

interface NextStep {
  readonly label: string;
  readonly pending: string;
  readonly status: SheetStatus;
  readonly done: string;
}

function nextStep(entry: ViewEntry): NextStep | null {
  if (entry.status === 'due' || entry.status === 'overdue') return { label: 'Mark submitted', pending: 'Saving…', status: 'Done, Payment pending', done: 'Marked submitted' };
  if (entry.status === 'owed') return { label: 'Mark paid', pending: 'Saving…', status: 'Recd', done: 'Marked paid' };
  return null;
}

interface EntrySheetProps {
  readonly entry: ViewEntry;
  readonly today: number;
  readonly sheetUrl: string;
  readonly onClose: () => void;
}

export function EntrySheet({ entry, today, sheetUrl, onClose }: EntrySheetProps) {
  const { setStatus } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const step = nextStep(entry);

  const run = async () => {
    if (!step) return;
    setBusy(true);
    setError(null);
    try {
      await setStatus([entry], step.status, `${step.done} · row ${entry.row}`);
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not save. Try again.');
      setBusy(false);
    }
  };

  const deadline = entry.deadline === null ? 'No date' : `${formatShortDate(entry.deadline, today)} · ${relativeDeadline(entry.deadline, today)}`;
  return (
    <BottomSheet
      title={entry.details}
      sub={`Row ${entry.row} · ${entry.client}`}
      onClose={onClose}
      actions={
        <>
          {step && (
            <button type="button" className="lg-btn lg-btn--primary lg-btn--block" disabled={busy} onClick={run}>
              {busy ? step.pending : step.label}
            </button>
          )}
          <a className="lg-btn lg-btn--ghost lg-btn--block" href={`${sheetUrl}&range=A${entry.row}`} target="_blank" rel="noreferrer">
            <ExternalLink className="lg-icon" aria-hidden />
            Open in sheet
          </a>
        </>
      }
    >
      <dl className="app-facts">
        <div><dt>Status</dt><dd><StatusBadge status={entry.status} fallback={entry.statusText} /></dd></div>
        <div><dt>Amount</dt><dd className="lg-num">{formatRupees(entry.amount)}</dd></div>
        <div><dt>Deadline</dt><dd>{deadline}</dd></div>
        <div><dt>Type</dt><dd>{entry.type || '—'}</dd></div>
        <div><dt>Remarks</dt><dd>{entry.remarks || '—'}</dd></div>
        <div><dt>Done by</dt><dd>{entry.doneBy || '—'}</dd></div>
      </dl>
      <ErrorLine message={error} />
    </BottomSheet>
  );
}
