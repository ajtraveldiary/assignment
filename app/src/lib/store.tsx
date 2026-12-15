// App state: the sheet's entries, the current toast, and the actions that write to the sheet.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { todaySerial } from '../../shared/dates';
import type { SheetStatus } from '../../shared/entries';
import { api, ApiError, toRowRef, type EntriesPayload, type NewEntryInput } from './api';
import { withStatus, type ViewEntry } from './derive';

const TOAST_MS = 4000;
const REFRESH_WHEN_STALE_MS = 60_000;

export interface Toast {
  readonly id: number;
  readonly message: string;
  readonly action?: { readonly label: string; readonly href: string };
}

interface Data {
  readonly entries: ViewEntry[];
  readonly doneBy: string[];
  readonly today: number;
  readonly sheetUrl: string;
  /** When this copy of the sheet was read, in ms since the epoch. */
  readonly loadedAt: number;
}

interface StoreValue {
  readonly data: Data | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly toast: Toast | null;
  refresh(): Promise<void>;
  showToast(message: string, action?: Toast['action']): void;
  /**
   * Throws an ApiError the caller shows in place. On success the entries update and a toast confirms it.
   * If a row was changed in the sheet meanwhile, the sheet is reloaded before the error is thrown.
   */
  setStatus(entries: readonly ViewEntry[], status: SheetStatus, message: string): Promise<void>;
  save(entries: readonly NewEntryInput[]): Promise<void>;
}

const StoreContext = createContext<StoreValue | null>(null);

const HTTP_CONFLICT = 409;

const toData = (p: EntriesPayload, loadedAt: number): Data => ({ ...p, loadedAt, entries: withStatus(p.entries, p.today) });

interface StoreProviderProps {
  readonly children: ReactNode;
  readonly onSignedOut: () => void;
}

export function StoreProvider({ children, onSignedOut }: StoreProviderProps) {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const loadedAt = useRef(0);
  const toastTimer = useRef<number | undefined>(undefined);

  const handleAuth = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) onSignedOut();
    },
    [onSignedOut],
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await api.entries();
      const now = Date.now();
      setData(toData(payload, now));
      setError(null);
      loadedAt.current = now;
    } catch (e: unknown) {
      handleAuth(e);
      setError(e instanceof Error ? e.message : 'Could not load the sheet.');
    } finally {
      setLoading(false);
    }
  }, [handleAuth]);

  useEffect(() => {
    void refresh();
    // Coming back to the app after a while (another device may have written) reloads the sheet.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - loadedAt.current > REFRESH_WHEN_STALE_MS) void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  const showToast = useCallback((message: string, action?: Toast['action']) => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, action });
    toastTimer.current = window.setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  const setStatus = useCallback(
    async (targets: readonly ViewEntry[], status: SheetStatus, message: string) => {
      try {
        await api.setStatus(targets.map(toRowRef), status);
      } catch (e: unknown) {
        handleAuth(e);
        if (e instanceof ApiError && e.status === HTTP_CONFLICT) {
          // Someone edited the sheet directly: load their change so the user sees it before retrying.
          await refresh();
          throw new ApiError(e.status, `${e.message} The latest data is loaded now. Check it and try again.`);
        }
        throw e;
      }
      const rows = new Set(targets.map((t) => t.row));
      setData((d) => {
        if (!d) return d;
        const today = todaySerial();
        const updated = d.entries.map((e) => (rows.has(e.row) ? { ...e, statusText: status } : e));
        return { ...d, today, entries: withStatus(updated, today) };
      });
      showToast(message);
    },
    [handleAuth, refresh, showToast],
  );

  const save = useCallback(
    async (entries: readonly NewEntryInput[]) => {
      let result: { rows: number[]; sheetUrl: string };
      try {
        result = await api.save(entries);
      } catch (e: unknown) {
        handleAuth(e);
        throw e;
      }
      const msg = result.rows.length === 1 ? `Saved to row ${result.rows[0]}` : `${result.rows.length} entries saved, rows ${result.rows[0]}–${result.rows.at(-1)}`;
      showToast(msg, { label: 'Open sheet', href: result.sheetUrl });
      void refresh();
    },
    [handleAuth, refresh, showToast],
  );

  const value = useMemo<StoreValue>(
    () => ({ data, loading, error, toast, refresh, showToast, setStatus, save }),
    [data, loading, error, toast, refresh, showToast, setStatus, save],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}
