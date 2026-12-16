// Turns pasted "Key : value" text into entries ready to check and save.
import { expandYear, fromSerial, isValidCivilDate, monthIndex, toSerial, type CivilDate } from './dates';
import { parseAmount, type EntryType } from './entries';

export type FieldState = 'ok' | 'guessed' | 'missing';

export interface ParsedField<T> {
  readonly value: T | null;
  readonly state: FieldState;
  readonly note?: string;
}

export interface ParsedEntry {
  readonly details: ParsedField<string>;
  readonly type: ParsedField<EntryType>;
  readonly remarks: ParsedField<string>;
  readonly deadline: ParsedField<number>;
  readonly client: ParsedField<string>;
  readonly amount: ParsedField<number>;
}

type Key = 'details' | 'type' | 'remarks' | 'deadline' | 'client' | 'amount';

const KEY_ALIASES: Record<string, Key> = {
  assignmentdetails: 'details', assignment: 'details', details: 'details', topic: 'details', title: 'details', subject: 'details', module: 'details',
  type: 'type',
  remarks: 'remarks', remark: 'remarks', words: 'remarks', wordcount: 'remarks', notes: 'remarks', note: 'remarks',
  deadline: 'deadline', due: 'deadline', duedate: 'deadline', date: 'deadline', submission: 'deadline', submissiondate: 'deadline',
  client: 'client', name: 'client', clientname: 'client', student: 'client',
  amount: 'amount', price: 'amount', fee: 'amount', fees: 'amount', rate: 'amount', payment: 'amount',
};

/** Past dates without a year roll to next year once they are this many days behind today. */
const YEAR_ROLLOVER_DAYS = 60;

const LINE_RE = /^\s*[*_~]*([A-Za-z][A-Za-z .()/]*?)[*_~]*\s*(?::|=|–|—|-)\s*(.*?)\s*$/;

function keyOf(raw: string): Key | null {
  return KEY_ALIASES[raw.toLowerCase().replace(/[^a-z]/g, '')] ?? null;
}

function cleanValue(v: string): string {
  return v.replace(/^[*_~]+|[*_~]+$/g, '').replace(/\s+/g, ' ').trim();
}

/** Splits one block of lines into raw key → value text. Unkeyed lines continue the previous text field. */
function readBlock(lines: readonly string[]): Partial<Record<Key, string>> {
  const out: Partial<Record<Key, string>> = {};
  let last: Key | null = null;
  for (const line of lines) {
    const m = line.match(LINE_RE);
    const key = m ? keyOf(m[1]) : null;
    if (m && key) {
      out[key] = cleanValue(m[2]);
      last = key;
    } else if (last === 'details' || last === 'remarks') {
      const extra = cleanValue(line);
      if (extra) out[last] = `${out[last] ?? ''} ${extra}`.trim();
    }
  }
  return out;
}

/** Unlabeled lines, read by position in the same order as the labeled format. */
const ORDER_WITH_REMARKS: readonly Key[] = ['details', 'remarks', 'deadline', 'client', 'amount'];
const ORDER_WITHOUT_REMARKS: readonly Key[] = ['details', 'deadline', 'client', 'amount'];

/**
 * Reads a block with no labels by position: five lines are Details, Remarks, Deadline, Client, Amount;
 * four lines leave out Remarks. The block counts as an entry only if its deadline or amount reads,
 * so ordinary chat isn't mistaken for one.
 */
function readUnlabeledBlock(lines: readonly string[], today: number): Partial<Record<Key, string>> {
  const values = lines.map(cleanValue).filter(Boolean);
  const order = values.length === ORDER_WITH_REMARKS.length ? ORDER_WITH_REMARKS
    : values.length === ORDER_WITHOUT_REMARKS.length ? ORDER_WITHOUT_REMARKS
      : null;
  if (!order) return {};
  const raw: Partial<Record<Key, string>> = Object.fromEntries(order.map((key, i) => [key, values[i]]));
  const looksLikeEntry = parseDeadline(raw.deadline ?? '', today) !== null || parseAmount(raw.amount ?? '') !== null;
  return looksLikeEntry ? raw : {};
}

/**
 * Reads a block that is still being typed, line by line in the labeled order. A second line that reads
 * as a date means Remarks was left out. Used only when nothing else in the paste reads as an entry.
 */
function readPartialBlock(block: string, today: number): Partial<Record<Key, string>> {
  const values = block.split('\n').map(cleanValue).filter(Boolean);
  const order = values.length > 1 && parseDeadline(values[1], today) !== null ? ORDER_WITHOUT_REMARKS : ORDER_WITH_REMARKS;
  return Object.fromEntries(values.slice(0, order.length).map((value, i) => [order[i], value]));
}

function readAnyBlock(block: string, today: number): Partial<Record<Key, string>> {
  const lines = block.split('\n');
  const labeled = readBlock(lines);
  return Object.keys(labeled).length > 0 ? labeled : readUnlabeledBlock(lines, today);
}

export interface DeadlineGuess {
  readonly serial: number;
  readonly yearAdded: boolean;
}

function withYear(day: number, month: number, year: number | null, today: number): DeadlineGuess | null {
  if (year !== null) {
    const date: CivilDate = { year: expandYear(year), month, day };
    return isValidCivilDate(date) ? { serial: toSerial(date), yearAdded: false } : null;
  }
  const thisYear = fromSerial(today).year;
  const date: CivilDate = { year: thisYear, month, day };
  if (!isValidCivilDate(date)) return null;
  const serial = toSerial(date);
  if (today - serial > YEAR_ROLLOVER_DAYS) {
    const next: CivilDate = { year: thisYear + 1, month, day };
    return isValidCivilDate(next) ? { serial: toSerial(next), yearAdded: true } : null;
  }
  return { serial, yearAdded: true };
}

