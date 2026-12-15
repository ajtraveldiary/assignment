// The lock screen: one passcode, remembered on this phone afterwards.
import { Lock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ErrorLine } from '../components/ErrorLine';
import { api } from '../lib/api';

export function Login({ onSignedIn }: { readonly onSignedIn: () => void }) {
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcode || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.login(passcode);
      onSignedIn();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
      setBusy(false);
    }
  };

  return (
    <main className="app-login">
      <form className="app-login__card" onSubmit={submit}>
        <p className="app-login__name">Ledger</p>
        <h1 className="lg-screen__title">Enter the passcode</h1>
        <label className={`lg-field${error ? ' is-invalid' : ''}`}>
          <span className="lg-field__label">Passcode</span>
          <input className="lg-field__input" type="password" autoComplete="current-password" autoFocus value={passcode} onChange={(e) => setPasscode(e.target.value)} />
        </label>
        <ErrorLine message={error} />
        <button type="submit" className="lg-btn lg-btn--primary lg-btn--block" disabled={!passcode || busy}>
          <Lock className="lg-icon" aria-hidden />
          {busy ? 'Checking…' : 'Unlock'}
        </button>
      </form>
    </main>
  );
}
