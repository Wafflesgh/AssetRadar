/** personalCalendar.test.ts — Tests for merging, filtering, deduplicating, and WIB week grouping. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { groupByWeek, mergeCalendar, toWibDate } from './personalCalendar.ts';

test('merges all sources, sorts by date, and enforces 60-day window', () => {
  const items = mergeCalendar(
    {
      corporate: [
        { symbol: 'BBCA.JK', type: 'exDividend', date: '2026-05-15', amount: 250 },
        { symbol: 'BBRI.JK', type: 'earnings', date: '2026-08-01' }, // >60d away -> excluded
        { symbol: 'TLKM.JK', type: 'dividend', date: '2026-04-01' }, // before today -> excluded
      ],
      fomc: [{ date: '2026-05-06' }],
      macro: [{ type: 'biRate', date: '2026-05-20', title: 'BI Rate' }],
      sbn: [{ code: 'ORI029', offerStart: '2026-05-04', offerEnd: '2026-05-28' }],
    },
    { onlyMine: false, held: new Set(['BBCA.JK']), watchlist: new Set() },
    '2026-05-01'
  );

  assert.deepEqual(
    items.map((x) => `${x.date}:${x.kind}`),
    [
      '2026-05-04:sbnStart',
      '2026-05-06:fomc',
      '2026-05-15:exDividend',
      '2026-05-20:biRate',
      '2026-05-28:sbnEnd',
    ]
  );
  assert.equal(items.find((x) => x.symbol === 'BBCA.JK')?.isHeld, true);

  const weeks = groupByWeek(items);
  assert.ok(weeks.length >= 3);
  assert.equal(weeks[0].weekStart, '2026-05-04');
});

test('"My stocks only" keeps market-wide events while filtering non-owned stocks', () => {
  const items = mergeCalendar(
    {
      corporate: [
        { symbol: 'BBCA.JK', type: 'exDividend', date: '2026-05-10' },
        { symbol: 'ASII.JK', type: 'exDividend', date: '2026-05-11' },
        { symbol: 'TLKM.JK', type: 'earnings', date: '2026-05-12' },
      ],
      fomc: [{ date: '2026-05-06' }],
      sbn: [{ code: 'SR024', offerStart: '2026-05-08', offerEnd: null }],
    },
    { onlyMine: true, held: new Set(['BBCA.JK']), watchlist: new Set(['TLKM.JK']) },
    '2026-05-01'
  );

  const symbols = items.filter((x) => x.symbol).map((x) => x.symbol);
  assert.deepEqual(symbols, ['BBCA.JK', 'TLKM.JK']);
  assert.equal(items.some((x) => x.kind === 'fomc'), true);
  assert.equal(items.some((x) => x.kind === 'sbnStart'), true);
});

test('WIB date at 23:30 UTC rolls over to the next calendar day', () => {
  assert.equal(toWibDate('2026-05-10T23:30:00Z'), '2026-05-11');
  assert.equal(toWibDate(new Date('2026-12-31T23:30:00Z')), '2027-01-01');
});

test('duplicate events across sources (e.g. FOMC in both FOMC_MEETINGS and macro) are removed', () => {
  const items = mergeCalendar(
    {
      corporate: [
        { symbol: 'BBCA.JK', type: 'exDividend', date: '2026-05-15' },
        { symbol: 'BBCA.JK', type: 'exDividend', date: '2026-05-15', amount: 250 },
      ],
      fomc: [{ date: '2026-05-06' }],
      macro: [{ type: 'fomc', date: '2026-05-06' }],
    },
    { onlyMine: false, held: new Set(), watchlist: new Set() },
    '2026-05-01'
  );

  assert.equal(items.filter((x) => x.kind === 'fomc').length, 1);
  const bbca = items.filter((x) => x.symbol === 'BBCA.JK');
  assert.equal(bbca.length, 1);
  assert.equal(bbca[0].amount, 250);
});
