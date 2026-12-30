/** annualReport.test.ts — Tests for the annual portfolio report calculations and CSV export. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { annualReport, annualReportCsv, defaultReportYear, reportYears } from './annualReport.ts';
import type { PortfolioTx } from './portfolio.ts';
import type { DividendRecord } from './portfolioAnalytics.ts';

test('realized P/L of a partial sell uses average cost matching buildPositions', () => {
  const txs: PortfolioTx[] = [
    { id: '1', symbol: 'BBCA.JK', side: 'buy', date: '2025-01-10', quantity: 100, price: 9000, fee: 1500 },
    { id: '2', symbol: 'BBCA.JK', side: 'buy', date: '2025-03-10', quantity: 100, price: 11000, fee: 1500 },
    // Total cost = 901,500 + 1,101,500 = 2,003,000 for 200 shares -> avg = 10,015
    // Sell 80 @ 12,000 with fee 2,400 -> proceeds = 957,600; cost = 801,200; realized = 156,400
    { id: '3', symbol: 'BBCA.JK', side: 'sell', date: '2025-06-15', quantity: 80, price: 12000, fee: 2400 },
  ];
  const rep = annualReport(txs, [], 2025, { 'BBCA.JK': 10500 }, () => 'IDR');
  assert.equal(rep.currencies.length, 1);
  const idr = rep.currencies[0];
  assert.equal(idr.sells.length, 1);
  assert.equal(Math.round(idr.sells[0].avgCost), 10015);
  assert.equal(Math.round(idr.realized), 156400);
  assert.equal(idr.fees, 5400);
  assert.equal(idr.holdings.length, 1);
  assert.equal(idr.holdings[0].quantity, 120);
  assert.equal(Math.round(idr.holdings[0].costBasis), 1201800);
  assert.equal(idr.holdings[0].marketValue, 1260000);
  assert.equal(Math.round(idr.holdings[0].unrealized ?? 0), 58200);
  assert.equal(rep.incomplete, false);
});

test('buy-sell-buy sequence across two years carries cost basis properly', () => {
  const txs: PortfolioTx[] = [
    { id: '1', symbol: 'BBCA.JK', side: 'buy', date: '2024-02-01', quantity: 100, price: 8000, fee: 0 },
    { id: '2', symbol: 'BBCA.JK', side: 'sell', date: '2024-08-01', quantity: 40, price: 10000, fee: 0 },
    // End of 2024: 60 shares @ avg 8000 (cost 480,000), realized in 2024 = 80,000
    { id: '3', symbol: 'BBCA.JK', side: 'buy', date: '2025-02-01', quantity: 40, price: 10500, fee: 0 },
    // Now 100 shares, cost = 480,000 + 420,000 = 900,000 -> avg = 9000
    { id: '4', symbol: 'BBCA.JK', side: 'sell', date: '2025-09-01', quantity: 50, price: 11000, fee: 1000 },
    // Realized in 2025 = 50*11000 - 1000 - 50*9000 = 99,000
  ];
  const r2024 = annualReport(txs, [], 2024, { 'BBCA.JK': [{ date: '2024-12-30', close: 9500 }, { date: '2025-01-02', close: 9900 }] });
  assert.equal(r2024.currencies[0].realized, 80000);
  assert.equal(r2024.currencies[0].holdings[0].quantity, 60);
  assert.equal(r2024.currencies[0].holdings[0].yearEndClose, 9500);

  const r2025 = annualReport(txs, [], 2025, { 'BBCA.JK': [{ date: '2025-12-30', close: 10000 }] });
  assert.equal(r2025.currencies[0].realized, 99000);
  assert.equal(r2025.currencies[0].holdings[0].quantity, 50);
  assert.equal(r2025.currencies[0].holdings[0].avgCost, 9000);
});

test('dividend is counted only in its payment/ex year', () => {
  const divs: DividendRecord[] = [
    { id: 'd1', symbol: 'BBCA.JK', exDate: '2024-12-20', payDate: '2025-01-05', perShare: 200, shares: 100, amount: 20000, currency: 'IDR', source: 'manual' },
    { id: 'd2', symbol: 'BBCA.JK', exDate: '2024-04-10', perShare: 150, shares: 100, amount: 15000, currency: 'IDR', source: 'manual' },
  ];
  const r2024 = annualReport([], divs, 2024, {});
  assert.equal(r2024.currencies[0].dividends, 15000);
  const r2025 = annualReport([], divs, 2025, {});
  assert.equal(r2025.currencies[0].dividends, 20000);
  assert.deepEqual(reportYears([], divs), [2025, 2024]);
  assert.equal(defaultReportYear([2026, 2025, 2024], 2026), 2025);
});

test('missing year-end close marks holding unavailable and report incomplete', () => {
  const txs: PortfolioTx[] = [
    { id: '1', symbol: 'BBCA.JK', side: 'buy', date: '2025-05-01', quantity: 100, price: 9000, fee: 0 },
    { id: '2', symbol: 'BBRI.JK', side: 'buy', date: '2025-05-02', quantity: 100, price: 4000, fee: 0 },
  ];
  const rep = annualReport(txs, [], 2025, { 'BBCA.JK': 9500 });
  assert.equal(rep.incomplete, true);
  const idr = rep.currencies[0];
  assert.equal(idr.incomplete, true);
  assert.deepEqual(idr.missingCloses, ['BBRI.JK']);
  const bbri = idr.holdings.find((h) => h.symbol === 'BBRI.JK');
  assert.equal(bbri?.yearEndClose, undefined);
  assert.equal(bbri?.marketValue, undefined);
  assert.equal(idr.yearEndValue, 950000);
});

test('two currencies are kept strictly separate and never summed together', () => {
  const txs: PortfolioTx[] = [
    { id: '1', symbol: 'BBCA.JK', side: 'buy', date: '2025-01-10', quantity: 100, price: 9000, fee: 1000 },
    { id: '2', symbol: 'AAPL', side: 'buy', date: '2025-01-15', quantity: 2, price: 200, fee: 1 },
    { id: '3', symbol: 'AAPL', side: 'sell', date: '2025-06-15', quantity: 1, price: 250, fee: 1 },
  ];
  const divs: DividendRecord[] = [
    { id: 'd1', symbol: 'AAPL', exDate: '2025-08-01', perShare: 0.25, shares: 1, amount: 0.25, currency: 'USD', source: 'manual' },
  ];
  const curOf = (s: string) => (s === 'AAPL' ? 'USD' : 'IDR');
  const rep = annualReport(txs, divs, 2025, { 'BBCA.JK': 9500, AAPL: 240 }, curOf);
  assert.deepEqual(rep.currencies.map((c) => c.currency), ['IDR', 'USD']);
  const idr = rep.currencies.find((c) => c.currency === 'IDR')!;
  const usd = rep.currencies.find((c) => c.currency === 'USD')!;
  assert.equal(idr.fees, 1000);
  assert.equal(idr.dividends, 0);
  assert.equal(usd.fees, 2);
  assert.equal(usd.dividends, 0.25);
  assert.equal(Math.round(usd.realized * 100) / 100, 48.5);
  const csv = annualReportCsv(rep);
  assert.match(csv, /^section,year,date,currency,/);
  assert.match(csv, /realized_sell,2025,2025-06-15,USD,AAPL/);
});