/** Reads a deadline in the forms people type: 25 Dec, 25-Dec-26, Dec 25, 25/12, 25/12/2026, 2026-12-25. Day comes before month. */
export function parseDeadline(raw: string, today: number): DeadlineGuess | null {
  const t = raw.trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/,/g, ' ').replace(/\s+/g, ' ');
  if (t === 'today') return { serial: today, yearAdded: false };
  if (t === 'tomorrow') return { serial: today + 1, yearAdded: false };

  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return withYear(Number(m[3]), Number(m[2]), Number(m[1]), today);

  m = t.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/);
  if (m) return withYear(Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : null, today);

  m = t.match(/^(\d{1,2})[\s-]?([a-z]{3,9})\.?(?:[\s-]+(\d{2}|\d{4}))?$/);
  if (m) {
    const month = monthIndex(m[2]);
    return month === null ? null : withYear(Number(m[1]), month, m[3] ? Number(m[3]) : null, today);
  }

  m = t.match(/^([a-z]{3,9})\.?[\s-]?(\d{1,2})(?:[\s-]+(\d{4}))?$/);
  if (m) {
    const month = monthIndex(m[1]);
    return month === null ? null : withYear(Number(m[2]), month, m[3] ? Number(m[3]) : null, today);
  }
  return null;
}

const PRESENTATION_RE = /\b(slides?|ppt|pptx|power\s?point|presentation)\b/i;
const DISSERTATION_RE = /\b(dissertation|thesis)\b/i;

/** Slides win over a dissertation: slides about a dissertation are still a presentation to make. */
const GUESS_ORDER: readonly (readonly [RegExp, EntryType])[] = [
  [PRESENTATION_RE, 'Presentation'],
  [DISSERTATION_RE, 'Dissertation'],
];

export function guessType(remarks: string, details: string): ParsedField<EntryType> {
  for (const [re, value] of GUESS_ORDER) {
    const hit = remarks.match(re) ?? details.match(re);
    if (hit) return { value, state: 'guessed', note: `Guessed from "${hit[0]}"` };
  }
  return { value: 'Written Assignment', state: 'guessed', note: remarks ? `Guessed from "${remarks}"` : 'No slides mentioned' };
}

function explicitType(raw: string): EntryType | null {
  if (PRESENTATION_RE.test(raw)) return 'Presentation';
  if (DISSERTATION_RE.test(raw)) return 'Dissertation';
  if (/written|essay|assignment|report/i.test(raw)) return 'Written Assignment';
  return null;
}

const missing = (note: string): ParsedField<never> => ({ value: null, state: 'missing', note });

function textField(raw: string | undefined, example: string): ParsedField<string> {
  return raw ? { value: raw, state: 'ok' } : missing(`Add a line like "${example}"`);
}

function toEntry(raw: Partial<Record<Key, string>>, today: number): ParsedEntry {
  const remarksText = raw.remarks ?? '';
  const detailsText = raw.details ?? '';

  const typeRead = raw.type ? explicitType(raw.type) : null;
  const type: ParsedField<EntryType> = typeRead ? { value: typeRead, state: 'ok' } : guessType(remarksText, detailsText);

  let deadline: ParsedField<number>;
  if (!raw.deadline) {
    deadline = missing('Add a line like "Deadline : 25 Dec"');
  } else {
    const d = parseDeadline(raw.deadline, today);
    deadline = !d
      ? missing(`Couldn't read "${raw.deadline}"`)
      : d.yearAdded
        ? { value: d.serial, state: 'guessed', note: `Year added to "${raw.deadline}"` }
        : { value: d.serial, state: 'ok' };
  }

  const amountValue = raw.amount ? parseAmount(raw.amount) : null;
  const amount: ParsedField<number> =
    amountValue !== null
      ? { value: amountValue, state: 'ok' }
      : missing(raw.amount ? `Couldn't read "${raw.amount}"` : 'Add a line like "Amount : 4000"');

  return {
    details: textField(raw.details, 'Assignment Details : Research Proposal'),
    type,
    remarks: raw.remarks ? { value: raw.remarks, state: 'ok' } : { value: '', state: 'guessed', note: 'Not in the paste, left blank' },
    deadline,
    client: textField(raw.client, 'Client : Leena T.'),
    amount,
  };
}

/**
 * Each block of lines separated by a blank line is one entry, labeled ("Key : value") or just the values
 * in the labeled order. Blocks that are neither are dropped, unless none reads: then the first block is
 * read line by line, so an entry shows from the first typed characters.
 */
export function parsePaste(text: string, today: number): ParsedEntry[] {
  const blocks = text.replace(/\r\n?/g, '\n').split(/\n\s*\n/);
  const read = blocks.map((block) => readAnyBlock(block, today)).filter((raw) => Object.keys(raw).length > 0);
  const first = blocks.find((block) => block.trim());
  const raws = read.length > 0 || first === undefined ? read : [readPartialBlock(first, today)];
  return raws.map((raw) => toEntry(raw, today));
}

export function isReady(entry: ParsedEntry): boolean {
  return Object.values(entry).every((f: ParsedField<unknown>) => f.state !== 'missing');
}

export function guessCount(entry: ParsedEntry): number {
  return Object.values(entry).filter((f: ParsedField<unknown>) => f.state === 'guessed').length;
}
