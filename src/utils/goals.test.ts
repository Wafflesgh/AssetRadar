/** goals.test.ts — Tests for savings goals progress, target mix validation, and add-only rebalance. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAllocationDrift,
  goalProgress,
  parseGoalsItems,
  serializeGoalsItems,
  targetMixFromRiskProfile,
  validateTargetMix,
  type ClassValuesIdr,
  type GoalItem,
} from './goals.ts';

const balances: ClassValuesIdr = { stocks: 70_000_000, gold: 30_000_000, crypto: 0, other: 0 };

test('goal progress and simple-arithmetic monthly amount', () => {
  const goal: GoalItem = {
    id: 'g1',
    name: 'House down payment',
    amountIdr: 160_000_000,
    targetDate: '2027-12-30',
    linked: 'all',
  };
  const p = goalProgress(goal, balances, '2026-12-30');
  assert.equal(p.currentIdr, 100_000_000);
  assert.equal(p.remainingIdr, 60_000_000);
  assert.ok(Math.abs(p.progress - 0.625) < 1e-9);
  assert.equal(p.reached, false);
  assert.equal(p.pastDue, false);
  assert.equal(p.monthsLeft, 12);
  assert.equal(p.monthlyNeededIdr, 5_000_000);

  // Linked to gold only
  const goldOnly = goalProgress({ ...goal, amountIdr: 50_000_000, linked: ['gold'] }, balances, '2026-12-30');
  assert.equal(goldOnly.currentIdr, 30_000_000);
  assert.equal(goldOnly.remainingIdr, 20_000_000);
});

test('past target date marks goal pastDue with null monthly amount when unreached', () => {
  const goal: GoalItem = {
    id: 'g2',
    name: 'Emergency fund',
    amountIdr: 120_000_000,
    targetDate: '2026-06-01',
    linked: 'all',
  };
  const p = goalProgress(goal, balances, '2026-12-30');
  assert.equal(p.pastDue, true);
  assert.equal(p.monthsLeft, 0);
  assert.equal(p.monthlyNeededIdr, null);

  // Already reached even if past target date -> monthlyNeededIdr is 0
  const reached = goalProgress({ ...goal, amountIdr: 90_000_000 }, balances, '2026-12-30');
  assert.equal(reached.reached, true);
  assert.equal(reached.monthlyNeededIdr, 0);
});

test('target mix not summing to 100 is rejected', () => {
  assert.equal(validateTargetMix({ stocks: 50, gold: 30, crypto: 10, other: 10 }), null);
  assert.equal(validateTargetMix({ stocks: 50, gold: 30, crypto: 10, other: 5 }), 'sumNot100');
  assert.equal(validateTargetMix({ stocks: -5, gold: 55, crypto: 25, other: 25 }), 'invalidValue');

  const fromRisk = targetMixFromRiskProfile({ moneyMarket: 20, bonds: 25, stocks: 40, gold: 10, crypto: 5 });
  assert.deepEqual(fromRisk, { stocks: 40, gold: 10, crypto: 5, other: 45 });
  assert.equal(validateTargetMix(fromRisk), null);
});

test('add-only rebalance arithmetic brings portfolio to exact target without selling', () => {
  // Current: 70M stocks (70%), 30M gold (30%) -> total 100M
  // Target: 50% stocks, 50% gold -> need newTotal = 70M / 0.5 = 140M -> add 40M to gold, 0 to stocks
  const drift = computeAllocationDrift(balances, { stocks: 50, gold: 50, crypto: 0, other: 0 });
  assert.equal(drift.totalIdr, 100_000_000);
  assert.equal(Math.round(drift.totalAddIdr), 40_000_000);
  assert.equal(drift.hasZeroTargetHolding, false);
  const stocks = drift.rows.find((r) => r.assetClass === 'stocks')!;
  const gold = drift.rows.find((r) => r.assetClass === 'gold')!;
  assert.equal(Math.round(stocks.diffPct), 20);
  assert.equal(Math.round(stocks.addIdr), 0);
  assert.equal(Math.round(gold.diffPct), -20);
  assert.equal(Math.round(gold.addIdr), 40_000_000);
});

test('parseGoalsItems validates goals and custom allocation records cleanly', () => {
  const serialized = serializeGoalsItems(
    [{ id: 'g1', name: 'Retirement', amountIdr: 500_000_000, targetDate: '2035-01-01', linked: ['stocks', 'gold'] }],
    { id: 'allocation', kind: 'allocation', stocks: 60, gold: 25, crypto: 5, other: 10 }
  );
  const parsed = parseGoalsItems([...serialized, { id: 'bad', name: '', amountIdr: -5, targetDate: '2030-01-01', linked: 'all' }]);
  assert.equal(parsed.goals.length, 1);
  assert.equal(parsed.goals[0].id, 'g1');
  assert.deepEqual(parsed.allocation, { id: 'allocation', kind: 'allocation', stocks: 60, gold: 25, crypto: 5, other: 10 });
});
