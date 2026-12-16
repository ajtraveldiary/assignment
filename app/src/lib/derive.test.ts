import { describe, expect, it } from 'vitest';
import { toSerial } from '../../shared/dates';
import type { Entry } from '../../shared/entries';
import { filterEntries, monthBars, owedByClient, searchEntries, summariseToday, sumAmount, withStatus, type ViewEntry } from './derive';

const s = (year: number, month: number, day: number) => toSerial({ year, month, day });
const TODAY = s(2026, 12, 15);

function makeEntry(overrides: Partial<Entry> & { row: number }): Entry {
  return {
    no: String(overrides.row - 1),
    details: 'Essay',
    type: 'Written Assignment',
    remarks: '1500 words',
    deadline: TODAY,
    client: 'Leena T.',
    amount: 2000,
    doneBy: 'Subin',
    statusText: 'Yet to Submit',
    ...overrides,
  };
}

function makeView(overrides: Partial<Entry> & { row: number }): ViewEntry {
  return withStatus([makeEntry(overrides)], TODAY)[0];
}

describe('withStatus and sumAmount', () => {
  it('derives status for every row without mutating input entries', () => {
    const raw = [
      makeEntry({ row: 2, deadline: TODAY - 1, statusText: 'Yet to Submit' }),
      makeEntry({ row: 3, deadline: TODAY, statusText: 'Yet to Submit' }),
      makeEntry({ row: 4, deadline: null, statusText: 'Yet to Submit' }),
      makeEntry({ row: 5, deadline: TODAY - 10, statusText: 'Done, Payment pending' }),
      makeEntry({ row: 6, deadline: TODAY - 20, statusText: 'Recd' }),
      makeEntry({ row: 7, deadline: TODAY, statusText: 'Cancelled' }),
    ];
    expect(withStatus(raw, TODAY).map((e) => e.status)).toEqual(['overdue', 'due', 'due', 'owed', 'paid', 'other']);
  });

  it('sums amounts and treats missing amounts as zero', () => {
    expect(sumAmount([])).toBe(0);
    expect(sumAmount([makeEntry({ row: 2, amount: 1500 }), makeEntry({ row: 3, amount: null }), makeEntry({ row: 4, amount: 2500 })])).toBe(4000);
  });
});

describe('summariseToday', () => {
  it('groups overdue, dueThisWeek, owed and receivedThisMonth with proper bounds and ordering', () => {
    const entries = withStatus(
      [
        makeEntry({ row: 10, deadline: TODAY - 2, statusText: 'Yet to Submit' }),
        makeEntry({ row: 11, deadline: TODAY - 5, statusText: 'Yet to Submit' }),
        makeEntry({ row: 12, deadline: TODAY - 5, statusText: 'Yet to Submit' }),
        makeEntry({ row: 13, deadline: TODAY + 6, statusText: 'Yet to Submit' }),
        makeEntry({ row: 14, deadline: TODAY, statusText: 'Yet to Submit' }),
        makeEntry({ row: 15, deadline: TODAY + 7, statusText: 'Yet to Submit' }), // outside 7-day window
        makeEntry({ row: 16, deadline: null, statusText: 'Yet to Submit' }),
        makeEntry({ row: 17, deadline: s(2026, 10, 1), statusText: 'Done, Payment pending' }),
        makeEntry({ row: 18, deadline: s(2026, 12, 1), statusText: 'Recd' }),
        makeEntry({ row: 19, deadline: s(2026, 12, 31), statusText: 'Recd' }),
        makeEntry({ row: 20, deadline: s(2026, 11, 30), statusText: 'Recd' }),
        makeEntry({ row: 21, deadline: s(2027, 1, 1), statusText: 'Recd' }),
        makeEntry({ row: 22, deadline: null, statusText: 'Recd' }),
      ],
      TODAY,
    );

    const summary = summariseToday(entries, TODAY);
    expect(summary.overdue.map((e) => e.row)).toEqual([11, 12, 10]);
    expect(summary.dueThisWeek.map((e) => e.row)).toEqual([14, 13]);
    expect(summary.owed.map((e) => e.row)).toEqual([17]);
    expect(summary.receivedThisMonth.map((e) => e.row)).toEqual([18, 19]);
  });
});

