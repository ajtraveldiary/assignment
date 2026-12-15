// The four statuses: same word, icon and colour on every screen. Icon and word always appear together.
import { Check, CircleAlert, Clock, IndianRupee, type LucideIcon } from 'lucide-react';
import type { Status } from '../../shared/entries';

type Shown = Exclude<Status, 'other'>;

export const STATUS_LABEL: Record<Shown, string> = { overdue: 'Overdue', due: 'Due', owed: 'Payment pending', paid: 'Received' };
export const STATUS_ICON: Record<Shown, LucideIcon> = { overdue: CircleAlert, due: Clock, owed: IndianRupee, paid: Check };

interface StatusBadgeProps {
  readonly status: Status;
  readonly fallback?: string;
}

export function StatusBadge({ status, fallback }: StatusBadgeProps) {
  if (status === 'other') return <span className="lg-badge">{fallback || 'No status'}</span>;
  const Icon = STATUS_ICON[status];
  return (
    <span className={`lg-badge lg-badge--${status}`}>
      <Icon className="lg-icon lg-icon--sm" aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}
