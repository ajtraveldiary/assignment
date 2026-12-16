// Add entry: paste the details, check what was read, fix anything wrong, save to the sheet.
import { ArrowLeft, Check, CircleAlert, ClipboardPaste, Clock } from 'lucide-react';
import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { formatShortDate, fromIsoDate, relativeDeadline, toIsoDate, todaySerial } from '../../shared/dates';
import { DEFAULT_DONE_BY, ENTRY_TYPES, parseAmount, SHEET_STATUSES, type EntryType, type SheetStatus } from '../../shared/entries';
import { guessCount, isReady, parsePaste, type FieldState, type ParsedEntry, type ParsedField } from '../../shared/parse';
import { ErrorLine } from '../components/ErrorLine';
import type { NewEntryInput } from '../lib/api';
import { formatRupees, plural } from '../lib/format';
import { navigate, useBack } from '../lib/router';
import { useStore } from '../lib/store';

const PARSE_DEBOUNCE_MS = 150;
const PLACEHOLDER = 'Assignment Details : Research Proposal\nRemarks : 3000 words\nDeadline : 25 Dec\nClient : Leena T.\nAmount : 4000';

type FieldKey = keyof ParsedEntry;
type Overrides = Partial<{ details: string; type: EntryType; remarks: string; deadline: number; client: string; amount: number }>;

const FIELDS: readonly { key: FieldKey; label: string }[] = [
  { key: 'details', label: 'Assignment' },
  { key: 'type', label: 'Type' },
  { key: 'remarks', label: 'Remarks' },
  { key: 'deadline', label: 'Deadline' },
  { key: 'client', label: 'Client' },
  { key: 'amount', label: 'Amount' },
];

const STATE_ICON: Record<FieldState, typeof Check> = { ok: Check, guessed: Clock, missing: CircleAlert };
const STATE_LABEL: Record<FieldState, string> = { ok: 'Read', guessed: 'Guessed', missing: 'Missing' };

/** A parsed entry with the user's corrections laid over it. */
function applyOverrides(entry: ParsedEntry, o: Overrides): ParsedEntry {
  const edited = <T,>(value: T | undefined, field: ParsedField<T>): ParsedField<T> =>
    value === undefined ? field : { value, state: 'ok', note: 'Edited' };
  return {
    details: edited(o.details, entry.details),
    type: edited(o.type, entry.type),
    remarks: edited(o.remarks, entry.remarks),
    deadline: edited(o.deadline, entry.deadline),
    client: edited(o.client, entry.client),
    amount: edited(o.amount, entry.amount),
  };
}

function display(key: FieldKey, entry: ParsedEntry, today: number): string {
  const f = entry[key];
  if (f.state === 'missing' || f.value === null) return 'Missing';
  if (key === 'deadline') return formatShortDate(f.value as number, today);
  if (key === 'amount') return formatRupees(f.value as number);
  return String(f.value) || '—';
}

function note(key: FieldKey, entry: ParsedEntry, today: number): string | undefined {
  if (key === 'deadline' && entry.deadline.value !== null) {
    const rel = relativeDeadline(entry.deadline.value, today);
    return entry.deadline.note ? `${rel} · ${entry.deadline.note}` : rel;
  }
  return entry[key].note;
}

interface FieldEditorProps {
  readonly fieldKey: FieldKey;
  readonly label: string;
  readonly entry: ParsedEntry;
  readonly onDone: (patch: Overrides) => void;
}

