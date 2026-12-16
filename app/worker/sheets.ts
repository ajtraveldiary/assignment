// Reads and writes the Data tab through the Google Sheets REST API.
import { z } from 'zod';
import { COL, LAST_COL, rowToEntry, type Entry, type SheetStatus } from '../shared/entries';
import { UpstreamError } from './google';
import { buildRowCells, type NewEntry } from './rows';

const API = 'https://sheets.googleapis.com/v4/spreadsheets';
const FIRST_DATA_ROW = 2;
/** Columns A to L, the ones every entry row fills. */
const ENTRY_COLUMN_COUNT = Object.keys(COL).length;
/** The thin black line the hand-made rows use; the tab hides gridlines, so a row without it looks unfinished. */
const CELL_BORDER = { style: 'SOLID', width: 1, colorStyle: { rgbColor: {} } } as const;

export class ConflictError extends Error {}

export interface RowRef {
  readonly row: number;
  /** What the app showed for this row, to make sure the row has not moved since. */
  readonly details: string;
  readonly client: string;
}

interface SheetsDeps {
  readonly spreadsheetId: string;
  readonly tab: string;
  readonly getToken: () => Promise<string>;
  readonly fetcher?: typeof fetch;
}

const valuesSchema = z.object({ values: z.array(z.array(z.unknown())).optional() });
const batchValuesSchema = z.object({ valueRanges: z.array(valuesSchema).optional() });
const metaSchema = z.object({
  sheets: z.array(z.object({ properties: z.object({ sheetId: z.number(), title: z.string(), gridProperties: z.object({ rowCount: z.number() }) }) })),
});

const sameText = (a: string, b: string): boolean => a.trim().replace(/\s+/g, ' ').toLowerCase() === b.trim().replace(/\s+/g, ' ').toLowerCase();

export function createSheets({ spreadsheetId, tab, getToken, fetcher = fetch }: SheetsDeps) {
  const quotedTab = `'${tab.replace(/'/g, "''")}'`;
  const base = `${API}/${encodeURIComponent(spreadsheetId)}`;

  async function call(path: string, init: RequestInit = {}): Promise<unknown> {
    const token = await getToken();
    const res = await fetcher(`${base}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...init.headers },
    });
    if (!res.ok) {
      let hint = res.status === 403 ? ' (is the sheet shared with the service account?)' : '';
      if (res.status === 403) {
        const err = (await res.json().catch(() => null)) as { error?: { message?: string; details?: { reason?: string }[] } } | null;
        const disabled = err?.error?.details?.some((d) => d.reason === 'SERVICE_DISABLED') || err?.error?.message?.includes('has not been used in project');
        if (disabled) hint = ' (enable the Google Sheets API in the Google Cloud project)';
      }
      throw new UpstreamError(`Google Sheets returned ${res.status}${hint}`, res.status);
    }
    return res.json();
  }

  async function readRows(fromRow: number, toRow?: number): Promise<unknown[][]> {
    const range = encodeURIComponent(`${quotedTab}!${COL.no}${fromRow}:${LAST_COL}${toRow ?? ''}`);
    const body = valuesSchema.parse(await call(`/values/${range}?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`));
    return body.values ?? [];
  }

  async function sheetMeta(): Promise<{ sheetId: number; rowCount: number }> {
    const body = metaSchema.parse(await call('/?fields=sheets.properties(sheetId,title,gridProperties.rowCount)'));
    const sheet = body.sheets.find((s) => s.properties.title === tab);
    if (!sheet) throw new UpstreamError(`No tab called "${tab}" in the spreadsheet`, 404);
    return { sheetId: sheet.properties.sheetId, rowCount: sheet.properties.gridProperties.rowCount };
  }

  /** Every real entry in the tab, skipping blank rows and repeated header rows. */
  async function listEntries(): Promise<Entry[]> {
    const rows = await readRows(FIRST_DATA_ROW);
    return rows.flatMap((cells, i) => rowToEntry(cells, FIRST_DATA_ROW + i) ?? []);
  }

  /** Writes new rows straight after the last used row. Returns the rows written and the tab's id, for a link. */
  async function appendEntries(entries: readonly NewEntry[]): Promise<{ rows: number[]; sheetId: number }> {
    const [rows, meta] = await Promise.all([readRows(FIRST_DATA_ROW), sheetMeta()]);
    // The new row goes after the last row with assignment details, so stray values further right or below don't push it down.
    const lastUsed = rows.findLastIndex((cells) => String(cells[1] ?? '').trim() !== '');
    const firstNew = FIRST_DATA_ROW + lastUsed + 1;
    const lastNew = firstNew + entries.length - 1;
    const requests: object[] = [];
    if (lastNew > meta.rowCount) {
      requests.push({ appendDimension: { sheetId: meta.sheetId, dimension: 'ROWS', length: lastNew - meta.rowCount } });
    }
    requests.push({
      updateCells: {
        start: { sheetId: meta.sheetId, rowIndex: firstNew - 1, columnIndex: 0 },
        rows: entries.map((entry, i) => ({ values: buildRowCells(entry, firstNew + i) })),
        fields: 'userEnteredValue,userEnteredFormat.numberFormat',
      },
    });
    requests.push({
      updateBorders: {
        range: { sheetId: meta.sheetId, startRowIndex: firstNew - 1, endRowIndex: lastNew, startColumnIndex: 0, endColumnIndex: ENTRY_COLUMN_COUNT },
        top: CELL_BORDER,
        bottom: CELL_BORDER,
        left: CELL_BORDER,
        right: CELL_BORDER,
        innerHorizontal: CELL_BORDER,
        innerVertical: CELL_BORDER,
      },
    });
    await call(':batchUpdate', { method: 'POST', body: JSON.stringify({ requests }) });
    return { rows: entries.map((_, i) => firstNew + i), sheetId: meta.sheetId };
  }

  /** Sets column L on each row, after checking every row still holds the entry the app showed. */
  async function setStatus(refs: readonly RowRef[], status: SheetStatus): Promise<void> {
    const ranges = refs.map((r) => `ranges=${encodeURIComponent(`${quotedTab}!${COL.no}${r.row}:${LAST_COL}${r.row}`)}`).join('&');
    const body = batchValuesSchema.parse(await call(`/values:batchGet?${ranges}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`));
    refs.forEach((ref, i) => {
      const entry = rowToEntry(body.valueRanges?.[i]?.values?.[0] ?? [], ref.row);
      if (!entry || !sameText(entry.details, ref.details) || !sameText(entry.client, ref.client)) {
        throw new ConflictError(`Row ${ref.row} has changed in the sheet.`);
      }
    });
    await call('/values:batchUpdate', {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: refs.map((r) => ({ range: `${quotedTab}!${COL.status}${r.row}`, values: [[status]] })),
      }),
    });
  }

  return { listEntries, sheetMeta, appendEntries, setStatus };
}

export type SheetsClient = ReturnType<typeof createSheets>;
