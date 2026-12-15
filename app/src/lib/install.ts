// Home-screen install: registers the service worker, holds Chrome's install prompt until the
// install sheet asks for it, and remembers (per device) that the sheet has been shown.
import { useSyncExternalStore } from 'react';
import { detectPlatform, type InstallPlatform } from './platform';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}

const SEEN_KEY = 'ledger-install-seen';
let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = (): void => listeners.forEach((l) => l());

function seen(): boolean {
  return localStorage.getItem(SEEN_KEY) === '1';
}

export function markInstallSeen(): void {
  localStorage.setItem(SEEN_KEY, '1');
}

function isStandalone(): boolean {
  const iosStandalone = (navigator as Navigator & { readonly standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia('(display-mode: standalone)').matches;
}

/** The phone to show install steps for, or null when the sheet should not appear on this device. */
export function installOffer(): InstallPlatform | null {
  if (seen() || isStandalone()) return null;
  return detectPlatform(navigator.userAgent, navigator.maxTouchPoints);
}

export function initInstall(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Hold Chrome's own banner back only while our sheet is still to come; afterwards Chrome behaves as usual.
    if (seen()) return;
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    markInstallSeen();
    emit();
  });
  // Dev runs on Vite's server, where a service worker would cache over hot reloads.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((err: unknown) => console.warn('Service worker not registered:', err));
    });
  }
}

/** True once the browser has offered a one-tap install (Chrome, Edge and Samsung Internet on Android). */
export function useCanPromptInstall(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => deferredPrompt !== null,
  );
}

/** Opens the browser's install dialog; resolves true if the user installed. A prompt can be used once. */
export async function promptInstall(): Promise<boolean> {
  const event = deferredPrompt;
  if (!event) return false;
  deferredPrompt = null;
  emit();
  await event.prompt();
  const { outcome } = await event.userChoice;
  return outcome === 'accepted';
}