describe('owedByClient', () => {
  it('groups unpaid entries case-insensitively, tracks oldest deadline, and sorts largest total first', () => {
    const entries = [
      makeView({ row: 2, client: 'leena t.', amount: 1500, deadline: s(2026, 12, 5), statusText: 'Done, Payment pending' }),
      makeView({ row: 3, client: 'Leena T.', amount: 2500, deadline: s(2026, 11, 20), statusText: 'Done, Payment pending' }),
      makeView({ row: 4, client: 'Leena T.', amount: null, deadline: null, statusText: 'Done, Payment pending' }),
      makeView({ row: 5, client: 'Aarav', amount: 4000, deadline: null, statusText: 'Done, Payment pending' }),
      makeView({ row: 6, client: 'Zoya', amount: 1000, deadline: s(2026, 12, 1), statusText: 'Done, Payment pending' }),
      makeView({ row: 7, client: 'Zoya', amount: 9000, deadline: s(2026, 12, 1), statusText: 'Recd' }),
      makeView({ row: 8, client: 'Zoya', amount: 9000, deadline: s(2026, 12, 1), statusText: 'Yet to Submit' }),
    ];

    const grouped = owedByClient(entries);
    expect(grouped.map((c) => [c.client, c.total, c.oldest, c.entries.map((e) => e.row)])).toEqual([
      ['Aarav', 4000, null, [5]],
      ['Leena T.', 4000, s(2026, 11, 20), [3, 2, 4]],
      ['Zoya', 1000, s(2026, 12, 1), [6]],
    ]);
  });
});

describe('monthBars', () => {
  it('builds trailing months oldest-first across year boundaries and separates received vs pending', () => {
    const febToday = s(2026, 2, 10);
    const entries = withStatus(
      [
        makeEntry({ row: 2, deadline: s(2025, 9, 15), amount: 1000, statusText: 'Recd' }),
        makeEntry({ row: 3, deadline: s(2025, 12, 20), amount: 3000, statusText: 'Done, Payment pending' }),
        makeEntry({ row: 4, deadline: s(2026, 1, 5), amount: 2000, statusText: 'Recd' }),
        makeEntry({ row: 5, deadline: s(2026, 2, 1), amount: 4000, statusText: 'Recd' }),
        makeEntry({ row: 6, deadline: s(2026, 2, 9), amount: 1500, statusText: 'Done, Payment pending' }),
        makeEntry({ row: 7, deadline: s(2026, 2, 15), amount: 9999, statusText: 'Yet to Submit' }),
        makeEntry({ row: 8, deadline: s(2025, 8, 31), amount: 5000, statusText: 'Recd' }), // before 6-month window
        makeEntry({ row: 9, deadline: null, amount: 5000, statusText: 'Recd' }),
      ],
      febToday,
    );

    const bars = monthBars(entries, febToday, 6);
    expect(bars).toEqual([
      { key: 'Sep 25', label: 'Sep', year: 2025, month: 9, received: 1000, pending: 0, isCurrent: false },
      { key: 'Oct 25', label: 'Oct', year: 2025, month: 10, received: 0, pending: 0, isCurrent: false },
      { key: 'Nov 25', label: 'Nov', year: 2025, month: 11, received: 0, pending: 0, isCurrent: false },
      { key: 'Dec 25', label: 'Dec', year: 2025, month: 12, received: 0, pending: 3000, isCurrent: false },
      { key: 'Jan 26', label: 'Jan', year: 2026, month: 1, received: 2000, pending: 0, isCurrent: false },
      { key: 'Feb 26', label: 'Feb', year: 2026, month: 2, received: 4000, pending: 1500, isCurrent: true },
    ]);
  });
});

