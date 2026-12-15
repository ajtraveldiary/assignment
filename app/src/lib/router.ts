// A tiny History API router: the app has four screens and query-string filters.
import { useCallback, useSyncExternalStore } from 'react';

export type Screen = 'today' | 'money' | 'entries' | 'add';

const PATHS: Record<Screen, string> = { today: '/', money: '/money', entries: '/entries', add: '/add' };

export function screenFor(pathname: string): Screen {
  const hit = (Object.keys(PATHS) as Screen[]).find((s) => PATHS[s] === pathname.replace(/\/+$/, '') || (s === 'today' && pathname === '/'));
  return hit ?? 'today';
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
window.addEventListener('popstate', notify);

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const snapshot = () => window.location.pathname + window.location.search;

export function navigate(screen: Screen, params?: Record<string, string | readonly string[] | undefined>, replace = false): void {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params ?? {})) {
    if (Array.isArray(v)) v.forEach((x) => search.append(k, x));
    else if (typeof v === 'string' && v) search.set(k, v);
  }
  const url = PATHS[screen] + (search.size ? `?${search}` : '');
  if (url === snapshot()) return;
  window.history[replace ? 'replaceState' : 'pushState']({ inApp: true }, '', url);
  notify();
}

export function useRoute(): { screen: Screen; params: URLSearchParams } {
  const location = useSyncExternalStore(subscribe, snapshot);
  const url = new URL(location, window.location.origin);
  return { screen: screenFor(url.pathname), params: url.searchParams };
}

/** Back from the Add entry screen: to the previous screen if there is one, else Today. */
export function useBack(): () => void {
  return useCallback(() => {
    if ((window.history.state as { inApp?: boolean } | null)?.inApp) window.history.back();
    else navigate('today', undefined, true);
  }, []);
}

export const hrefFor = (screen: Screen): string => PATHS[screen];
