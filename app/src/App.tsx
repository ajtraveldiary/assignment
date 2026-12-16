// The shell: lock screen, then three tabs plus the Add entry screen, with one sheet and one toast at a time.
import { CalendarClock, List, Plus, Wallet } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClientSheet } from './components/ClientSheet';
import { EntrySheet } from './components/EntrySheet';
import { InstallPrompt } from './components/InstallPrompt';
import { PullToRefresh } from './components/PullToRefresh';
import { owedByClient, type ClientOwed, type ViewEntry } from './lib/derive';
import { api } from './lib/api';
import { hrefFor, navigate, useRoute, type Screen } from './lib/router';
import { StoreProvider, useStore } from './lib/store';
import { AddEntry } from './screens/AddEntry';
import { Entries } from './screens/Entries';
import { Login } from './screens/Login';
import { Money } from './screens/Money';
import { Today } from './screens/Today';

const TABS = [
  { screen: 'today', label: 'Today', Icon: CalendarClock },
  { screen: 'money', label: 'Money', Icon: Wallet },
  { screen: 'entries', label: 'Entries', Icon: List },
] as const;

function Tabs() {
  const { screen, params } = useRoute();
  const { data, loading, error, toast, refresh } = useStore();
  const [entryRow, setEntryRow] = useState<number | null>(null);
  const [clientKey, setClientKey] = useState<string | null>(null);
  const openEntry = useCallback((e: ViewEntry) => setEntryRow(e.row), []);
  const openClient = useCallback((c: ClientOwed) => setClientKey(c.client.toLowerCase()), []);
  const closeEntry = useCallback(() => setEntryRow(null), []);
  const closeClient = useCallback(() => setClientKey(null), []);

  const entry = useMemo(() => (entryRow === null || !data ? null : data.entries.find((e) => e.row === entryRow) ?? null), [data, entryRow]);
  const client = useMemo(
    () => (clientKey === null || !data ? null : owedByClient(data.entries).find((c) => c.client.toLowerCase() === clientKey) ?? null),
    [data, clientKey],
  );

  if (screen === 'add') return <AddEntry />;

  let body;
  if (!data) {
    body = error ? (
      <div className="app-empty">
        <p>{error}</p>
        <button type="button" className="lg-btn" onClick={() => void refresh()}>Try again</button>
      </div>
    ) : (
      <ul className="lg-list app-skeleton" aria-label="Loading">{[0, 1, 2, 3, 4].map((i) => <li key={i} />)}</ul>
    );
  } else if (screen === 'money') {
    body = <Money entries={data.entries} today={data.today} onOpenClient={openClient} />;
  } else if (screen === 'entries') {
    body = <Entries entries={data.entries} today={data.today} doneBy={data.doneBy} params={params} onOpen={openEntry} />;
  } else {
    body = <Today entries={data.entries} today={data.today} onOpen={openEntry} />;
  }

  const sheetOpen = entry !== null || client !== null;
  return (
    <>
      <PullToRefresh disabled={sheetOpen} />
      <main className="lg-screen__body app-body" aria-busy={loading}>{body}</main>
      {!sheetOpen && (
        <button type="button" className="lg-fab lg-fab--docked" onClick={() => navigate('add')}>
          <Plus className="lg-icon" aria-hidden />Add entry
        </button>
      )}
      <nav className="lg-nav lg-nav--fixed" aria-label="Main">
        {TABS.map(({ screen: s, label, Icon }) => (
          <a
            key={s}
            className="lg-nav__item"
            href={hrefFor(s as Screen)}
            aria-current={screen === s ? 'page' : undefined}
            onClick={(e) => { e.preventDefault(); navigate(s as Screen); }}
          >
            <span className="lg-nav__pill"><Icon className="lg-icon" aria-hidden /></span>
            {label}
          </a>
        ))}
      </nav>
      {toast && (
        <div className="lg-toast app-toast" role="status" key={toast.id}>
          <span className="lg-toast__msg">{toast.message}</span>
          {toast.action && <a className="lg-btn lg-btn--ghost lg-btn--sm" href={toast.action.href} target="_blank" rel="noreferrer">{toast.action.label}</a>}
        </div>
      )}
      {entry && data && <EntrySheet entry={entry} today={data.today} sheetUrl={data.sheetUrl} onClose={closeEntry} />}
      {client && data && <ClientSheet owed={client} today={data.today} onClose={closeClient} />}
    </>
  );
}

export function App() {
  const [auth, setAuth] = useState<'checking' | 'in' | 'out'>('checking');
  useEffect(() => {
    api.session().then(() => setAuth('in'), () => setAuth('out'));
  }, []);
  const signOut = useCallback(() => setAuth('out'), []);

  let screen = null;
  if (auth === 'out') screen = <Login onSignedIn={() => setAuth('in')} />;
  else if (auth === 'in') {
    screen = (
      <StoreProvider onSignedOut={signOut}>
        <Tabs />
      </StoreProvider>
    );
  }
  return (
    <>
      {screen}
      <InstallPrompt />
    </>
  );
}