describe('filterEntries', () => {
  const sample = withStatus(
    [
      makeEntry({ row: 2, no: '101', details: 'Health Policy', client: 'Meera', remarks: '2500 words', doneBy: 'Subin', deadline: TODAY - 3, statusText: 'Yet to Submit' }),
      makeEntry({ row: 3, no: '102', details: 'Marketing Slides', client: 'Joel', remarks: '12 slides', doneBy: 'Anu', deadline: TODAY + 2, statusText: 'Yet to Submit' }),
      makeEntry({ row: 4, no: '103', details: 'Finance Report', client: 'Meera', remarks: 'urgent', doneBy: 'Anu', deadline: null, statusText: 'Yet to Submit' }),
      makeEntry({ row: 5, no: '104', details: 'Nursing Reflection', client: 'Sonia', remarks: 'done', doneBy: 'Kattu', deadline: s(2026, 11, 18), statusText: 'Done, Payment pending' }),
      makeEntry({ row: 6, no: '105', details: 'Case Study', client: 'Meera', remarks: '', doneBy: 'Subin', deadline: s(2026, 12, 4), statusText: 'Recd' }),
      makeEntry({ row: 7, no: '106', details: 'Old Draft', client: 'Luke', remarks: '', doneBy: 'Luke', deadline: s(2026, 12, 1), statusText: 'Cancelled' }),
    ],
    TODAY,
  );

  it('includes both due and overdue under the due filter', () => {
    const due = filterEntries(sample, { status: 'due', by: [], q: '' });
    expect(due.map((e) => e.row).sort()).toEqual([2, 3, 4]);
  });

  // Deadlines in `sample`: row 3 = Dec 17, row 2 = Dec 12, row 6 = Dec 4, row 7 = Dec 1, row 5 = Nov 18, row 4 = none.
  it('sorts newest deadline first, with undated rows last; Due instead goes soonest deadline first', () => {
    const shuffled = [sample[4], sample[0], sample[5], sample[2], sample[1], sample[3]];
    expect(filterEntries(shuffled, { status: 'all', by: [], q: '' }).map((e) => e.row)).toEqual([3, 2, 6, 7, 5, 4]);
    expect(filterEntries(shuffled, { status: 'due', by: [], q: '' }).map((e) => e.row)).toEqual([2, 3, 4]);
    expect(filterEntries(sample, { status: 'owed', by: [], q: '' }).map((e) => e.row)).toEqual([5]);
    expect(filterEntries(sample, { status: 'paid', by: [], q: '' }).map((e) => e.row)).toEqual([6]);
  });

  it('puts the row lower in the sheet first when deadlines are the same', () => {
    const sameDay = withStatus(
      [
        makeEntry({ row: 10, deadline: s(2026, 12, 10) }),
        makeEntry({ row: 12, deadline: s(2026, 12, 10) }),
        makeEntry({ row: 11, deadline: s(2026, 12, 11) }),
        makeEntry({ row: 9, deadline: null }),
        makeEntry({ row: 13, deadline: null }),
      ],
      TODAY,
    );
    expect(filterEntries(sameDay, { status: 'all', by: [], q: '' }).map((e) => e.row)).toEqual([11, 12, 10, 13, 9]);
    expect(filterEntries(sameDay, { status: 'due', by: [], q: '' }).map((e) => e.row)).toEqual([12, 10, 11, 13, 9]);
  });

  it('filters by doneBy (case-insensitive), month key, and search query across details/client/remarks/no', () => {
    expect(filterEntries(sample, { status: 'all', by: ['subin', 'ANU'], q: '' }).map((e) => e.row)).toEqual([3, 2, 6, 4]);
    expect(filterEntries(sample, { status: 'all', by: [], q: '', month: 'Dec 26' }).map((e) => e.row)).toEqual([3, 2, 6, 7]);
    expect(filterEntries(sample, { status: 'all', by: [], q: '  meera  ' }).map((e) => e.row)).toEqual([2, 6, 4]);
    expect(filterEntries(sample, { status: 'all', by: [], q: '12 SLIDES' }).map((e) => e.row)).toEqual([3]);
    expect(filterEntries(sample, { status: 'all', by: [], q: '104' }).map((e) => e.row)).toEqual([5]);
  });
});

describe('searchEntries', () => {
  const list = [
    makeView({ row: 9, no: '201', details: 'Health Policy', client: 'Meera', remarks: '2500 words' }),
    makeView({ row: 3, no: '202', details: 'Marketing Slides', client: 'Joel', remarks: 'urgent' }),
  ];

  it('returns the same list when the query is blank', () => {
    expect(searchEntries(list, '   ')).toBe(list);
  });

  it('matches title, client, remarks and number regardless of case, keeping order', () => {
    expect(searchEntries(list, 'health').map((e) => e.row)).toEqual([9]);
    expect(searchEntries(list, ' JOEL ').map((e) => e.row)).toEqual([3]);
    expect(searchEntries(list, 'urgent').map((e) => e.row)).toEqual([3]);
    expect(searchEntries(list, '201').map((e) => e.row)).toEqual([9]);
    expect(searchEntries(list, 'nothing like this')).toEqual([]);
  });
});
