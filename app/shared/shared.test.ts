import { describe, expect, it } from 'vitest';
import {
  formatSheetDate, formatShortDate, fromIsoDate, monthKey, parseSheetDate, relativeDeadline, toIsoDate, toSerial, todaySerial,
} from './dates';
import { computeStatus, normaliseStatus, parseAmount, rowToEntry, shortType } from './entries';
import { guessCount, isReady, parseDeadline, parsePaste } from './parse';

// 15 Dec 2026, the sheet's own serial for 1-Dec-26 is 46357.
const TODAY = toSerial({ year: 2026, month: 12, day: 15 });

describe('dates', () => {
  it('matches the sheet serial for 1-Dec-26', () => {
    expect(toSerial({ year: 2026, month: 12, day: 1 })).toBe(46357);
    expect(parseSheetDate(46357)).toBe(46357);
    expect(parseSheetDate('1-Dec-26')).toBe(46357);
    expect(parseSheetDate('1-Feb-2027')).toBe(toSerial({ year: 2027, month: 2, day: 1 }));
  });

  it('rejects text that is not a date', () => {
    expect(parseSheetDate('')).toBeNull();
    expect(parseSheetDate('31-Feb-26')).toBeNull();
    expect(parseSheetDate('soon')).toBeNull();
  });

  it('computes today in IST, not UTC', () => {
    // 20:00 UTC on 14 Dec is 01:30 on 15 Dec in India.
    expect(todaySerial(new Date('2026-12-14T20:00:00Z'))).toBe(TODAY);
  });

  it('formats dates the way the design system says', () => {
    expect(formatShortDate(toSerial({ year: 2026, month: 12, day: 10 }), TODAY)).toBe('10 Dec');
    expect(formatShortDate(toSerial({ year: 2027, month: 2, day: 1 }), TODAY)).toBe('1 Feb 2027');
    expect(formatSheetDate(46357)).toBe('1-Dec-26');
    expect(monthKey(46357)).toBe('Dec 26');
    expect(fromIsoDate(toIsoDate(46357))).toBe(46357);
  });

  it('describes deadlines relative to today', () => {
    expect(relativeDeadline(TODAY, TODAY)).toBe('Today');
    expect(relativeDeadline(TODAY + 1, TODAY)).toBe('Tomorrow');
    expect(relativeDeadline(TODAY + 5, TODAY)).toBe('In 5 days');
    expect(relativeDeadline(TODAY - 1, TODAY)).toBe('1 day late');
    expect(relativeDeadline(TODAY - 3, TODAY)).toBe('3 days late');
  });
});

describe('entries', () => {
  it('normalises the status spellings found in the sheet', () => {
    expect(normaliseStatus('done, Payment pending')).toBe('Done, Payment pending');
    expect(normaliseStatus(' Recd ')).toBe('Recd');
    expect(normaliseStatus('Payment Status')).toBeNull();
  });

  it('computes overdue only for unsubmitted work past its deadline', () => {
    expect(computeStatus('Yet to Submit', TODAY - 1, TODAY)).toBe('overdue');
    expect(computeStatus('Yet to Submit', TODAY, TODAY)).toBe('due');
    expect(computeStatus('Done, Payment pending', TODAY - 30, TODAY)).toBe('owed');
    expect(computeStatus('Recd', TODAY - 30, TODAY)).toBe('paid');
    expect(computeStatus('', null, TODAY)).toBe('other');
  });

  it('reads amounts written in different ways', () => {
    expect(parseAmount('4,000')).toBe(4000);
    expect(parseAmount('₹ 4000')).toBe(4000);
    expect(parseAmount('Rs. 3,500/-')).toBe(3500);
    expect(parseAmount('4k')).toBe(4000);
    expect(parseAmount(2000)).toBe(2000);
    expect(parseAmount('free')).toBeNull();
    expect(parseAmount(0)).toBeNull();
  });

  it('maps a sheet row and skips blank and header rows', () => {
    const cells = ['2437', 'Podcast Individual Reflection', 'Written Assignment', '2000 words', 46357, 'Dec 26', 46357, -14, 'Jimsy  James ', 3000, 'Subin', 'Yet to Submit'];
    expect(rowToEntry(cells, 2438)).toEqual({
      row: 2438, no: '2437', details: 'Podcast Individual Reflection', type: 'Written Assignment', remarks: '2000 words',
      deadline: 46357, client: 'Jimsy James', amount: 3000, doneBy: 'Subin', statusText: 'Yet to Submit',
    });
    expect(rowToEntry([], 5)).toBeNull();
    expect(rowToEntry(['', 'Assignment Details', 'Type'], 6)).toBeNull();
    expect(rowToEntry(['', 'x', '', '', '', '', '', '', '', '', '', 'Payment Status'], 7)).toBeNull();
  });

  it('shortens the type for row captions', () => {
    expect(shortType('Written Assignment')).toBe('Written');
    expect(shortType('Presentation')).toBe('Slides');
    expect(shortType('Dissertation')).toBe('Dissertation');
  });
});

