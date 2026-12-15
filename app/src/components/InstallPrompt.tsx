// The one-time "Add Ledger to your home screen" sheet, shown the first time the site opens in a phone browser.
// Android gets a one-tap Install when the browser offers it; otherwise, and on iPhone, the steps to do it by hand.
import { Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { installOffer, markInstallSeen, promptInstall, useCanPromptInstall } from '../lib/install';
import { BottomSheet } from './BottomSheet';

// Long enough for the page to settle and for Chrome's install event to arrive, short enough to feel like part of opening.
const SHOW_DELAY_MS = 1200;

const Key = ({ children }: { readonly children: ReactNode }) => <strong className="app-install__key">{children}</strong>;

const IOS_STEPS: readonly ReactNode[] = [
  <>Tap <Key><Share className="lg-icon" aria-hidden />Share</Key> in the browser bar. In Safari it can sit under <Key>···</Key></>,
  <>Scroll down and tap <Key><SquarePlus className="lg-icon" aria-hidden />Add to Home Screen</Key></>,
  <>Tap <Key>Add</Key></>,
];

const ANDROID_STEPS: readonly ReactNode[] = [
  <>Tap the browser menu <Key><EllipsisVertical className="lg-icon" aria-label="three dots" /></Key></>,
  <>Tap <Key>Install app</Key> or <Key>Add to Home screen</Key></>,
];

export function InstallPrompt() {
  const [platform] = useState(installOffer);
  const [open, setOpen] = useState(false);
  const canPrompt = useCanPromptInstall();

  useEffect(() => {
    if (!platform) return;
    const timer = window.setTimeout(() => setOpen(true), SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [platform]);

  const close = useCallback(() => {
    markInstallSeen();
    setOpen(false);
  }, []);

  const install = async () => {
    try {
      await promptInstall();
    } finally {
      close();
    }
  };

  if (!open || !platform) return null;

  const oneTap = platform === 'android' && canPrompt;
  const steps = platform === 'ios' ? IOS_STEPS : ANDROID_STEPS;
  return (
    <BottomSheet
      title="Add Ledger to your home screen"
      sub="It opens full screen, like an app, in one tap."
      onClose={close}
      actions={
        oneTap ? (
          <>
            <button type="button" className="lg-btn lg-btn--primary lg-btn--block" onClick={() => void install()}>
              <Download className="lg-icon" aria-hidden />Install app
            </button>
            <button type="button" className="lg-btn lg-btn--ghost lg-btn--block" onClick={close}>Not now</button>
          </>
        ) : (
          <button type="button" className="lg-btn lg-btn--primary lg-btn--block" onClick={close}>Got it</button>
        )
      }
    >
      <div className="app-install">
        <img className="app-install__icon" src="/icons/icon-192.png" width={48} height={48} alt="" />
        {oneTap ? (
          <p className="app-install__note">No app store needed. It installs in a second.</p>
        ) : (
          <ol className="app-install__steps">
            {steps.map((step, i) => <li key={i}>{step}</li>)}
          </ol>
        )}
      </div>
    </BottomSheet>
  );
}
