// The Data sheet's row model, shared by the Worker (reading rows) and the app (showing them).
import { parseSheetDate } from './dates';

export const SHEET_STATUSES = ['Yet to Submit', 'Done, Payment pending', 'Recd'] as const;
export type SheetStatus = (typeof SHEET_STATUSES)[number];

export const ENTRY_TYPES = ['Written Assignment', 'Presentation', 'Dissertation'] as const;
export type EntryType = (typeof ENTRY_TYPES)[number];

export const DEFAULT_DONE_BY = ['Subin', 'Anu', 'Kattu', 'Luke'] as const;

/** Overdue is computed from the deadline and never written to the sheet. */
export type Status = 'overdue' | 'due' | 'owed' | 'paid' | 'other';

export interface Entry {
  readonly row: number; // 1-based sheet row
  readonly no: string; // column A
  readonly details: string; // B
  readonly type: string; // C
  readonly remarks: string; // D
  readonly deadline: number | null; // G, as a serial
  readonly client: string; // I
  readonly amount: number | null; // J
  readonly doneBy: string; // K
  readonly statusText: string; // L, as written in the sheet
}

/** Column letters, so code that writes cells names them the way the sheet does. */
export const COL = { no: 'A', details: 'B', type: 'C', remarks: 'D', completedBy: 'E', month: 'F', deadline: 'G', days: 'H', client: 'I', amount: 'J', doneBy: 'K', status: 'L' } as const;
export const LAST_COL = COL.status;

const HEADER_DETAILS = 'assignment details';

export function normaliseStatus(text: string): SheetStatus | null {
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (t === 'yet to submit') return 'Yet to Submit';
  if (t.startsWith('done') && t.includes('payment pending')) return 'Done, Payment pending';
  if (t === 'recd' || t === 'received') return 'Recd';
  return null;
}

export function computeStatus(statusText: string, deadline: number | null, today: number): Status {
  switch (normaliseStatus(statusText)) {
    case 'Yet to Submit':
      return deadline !== null && deadline < today ? 'overdue' : 'due';
    case 'Done, Payment pending':
      return 'owed';
    case 'Recd':
      return 'paid';
    default:
      return 'other';
  }
}

/** "4,000", "₹4000", "Rs. 4000/-", "4k" → 4000. */
export function parseAmount(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? Math.round(value) : null;
  if (typeof value !== 'string') return null;
  const t = value.toLowerCase().replace(/rs\.?|inr|₹|\/-|,|\s/g, '');
  const m = t.match(/^(\d+(?:\.\d+)?)(k)?$/);
  if (!m) return null;
  const n = Number(m[1]) * (m[2] ? 1000 : 1);
  return n > 0 ? Math.round(n) : null;
}

const cellText = (v: unknown): string => (v === null || v === undefined ? '' : String(v).trim());

/**
 * Turns one row of Data!A:L (read with UNFORMATTED_VALUE) into an Entry.
 * Returns null for blank rows and the header rows repeated inside the sheet.
 */
export function rowToEntry(cells: readonly unknown[], row: number): Entry | null {
  const details = cellText(cells[1]);
  if (!details || details.toLowerCase() === HEADER_DETAILS) return null;
  if (cellText(cells[11]).toLowerCase() === 'payment status') return null;
  return {
    row,
    no: cellText(cells[0]),
    details,
    type: cellText(cells[2]),
    remarks: cellText(cells[3]),
    deadline: parseSheetDate(cells[6]),
    client: cellText(cells[8]).replace(/\s+/g, ' '),
    amount: parseAmount(cells[9]),
    doneBy: cellText(cells[10]),
    statusText: cellText(cells[11]),
  };
}

/** "Written" or "Slides", for the compact caption under a row title. */
export function shortType(type: string): string {
  return /present/i.test(type) ? 'Slides' : /written/i.test(type) ? 'Written' : type;
}
