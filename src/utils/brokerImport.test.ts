/** brokerImport.test.ts — Tests for CSV parsing, Indonesian numbers, lots, duplicates, errors, and undo. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBrokerImport,
  guessColumnMapping,
  parseBrokerDate,
  parseBrokerNumber,
  parseCsv,
  previewBrokerImport,
} from './brokerImport.ts';
import type { PortfolioTx } from './portfolio.ts';

test('parses semicolon CSV with BOM and Indonesian number/date formats', () => {
  const csv = [
    '\uFEFFTanggal;Kode;Arah;Lot;Harga;Biaya',
    '15/01/2025;BBCA;Beli;2;9.500,50;2.850,00',
    '20-Feb-2025;BBRI;Buy;5;4.200;3.150',
  ].join('\r\n');

  const parsed = parseCsv(csv);
  assert.deepEqual(parsed.headers, ['Tanggal', 'Kode', 'Arah', 'Lot', 'Harga', 'Biaya']);
  assert.equal(parsed.rows.length, 2);

  const map = guessColumnMapping(parsed.headers);
  assert.equal(map.qtyInLots, true);

  assert.equal(parseBrokerNumber('1.234,5'), 1234.5);
  assert.equal(parseBrokerNumber('1,234.5'), 1234.5);
  assert.equal(parseBrokerNumber('1.234.567'), 1234567);
  assert.equal(parseBrokerNumber('1.500'), 1500); // Indonesian thousands, not 1.5
  assert.equal(parseBrokerNumber('1.50'), 1.5);
  assert.equal(parseBrokerNumber('0.125'), 0.125);
  assert.equal(parseBrokerNumber('9.500,5'), 9500.5);
  assert.equal(parseBrokerDate('15/01/2025'), '2025-01-15');
  assert.equal(parseBrokerDate('20-Mei-2025'), '2025-05-20');

  const preview = previewBrokerImport(parsed.rows, map, { existing: [], today: '2026-12-30' });
  assert.equal(preview.counts.ok, 2);
  assert.equal(preview.counts.error, 0);
  // IDX lots × 100
  assert.equal(preview.okTxs[0].symbol, 'BBCA.JK');
  assert.equal(preview.okTxs[0].quantity, 200);
  assert.equal(preview.okTxs[0].price, 9500.5);
  assert.equal(preview.okTxs[0].fee, 2850);
  assert.equal(preview.okTxs[1].symbol, 'BBRI.JK');
  assert.equal(preview.okTxs[1].quantity, 500);
});

test('handles quoted fields containing commas and escaped quotes', () => {
  const csv = [
    'Date,Symbol,Side,Quantity,Price,Fee,Note',
    '2025-03-10,AAPL,Buy,2,"1,234.50",1.50,"Filled, ""partial"" order"',
  ].join('\n');
  const parsed = parseCsv(csv);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0][4], '1,234.50');
  assert.equal(parsed.rows[0][6], 'Filled, "partial" order');

  const map = guessColumnMapping(parsed.headers);
  const preview = previewBrokerImport(parsed.rows, map, { existing: [], today: '2026-12-30' });
  assert.equal(preview.counts.ok, 1);
  assert.equal(preview.okTxs[0].symbol, 'AAPL');
  assert.equal(preview.okTxs[0].quantity, 2);
  assert.equal(preview.okTxs[0].price, 1234.5);
});

test('detects duplicates, skips unknown symbols, and reports bad dates with row numbers', () => {
  const existing: PortfolioTx[] = [
    { id: 'old1', symbol: 'BBCA.JK', side: 'buy', date: '2025-01-10', quantity: 100, price: 9000, fee: 1500 },
  ];
  const rows = [
    ['2025-01-10', 'BBCA', 'Buy', '1', '9000', '1500'],      // row 2: duplicate
    ['2025-02-01', 'NOPE99', 'Buy', '1', '1000', '0'],       // row 3: unknown symbol
    ['32/01/2025', 'BBCA', 'Buy', '1', '9100', '0'],         // row 4: bad date
    ['2025-02-10', 'BBCA', 'Sell', '1', '9500', '2000'],     // row 5: OK
  ];
  const map = { dateCol: 0, symbolCol: 1, sideCol: 2, qtyCol: 3, priceCol: 4, feeCol: 5, qtyInLots: true };
  const preview = previewBrokerImport(rows, map, { existing, today: '2026-12-30' });

  assert.equal(preview.counts.duplicate, 1);
  assert.equal(preview.counts.error, 2);
  assert.equal(preview.counts.ok, 1);
  assert.equal(preview.rows[0].status, 'duplicate');
  assert.equal(preview.rows[1].status, 'error');
  assert.equal(preview.rows[1].reason, 'unknownSymbol');
  assert.deepEqual(preview.unknownSymbols, ['NOPE99']);
  assert.equal(preview.rows[2].status, 'error');
  assert.equal(preview.rows[2].rowNumber, 4);
  assert.equal(preview.rows[2].reason, 'badDate');
  assert.equal(preview.rows[3].status, 'ok');
});

test('undo snapshot restores the exact previous transaction list', () => {
  const original: PortfolioTx[] = [
    { id: 'tx1', symbol: 'BBCA.JK', side: 'buy', date: '2025-01-10', quantity: 100, price: 9000, fee: 1000 },
  ];
  const incoming: PortfolioTx[] = [
    { id: 'imp-1', symbol: 'BBRI.JK', side: 'buy', date: '2025-02-10', quantity: 200, price: 4200, fee: 1200 },
  ];
  const { next, undoSnapshot } = applyBrokerImport(original, incoming);
  assert.equal(next.length, 2);
  // Mutating `next` does not affect `undoSnapshot`
  next[0].quantity = 999;
  assert.deepEqual(undoSnapshot, [
    { id: 'tx1', symbol: 'BBCA.JK', side: 'buy', date: '2025-01-10', quantity: 100, price: 9000, fee: 1000 },
  ]);
});
