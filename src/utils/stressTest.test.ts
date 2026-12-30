/** stressTest.test.ts — Tests for historical portfolio stress test replay calculations. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CRISIS_EPISODES, replayEpisode, type StressHolding } from './stressTest.ts';

const covid = CRISIS_EPISODES.find((e) => e.id === 'covid2020')!;

test('weighted return of two IDR holdings and deepest drop', () => {
  const holdings: StressHolding[] = [
    { symbol: 'BBCA.JK', valueIdr: 60_000_000, currency: 'IDR' }, // 60%
    { symbol: 'BBRI.JK', valueIdr: 40_000_000, currency: 'IDR' }, // 40%
  ];
  const history = {
    'BBCA.JK': [
      { date: '2020-02-19', close: 100 },
      { date: '2020-03-10', close: 70 }, // -30%
      { date: '2020-03-23', close: 80 }, // -20%
      { date: '2020-06-01', close: 105 },
    ],
    'BBRI.JK': [
      { date: '2020-02-19', close: 100 },
      { date: '2020-03-10', close: 60 }, // -40%
      { date: '2020-03-23', close: 70 }, // -30%
      { date: '2020-06-01', close: 100 },
    ],
  };
  const res = replayEpisode(holdings, covid, history);
  assert.equal(res.coveredShare, 1);
  // Weighted return at end: 0.6*(-0.20) + 0.4*(-0.30) = -0.24
  assert.ok(Math.abs((res.portfolioReturn ?? 0) - -0.24) < 1e-9);
  // Deepest drop on 2020-03-10: 0.6*(-0.30) + 0.4*(-0.40) = -0.34
  assert.ok(Math.abs((res.deepestDrop ?? 0) - -0.34) < 1e-9);
  assert.equal(res.bottomDate, '2020-03-10');
  assert.equal(res.daysToBottom, 20);
  // Contributions at end: BBCA -0.12, BBRI -0.12 (equal)
  assert.ok(res.worstHolding !== null);
});

test('holding starting after episode is marked not covered and covered share is exact', () => {
  const holdings: StressHolding[] = [
    { symbol: 'BBCA.JK', valueIdr: 72_000_000, currency: 'IDR' },
    { symbol: 'NEW.JK', valueIdr: 28_000_000, currency: 'IDR' },
  ];
  const history = {
    'BBCA.JK': [
      { date: '2020-02-18', close: 100 },
      { date: '2020-03-23', close: 75 },
    ],
    'NEW.JK': [
      { date: '2021-01-05', close: 500 },
      { date: '2022-01-05', close: 600 },
    ],
  };
  const res = replayEpisode(holdings, covid, history);
  assert.ok(Math.abs(res.coveredShare - 0.72) < 1e-9);
  assert.deepEqual(res.coveredSymbols, ['BBCA.JK']);
  assert.deepEqual(res.uncoveredSymbols, ['NEW.JK']);
  assert.ok(Math.abs((res.portfolioReturn ?? 0) - -0.25) < 1e-9);
});

test('recovery days measures days after episode end to return to start value, or null if >2y', () => {
  const holdings: StressHolding[] = [{ symbol: 'BBCA.JK', valueIdr: 10_000_000, currency: 'IDR' }];
  const recovered = replayEpisode(holdings, covid, {
    'BBCA.JK': [
      { date: '2020-02-19', close: 100 },
      { date: '2020-03-23', close: 70 },
      { date: '2020-05-01', close: 95 },
      { date: '2020-05-22', close: 101 }, // 60 days after 2020-03-23
    ],
  });
  assert.equal(recovered.recoveryDays, 60);
  assert.equal(recovered.recoveryDate, '2020-05-22');

  const notRecovered = replayEpisode(holdings, covid, {
    'BBCA.JK': [
      { date: '2020-02-19', close: 100 },
      { date: '2020-03-23', close: 70 },
      { date: '2022-03-23', close: 95 },
      { date: '2022-06-01', close: 105 }, // beyond 2 years
    ],
  });
  assert.equal(notRecovered.recoveryDays, null);
  assert.equal(notRecovered.recoveryDate, null);
});

test('USD holding is converted using each day USD/IDR exchange rate', () => {
  const holdings: StressHolding[] = [{ symbol: 'AAPL', valueIdr: 100_000_000, currency: 'USD' }];
  const history = {
    AAPL: [
      { date: '2020-02-19', close: 100 }, // 100 * 14,000 = 1,400,000 IDR
      { date: '2020-03-23', close: 80 },  // 80 * 16,100 = 1,288,000 IDR (-8%, cushioned by IDR drop)
      { date: '2020-04-22', close: 90 },  // 90 * 16,000 = 1,440,000 IDR (recovered in IDR!)
    ],
  };
  const fx = {
    USD: [
      { date: '2020-02-19', close: 14000 },
      { date: '2020-03-23', close: 16100 },
      { date: '2020-04-22', close: 16000 },
    ],
  };
  const res = replayEpisode(holdings, covid, history, fx);
  assert.equal(res.coveredShare, 1);
  // 1,288,000 / 1,400,000 - 1 = -0.08
  assert.ok(Math.abs((res.portfolioReturn ?? 0) - -0.08) < 1e-9);
  assert.equal(res.recoveryDate, '2020-04-22');
  assert.equal(res.recoveryDays, 30);
});
