// Reloads the sheet on demand and says how fresh the shown data is, since people also edit the sheet directly.
import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatUpdatedAgo } from '../lib/format';
import { useStore } from '../lib/store';

/** How often the "N min ago" label re-reads the clock. */
const TICK_MS = 30_000;

function useNow(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

export function RefreshButton() {
  const { data, loading, refresh } = useStore();
  const now = useNow();
  if (!data) return null;

  const ago = formatUpdatedAgo(data.loadedAt, now);
  return (
    <button
      type="button"
      className="lg-btn lg-btn--ghost lg-btn--sm app-refresh"
      onClick={() => void refresh()}
      disabled={loading}
      aria-label={loading ? 'Updating from the sheet' : `Updated ${ago.toLowerCase()}. Reload from the sheet`}
      title="Reload from the sheet"
    >
      <RefreshCw className={`lg-icon${loading ? ' app-spin' : ''}`} aria-hidden />
      <span className="app-refresh__label">{loading ? 'Updating…' : ago}</span>
    </button>
  );
}
