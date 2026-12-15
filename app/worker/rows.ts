// Builds the cells for a new Data row, copying how existing rows are filled in.
import type { EntryType, SheetStatus } from '../shared/entries';

export interface NewEntry {
  readonly details: string;
  readonly type: EntryType;
  readonly remarks: string;
  readonly deadline: number; // serial
  readonly client: string;
  readonly amount: number;
  readonly doneBy: string;
  readonly status: SheetStatus;
}

/** The subset of the Sheets API CellData this app writes. */
export interface CellData {
  readonly userEnteredValue?: { stringValue?: string; numberValue?: number; formulaValue?: string };
  readonly userEnteredFormat?: { numberFormat: { type: 'DATE'; pattern: string } };
}

const DATE_FORMAT = { numberFormat: { type: 'DATE', pattern: 'D-MMM-YY' } } as const;

const str = (v: string): CellData => ({ userEnteredValue: { stringValue: v } });
const num = (v: number): CellData => ({ userEnteredValue: { numberValue: v } });
const formula = (v: string): CellData => ({ userEnteredValue: { formulaValue: v } });
const date = (serial: number): CellData => ({ userEnteredValue: { numberValue: serial }, userEnteredFormat: DATE_FORMAT });

/**
 * Columns A to L for sheet row `row` (1-based):
 * A `=A{row-1}+1`, E "Completed by" = the deadline, F `=TEXT(E,"mmm yy")`, H days-to-deadline formula.
 */
export function buildRowCells(entry: NewEntry, row: number): CellData[] {
  return [
    formula(`=A${row - 1}+1`),
    str(entry.details),
    str(entry.type),
    str(entry.remarks),
    date(entry.deadline),
    { ...formula(`=TEXT(E${row},"mmm yy")`), userEnteredFormat: DATE_FORMAT },
    date(entry.deadline),
    formula(`=IF(L${row}="Yet to Submit", G${row}-TODAY(), "")`),
    str(entry.client),
    num(entry.amount),
    str(entry.doneBy),
    str(entry.status),
  ];
}