/** Edits one parsed field in a Field. Enter or leaving the field keeps the value; Escape drops it. */
function FieldEditor({ fieldKey, label, entry, onDone }: FieldEditorProps) {
  const current = entry[fieldKey].value;
  const [raw, setRaw] = useState(() =>
    current === null ? '' : fieldKey === 'deadline' ? toIsoDate(current as number) : String(current),
  );
  const [invalid, setInvalid] = useState<string | null>(null);

  const commit = () => {
    const text = raw.trim();
    if (fieldKey === 'amount') {
      const n = parseAmount(text);
      if (n === null) return setInvalid('Enter a number, like 3000.');
      return onDone({ amount: n });
    }
    if (fieldKey === 'deadline') {
      const d = fromIsoDate(text);
      if (d === null) return setInvalid('Pick a date.');
      return onDone({ deadline: d });
    }
    if (fieldKey !== 'remarks' && !text) return setInvalid(`${label} can't be empty.`);
    return onDone({ [fieldKey]: text } as Overrides);
  };

  const common = {
    className: 'lg-field__input',
    autoFocus: true,
    onBlur: commit,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commit();
      }
      if (e.key === 'Escape') onDone({});
    },
  };

  return (
    <li className="app-parsed-edit">
      <label className={`lg-field${invalid ? ' is-invalid' : ''}`}>
        <span className="lg-field__label">{label}</span>
        <input
          {...common}
          type={fieldKey === 'deadline' ? 'date' : 'text'}
          inputMode={fieldKey === 'amount' ? 'numeric' : undefined}
          value={raw}
          onChange={(e) => { setRaw(e.target.value); setInvalid(null); }}
        />
        {invalid && <span className="lg-field__help"><CircleAlert className="lg-icon lg-icon--sm" aria-hidden />{invalid}</span>}
      </label>
    </li>
  );
}

interface TypeRowProps {
  readonly field: ParsedField<EntryType>;
  readonly onPick: (type: EntryType) => void;
}