describe('parseDeadline', () => {
  const s = (year: number, month: number, day: number) => toSerial({ year, month, day });

  it.each([
    ['25 Dec', s(2026, 12, 25), true],
    ['25th December', s(2026, 12, 25), true],
    ['Dec 25', s(2026, 12, 25), true],
    ['25-Dec-26', s(2026, 12, 25), false],
    ['25 Dec 2026', s(2026, 12, 25), false],
    ['25/12', s(2026, 12, 25), true],
    ['25/12/2026', s(2026, 12, 25), false],
    ['25.12.26', s(2026, 12, 25), false],
    ['2026-12-25', s(2026, 12, 25), false],
    ['10 Jan', s(2027, 1, 10), true], // already well past this year, so next year
    ['10 Dec', s(2026, 12, 10), true], // a few days late stays this year
    ['today', TODAY, false],
    ['tomorrow', TODAY + 1, false],
  ])('reads %s', (raw, serial, yearAdded) => {
    expect(parseDeadline(raw, TODAY)).toEqual({ serial, yearAdded });
  });

  it('returns null for text that is not a date', () => {
    expect(parseDeadline('next week', TODAY)).toBeNull();
    expect(parseDeadline('31/02', TODAY)).toBeNull();
  });
});

describe('parsePaste', () => {
  it('reads the documented format and guesses the type', () => {
    const [e] = parsePaste('Assignment Details : Research Proposal\nRemarks : 3000 words\nDeadline : 25 Dec\nClient : Leena T.\nAmount : 4,000', TODAY);
    expect(e.details).toEqual({ value: 'Research Proposal', state: 'ok' });
    expect(e.type).toMatchObject({ value: 'Written Assignment', state: 'guessed' });
    expect(e.remarks).toEqual({ value: '3000 words', state: 'ok' });
    expect(e.deadline).toMatchObject({ value: toSerial({ year: 2026, month: 12, day: 25 }), state: 'guessed' });
    expect(e.client).toEqual({ value: 'Leena T.', state: 'ok' });
    expect(e.amount).toEqual({ value: 4000, state: 'ok' });
    expect(isReady(e)).toBe(true);
    expect(guessCount(e)).toBe(2);
  });

  it('accepts dashes, any case and WhatsApp bold keys', () => {
    const [e] = parsePaste('*ASSIGNMENT DETAILS* - Leading Change ppt\nremarks - 10 Slides\nDEADLINE - 8-Dec-26\nclient - Joel Mathew\namount - Rs 3000', TODAY);
    expect(e.details.value).toBe('Leading Change ppt');
    expect(e.type).toMatchObject({ value: 'Presentation', note: 'Guessed from "Slides"' });
    expect(e.deadline).toEqual({ value: toSerial({ year: 2026, month: 12, day: 8 }), state: 'ok' });
    expect(e.amount.value).toBe(3000);
  });

  it('splits blocks on blank lines and flags missing fields', () => {
    const entries = parsePaste('Assignment Details : A\nClient : X\nDeadline : 1/1/27\nAmount : 2000\n\n\nAssignment Details : B\nDeadline : sometime', TODAY);
    expect(entries).toHaveLength(2);
    expect(isReady(entries[0])).toBe(true);
    expect(entries[1].client.state).toBe('missing');
    expect(entries[1].deadline).toMatchObject({ state: 'missing', note: 'Couldn\'t read "sometime"' });
    expect(entries[1].amount.state).toBe('missing');
    expect(isReady(entries[1])).toBe(false);
  });

  it('joins unkeyed lines onto the details, keeps hyphenated titles and ignores chatter', () => {
    const [e] = parsePaste('Hi, details below\nAssignment Details : Health - Part 1\nreflective essay\nType : Written\nDeadline : 1 Jan\nClient : Sonia\nAmount : 2000', TODAY);
    expect(e.details.value).toBe('Health - Part 1 reflective essay');
    expect(e.type).toEqual({ value: 'Written Assignment', state: 'ok' });
  });

  it('guesses a dissertation from the details or remarks', () => {
    const [a] = parsePaste('Assignment Details : MSc Dissertation - Chapter 2\nDeadline : 1 Jan\nClient : Sonia\nAmount : 9000', TODAY);
    expect(a.type).toMatchObject({ value: 'Dissertation', state: 'guessed', note: 'Guessed from "Dissertation"' });
    const [b] = parsePaste('Assignment Details : Final project\nRemarks : thesis, 12000 words\nDeadline : 1 Jan\nClient : Sonia\nAmount : 9000', TODAY);
    expect(b.type).toMatchObject({ value: 'Dissertation', state: 'guessed', note: 'Guessed from "thesis"' });
  });

  it('reads an explicit dissertation type', () => {
    const [e] = parsePaste('Assignment Details : Final project\nType : Dissertation\nDeadline : 1 Jan\nClient : Sonia\nAmount : 9000', TODAY);
    expect(e.type).toEqual({ value: 'Dissertation', state: 'ok' });
  });

  it('shows an entry from the first typed characters', () => {
    const [a] = parsePaste('Resea', TODAY);
    expect(a.details).toEqual({ value: 'Resea', state: 'ok' });
    expect(a.deadline.state).toBe('missing');
    const [b] = parsePaste('Research Proposal\n3000 words\n25 De', TODAY);
    expect(b.remarks.value).toBe('3000 words');
    expect(b.deadline).toMatchObject({ state: 'missing', note: 'Couldn\'t read "25 De"' });
    const [c] = parsePaste('Research Proposal\n25 Dec\nLeena', TODAY);
    expect(c.deadline.state).toBe('guessed');
    expect(c.client.value).toBe('Leena');
  });

  it('still drops chatter blocks once another block reads', () => {
    const entries = parsePaste('Hi, details below\n\nAssignment Details : A\nDeadline : 1 Jan\nClient : X\nAmount : 2000', TODAY);
    expect(entries).toHaveLength(1);
    expect(entries[0].details.value).toBe('A');
  });

  it('reads values without labels in the documented order', () => {
    const [e] = parsePaste('Research Proposal\n3000 words\n25 Dec\nLeena T.\n4,000', TODAY);
    expect(e.details).toEqual({ value: 'Research Proposal', state: 'ok' });
    expect(e.remarks).toEqual({ value: '3000 words', state: 'ok' });
    expect(e.deadline).toMatchObject({ value: toSerial({ year: 2026, month: 12, day: 25 }), state: 'guessed' });
    expect(e.client).toEqual({ value: 'Leena T.', state: 'ok' });
    expect(e.amount).toEqual({ value: 4000, state: 'ok' });
    expect(isReady(e)).toBe(true);
  });

  it('reads four unlabeled values as details, deadline, client and amount', () => {
    const [e] = parsePaste('Leading Change ppt\n8-Dec-26\nJoel Mathew\nRs 3000', TODAY);
    expect(e.details.value).toBe('Leading Change ppt');
    expect(e.remarks).toMatchObject({ value: '', state: 'guessed' });
    expect(e.type).toMatchObject({ value: 'Presentation', state: 'guessed' });
    expect(e.deadline).toEqual({ value: toSerial({ year: 2026, month: 12, day: 8 }), state: 'ok' });
    expect(e.client.value).toBe('Joel Mathew');
    expect(e.amount.value).toBe(3000);
    expect(isReady(e)).toBe(true);
  });

  it('reads several unlabeled blocks and mixes them with labeled ones', () => {
    const entries = parsePaste('A\n1000 words\n1/1/27\nX\n2000\n\nAssignment Details : B\nDeadline : 2 Jan\nClient : Y\nAmount : 1500', TODAY);
    expect(entries).toHaveLength(2);
    expect(entries.map((e) => e.details.value)).toEqual(['A', 'B']);
    expect(entries.every(isReady)).toBe(true);
  });

  it('flags unlabeled values that do not validate', () => {
    const [e] = parsePaste('Essay\n2000 words\n25 Dec\nSonia\nlater', TODAY);
    expect(e.amount).toMatchObject({ state: 'missing', note: 'Couldn\'t read "later"' });
    expect(isReady(e)).toBe(false);
  });

  it('shows unlabeled text with no date or amount as an entry that is not ready', () => {
    const [e] = parsePaste('hi\nhow are you\nsee you\ntomorrow maybe\nbye', TODAY);
    expect(e.details.value).toBe('hi');
    expect(isReady(e)).toBe(false);
    expect(isReady(parsePaste('one\ntwo\nthree', TODAY)[0])).toBe(false);
  });

  it('returns nothing for empty text', () => {
    expect(parsePaste('', TODAY)).toEqual([]);
    expect(parsePaste('  \n\n ', TODAY)).toEqual([]);
  });
});
