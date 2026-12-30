/** earningsReaction.test.ts — Tests for historical earnings reaction calculations. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { earningsReaction, extractReportDates, median } from './earningsReaction.ts';

const sampleBars = [
  { date: '2025-01-02', close: 100 },
  { date: '2025-01-03', close: 100 }, // Friday
  { date: '2025-01-06', close: 105 }, // Monday (+5% after weekend report)
  { date: '2025-01-07', close: 106 },
  { date: '2025-01-08', close: 107 },
  { date: '2025-01-09', close: 108 },
  { date: '2025-01-10', close: 110 }, // +5 sessions from Friday 2025-01-03 (+10%)
  { date: '2025-04-01', close: 100 },
  { date: '2025-04-02', close: 96 },  // -4%
  { date: '2025-04-03', close: 95 },
  { date: '2025-04-04', close: 94 },
  { date: '2025-04-07', close: 93 },
  { date: '2025-04-08', close: 92 },  // -8%
  { date: '2025-07-01', close: 100 },
  { date: '2025-07-02', close: 102 }, // +2%
  { date: '2025-07-03', close: 103 },
  { date: '2025-07-04', close: 104 },
  { date: '2025-07-07', close: 105 },
  { date: '2025-07-08', close: 106 }, // +6%
  { date: '2025-10-01', close: 100 },
  { date: '2025-10-02', close: 108 }, // +8%
  { date: '2025-10-03', close: 109 }, // only 2 bars after 2025-10-01 (+5 beyond last bar!)
];

test('report on a weekend/holiday uses the next trading session', () => {
  const res = earningsReaction(['2025-01-04'], sampleBars); // Saturday
  assert.equal(res.count, 1);
  assert.equal(res.rows[0].baseDate, '2025-01-03');
  assert.equal(res.rows[0].plus1Date, '2025-01-06');
  assert.equal(res.rows[0].plus5Date, '2025-01-10');
  assert.ok(Math.abs(res.rows[0].ret1 - 0.05) < 1e-9);
  assert.ok(Math.abs((res.rows[0].ret5 ?? 0) - 0.1) < 1e-9);
});

test('+5 beyond the last bar is left out (null) while +1 is kept', () => {
  const res = earningsReaction(['2025-10-02'], sampleBars);
  assert.equal(res.count, 1);
  assert.equal(res.rows[0].baseDate, '2025-10-01');
  assert.equal(res.rows[0].plus1Date, '2025-10-02');
  assert.ok(Math.abs(res.rows[0].ret1 - 0.08) < 1e-9);
  assert.equal(res.rows[0].plus5Date, null);
  assert.equal(res.rows[0].ret5, null);
});

test('median handles even counts and fewer than 4 reports hides median', () => {
  assert.equal(median([0.01, 0.05, 0.03, 0.09]), 0.04);

  // 3 reports -> table shown, no median
  const three = earningsReaction(['2025-01-04', '2025-04-02', '2025-07-02'], sampleBars);
  assert.equal(three.count, 3);
  assert.equal(three.median1, null);
  assert.equal(three.median5, null);
  assert.equal(three.spread1, null);

  // 4 reports -> median1 computed (even count: -0.04, 0.02, 0.05, 0.08 -> 0.035),
  // but only 3 have +5 so median5 remains null
  const four = earningsReaction(['2025-01-04', '2025-04-02', '2025-07-02', '2025-10-02'], sampleBars);
  assert.equal(four.count, 4);
  assert.ok(Math.abs((four.median1 ?? 0) - 0.035) < 1e-9);
  assert.equal(four.median5, null);
  assert.equal(four.positiveShare1, 0.75);
});

test('computes excess return relative to market benchmark and extracts report dates', () => {
  const mkt = [
    { date: '2025-01-03', close: 1000 },
    { date: '2025-01-06', close: 1010 }, // +1%
    { date: '2025-01-10', close: 1020 }, // +2%
  ];
  const res = earningsReaction(['2025-01-04'], sampleBars, mkt);
  assert.ok(Math.abs((res.rows[0].vsMarket1 ?? 0) - 0.04) < 1e-9);
  assert.ok(Math.abs((res.rows[0].vsMarket5 ?? 0) - 0.08) < 1e-9);

  const sec = extractReportDates([{ filed: '2025-01-04', label: 'Q4 2024' }, { filed: '2026-12-31' }], [], '2026-01-01');
  assert.equal(sec.source, 'sec');
  assert.equal(sec.items.length, 1);

  const none = extractReportDates([{ label: 'FY2024' }], [{ symbol: 'BBCA.JK', type: 'dividend', date: '2025-04-01', amount: 200 }], '2026-01-01');
  assert.equal(none.source, 'none');
  assert.equal(none.items.length, 0);
});