/** Type is always a dropdown, set to the app's guess until the user picks another. */
function TypeRow({ field, onPick }: TypeRowProps) {
  const Icon = STATE_ICON[field.state];
  return (
    <li className={`is-${field.state}`}>
      <span className="lg-parsed__key">Type</span>
      <span className="lg-parsed__val">
        <select
          className="lg-field__input app-type-select"
          aria-label={`Type. ${STATE_LABEL[field.state]}`}
          value={field.value ?? ENTRY_TYPES[0]}
          onChange={(e) => onPick(e.target.value as EntryType)}
        >
          {ENTRY_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
        {field.note && <span className="lg-parsed__note">{field.note}</span>}
      </span>
      <Icon className="lg-icon lg-parsed__state" aria-hidden />
    </li>
  );
}

interface ParsedCardProps {
  readonly index: number;
  readonly total: number;
  readonly entry: ParsedEntry;
  readonly today: number;
  readonly onEdit: (patch: Overrides) => void;
}

function ParsedCard({ index, total, entry, today, onEdit }: ParsedCardProps) {
  const [editing, setEditing] = useState<FieldKey | null>(null);
  const guesses = guessCount(entry);
  const missing = FIELDS.filter((f) => entry[f.key].state === 'missing').length;
  return (
    <div className="lg-parsed-card">
      <div className="lg-parsed__head">
        {total > 1 ? `Entry ${index + 1} of ${total}` : missing ? 'Not ready' : 'Ready to save'}
        {missing > 0 ? (
          <span className="lg-badge lg-badge--overdue"><CircleAlert className="lg-icon lg-icon--sm" aria-hidden />{missing} missing</span>
        ) : guesses > 0 ? (
          <span className="lg-badge lg-badge--due"><Clock className="lg-icon lg-icon--sm" aria-hidden />{plural(guesses, 'guess', 'guesses')}</span>
        ) : null}
      </div>
      <ul className="lg-parsed">
        {FIELDS.map(({ key, label }) => {
          if (key === 'type') return <TypeRow key={key} field={entry.type} onPick={(type) => onEdit({ type })} />;
          if (editing === key) {
            return <FieldEditor key={key} fieldKey={key} label={label} entry={entry} onDone={(p) => { onEdit(p); setEditing(null); }} />;
          }
          const field = entry[key];
          const Icon = STATE_ICON[field.state];
          const n = note(key, entry, today);
          return (
            <li key={key} className={`is-${field.state}`}>
              <button type="button" className="app-parsed-btn" onClick={() => setEditing(key)} aria-label={`${label}: ${display(key, entry, today)}. ${STATE_LABEL[field.state]}. Edit`}>
                <span className="lg-parsed__key">{label}</span>
                <span className={`lg-parsed__val${key === 'amount' ? ' lg-num' : ''}`}>
                  {display(key, entry, today)}
                  {n && <span className="lg-parsed__note">{n}</span>}
                </span>
                <Icon className="lg-icon lg-parsed__state" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function toInput(e: ParsedEntry, doneBy: string, status: SheetStatus): NewEntryInput {
  return {
    details: e.details.value ?? '',
    type: e.type.value ?? 'Written Assignment',
    remarks: e.remarks.value ?? '',
    deadline: e.deadline.value ?? 0,
    client: e.client.value ?? '',
    amount: e.amount.value ?? 0,
    doneBy,
    status,
  };
}

export function AddEntry() {
  const { data, save } = useStore();
  const back = useBack();
  // The Add screen can open before the sheet has loaded, so it falls back to the device's own idea of today.
  const today = data?.today ?? todaySerial();
  const people = data?.doneBy ?? [...DEFAULT_DONE_BY];
  const [text, setText] = useState('');
  const [debounced, setDebounced] = useState('');
  const [overrides, setOverrides] = useState<Record<number, Overrides>>({});
  const [doneBy, setDoneBy] = useState(people[0] ?? 'Subin');
  const [status, setStatus] = useState<SheetStatus>('Yet to Submit');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canReadClipboard = typeof navigator.clipboard?.readText === 'function';

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(text), PARSE_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [text]);

  const parsed = useMemo(() => parsePaste(debounced, today), [debounced, today]);
  const entries = parsed.map((p, i) => applyOverrides(p, overrides[i] ?? {}));
  const ready = entries.length > 0 && entries.every(isReady);

  const onText = (value: string) => {
    setText(value);
    setOverrides({}); // corrections belong to the text they were made against
    setError(null);
  };

  const pasteFromClipboard = async () => {
    try {
      onText(await navigator.clipboard.readText());
    } catch {
      setError('The browser blocked reading the clipboard. Long-press the box and paste instead.');
    }
  };

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      await save(entries.map((e) => toInput(e, doneBy, status)));
      navigate('today', undefined, true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not save. Try again.');
      setBusy(false);
    }
  };

  const label = busy ? 'Saving…' : entries.length > 1 ? `Save ${entries.length} entries to sheet` : 'Save to sheet';

  return (
    <div className="app-add">
      <header className="lg-appbar">
        <button type="button" className="lg-iconbtn" aria-label="Back" onClick={back}><ArrowLeft className="lg-icon" aria-hidden /></button>
        <h1 className="lg-appbar__title">Add entry</h1>
        {canReadClipboard && (
          <button type="button" className="lg-btn lg-btn--ghost lg-btn--sm" onClick={pasteFromClipboard}>
            <ClipboardPaste className="lg-icon lg-icon--sm" aria-hidden />Paste
          </button>
        )}
      </header>

      <main className="lg-screen__main app-add__main">
        <label className="lg-paste">
          <span className="lg-paste__label">Paste the details</span>
          <textarea className="lg-paste__input" placeholder={PLACEHOLDER} value={text} autoFocus onChange={(e) => onText(e.target.value)} />
          <p className="lg-paste__help">One field per line, as Key : value, or just the values in that order. Leave a blank line between entries.</p>
        </label>

        {entries.map((e, i) => (
          <ParsedCard
            key={i}
            index={i}
            total={entries.length}
            entry={e}
            today={today}
            onEdit={(patch) => setOverrides((o) => ({ ...o, [i]: { ...o[i], ...patch } }))}
          />
        ))}

        {entries.length > 0 && (
          <div className="lg-grid-2">
            <label className="lg-field">
              <span className="lg-field__label">Done by</span>
              <select className="lg-field__input" value={doneBy} onChange={(e) => setDoneBy(e.target.value)}>
                {people.map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>
            <label className="lg-field">
              <span className="lg-field__label">Status</span>
              <select className="lg-field__input" value={status} onChange={(e) => setStatus(e.target.value as SheetStatus)}>
                {SHEET_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
          </div>
        )}
      </main>

      <footer className="lg-screen__footer app-add__footer">
        <ErrorLine message={error} />
        <button type="button" className="lg-btn lg-btn--primary lg-btn--block" disabled={!ready || busy} onClick={submit}>{label}</button>
      </footer>
    </div>
  );
}
