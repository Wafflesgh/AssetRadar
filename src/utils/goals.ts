/**
 * goals.ts — Pure calculations and validators for the Goals & Target Allocation tab
 * (#/portfolio/goals): savings goals (progress from live Rupiah holdings and simple arithmetic
 * monthly additions with no growth assumption), target asset-class mix validation (must sum to
 * 100%), drift table, and add-only rebalance arithmetic by asset class. Never recommends specific
 * assets or projects future returns. Information and education only, not investment advice.
 */
import type { AssetClass } from './portfolio.ts';
import type { Allocation } from '../config/riskProfiles.ts';

export const ASSET_CLASSES: readonly AssetClass[] = ['stocks', 'gold', 'crypto', 'other'] as const;

export interface GoalItem {
  id: string;
  kind?: 'goal';
  name: string;
  /** Target amount in Rupiah (> 0). */
  amountIdr: number;
  /** Target date, YYYY-MM-DD. */
  targetDate: string;
  /** Either all holdings or specific asset classes. */
  linked: 'all' | AssetClass[];
}

export interface TargetMix {
  stocks: number;
  gold: number;
  crypto: number;
  other: number;
}

export interface TargetMixRecord extends TargetMix {
  id: 'allocation';
  kind: 'allocation';
}

export type GoalsStorageItem = GoalItem | TargetMixRecord;

export type ClassValuesIdr = Record<AssetClass, number>;

export interface GoalProgress {
  currentIdr: number;
  remainingIdr: number;
  /** Fraction currentIdr / amountIdr (may exceed 1 if goal reached). */
  progress: number;
  reached: boolean;
  pastDue: boolean;
  /** Months remaining until targetDate (0 when pastDue). */
  monthsLeft: number;
  /** Plain arithmetic (remainingIdr / monthsLeft) assuming 0% growth; null if pastDue and unreached. */
  monthlyNeededIdr: number | null;
}

export interface DriftRow {
  assetClass: AssetClass;
  currentIdr: number;
  currentPct: number;
  targetPct: number;
  /** currentPct - targetPct (positive = overweight, negative = underweight). */
  diffPct: number;
  /** Additional Rupiah to put into this class to rebalance by adding money only. */
  addIdr: number;
}

export interface AllocationDrift {
  totalIdr: number;
  totalAddIdr: number;
  /** True when a class has target 0% while currently holding > 0 IDR (cannot reach 0% by adding only). */
  hasZeroTargetHolding: boolean;
  rows: DriftRow[];
}

const VALID_CLASS = new Set<string>(ASSET_CLASSES);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Validates that a target mix has non-negative finite percentages summing to exactly 100. */
export function validateTargetMix(mix: Partial<TargetMix>): string | null {
  let sum = 0;
  for (const c of ASSET_CLASSES) {
    const v = mix[c];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 100) return 'invalidValue';
    sum += v;
  }
  if (Math.abs(sum - 100) > 1e-6) return 'sumNot100';
  return null;
}

/** Validates a goal draft; returns an error key or null when valid. */
export function validateGoal(goal: Partial<GoalItem>): string | null {
  if (typeof goal.name !== 'string' || !goal.name.trim()) return 'emptyName';
  if (typeof goal.amountIdr !== 'number' || !Number.isFinite(goal.amountIdr) || goal.amountIdr <= 0) return 'invalidAmount';
  if (typeof goal.targetDate !== 'string' || !ISO_DATE.test(goal.targetDate)) return 'invalidDate';
  if (goal.linked !== 'all') {
    if (!Array.isArray(goal.linked) || goal.linked.length === 0 || !goal.linked.every((c) => VALID_CLASS.has(c))) {
      return 'invalidLinked';
    }
  }
  return null;
}

/** Maps a Risk Profile allocation (5 instruments) to the 4 portfolio asset classes (summing to 100%). */
export function targetMixFromRiskProfile(alloc: Allocation): TargetMix {
  return {
    stocks: alloc.stocks,
    gold: alloc.gold,
    crypto: alloc.crypto,
    other: alloc.moneyMarket + alloc.bonds,
  };
}

/** Calendar months between two YYYY-MM-DD dates (0 if targetDate <= today). */
export function monthsUntil(today: string, targetDate: string): number {
  if (targetDate <= today) return 0;
  const [y1, m1, d1] = today.split('-').map(Number);
  const [y2, m2, d2] = targetDate.split('-').map(Number);
  const diff = (y2 - y1) * 12 + (m2 - m1) + (d2 - d1) / 30.4375;
  return Math.max(0, diff);
}

/**
 * Computes progress and simple-arithmetic monthly contribution needed for one goal.
 * Assumes zero market return (pure arithmetic: remaining / months left).
 */
export function goalProgress(goal: GoalItem, classValues: ClassValuesIdr, today: string): GoalProgress {
  const classes: readonly AssetClass[] = goal.linked === 'all' ? ASSET_CLASSES : goal.linked;
  const currentIdr = classes.reduce((s, c) => s + Math.max(0, classValues[c] || 0), 0);
  const remainingIdr = Math.max(0, goal.amountIdr - currentIdr);
  const progress = goal.amountIdr > 0 ? currentIdr / goal.amountIdr : 0;
  const reached = remainingIdr <= 0;
  const pastDue = goal.targetDate <= today;
  const monthsLeft = monthsUntil(today, goal.targetDate);
  const monthlyNeededIdr = reached ? 0 : monthsLeft > 0 ? remainingIdr / monthsLeft : null;

  return {
    currentIdr,
    remainingIdr,
    progress,
    reached,
    pastDue,
    monthsLeft,
    monthlyNeededIdr,
  };
}

/**
 * Computes current vs target percentages and add-only rebalance amounts by asset class.
 * Finds the smallest total portfolio value >= current total where every positive-target class
 * satisfies `newTotal * (targetPct / 100) >= currentIdr`, so no holding needs to be sold.
 */
export function computeAllocationDrift(classValues: ClassValuesIdr, target: TargetMix): AllocationDrift {
  const totalIdr = ASSET_CLASSES.reduce((s, c) => s + Math.max(0, classValues[c] || 0), 0);
  const hasZeroTargetHolding = ASSET_CLASSES.some((c) => target[c] <= 0 && (classValues[c] || 0) > 0);

  let requiredTotal = totalIdr;
  for (const c of ASSET_CLASSES) {
    const tPct = target[c];
    const cur = Math.max(0, classValues[c] || 0);
    if (tPct > 0 && cur > 0) {
      requiredTotal = Math.max(requiredTotal, cur / (tPct / 100));
    }
  }

  let totalAddIdr = 0;
  const rows: DriftRow[] = ASSET_CLASSES.map((c) => {
    const currentIdr = Math.max(0, classValues[c] || 0);
    const currentPct = totalIdr > 0 ? (currentIdr / totalIdr) * 100 : 0;
    const targetPct = target[c];
    const diffPct = currentPct - targetPct;
    const addIdr = totalIdr > 0 && targetPct > 0 ? Math.max(0, requiredTotal * (targetPct / 100) - currentIdr) : 0;
    totalAddIdr += addIdr;
    return { assetClass: c, currentIdr, currentPct, targetPct, diffPct, addIdr };
  });

  return { totalIdr, totalAddIdr, hasZeroTargetHolding, rows };
}

/** Parses and validates stored items from the synced `goals` collection. */
export function parseGoalsItems(raw: unknown): { goals: GoalItem[]; allocation: TargetMixRecord | null } {
  if (!Array.isArray(raw)) return { goals: [], allocation: null };
  const goals: GoalItem[] = [];
  let allocation: TargetMixRecord | null = null;
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    if (rec.id === 'allocation' && rec.kind === 'allocation') {
      const mix: TargetMix = {
        stocks: Number(rec.stocks),
        gold: Number(rec.gold),
        crypto: Number(rec.crypto),
        other: Number(rec.other),
      };
      if (validateTargetMix(mix) === null) {
        allocation = { id: 'allocation', kind: 'allocation', ...mix };
      }
      continue;
    }
    if (typeof rec.id !== 'string' || !rec.id) continue;
    const linked =
      rec.linked === 'all'
        ? 'all'
        : Array.isArray(rec.linked)
          ? ([...new Set(rec.linked.filter((x): x is AssetClass => typeof x === 'string' && VALID_CLASS.has(x)))])
          : null;
    if (!linked) continue;
    const g: GoalItem = {
      id: rec.id,
      kind: 'goal',
      name: typeof rec.name === 'string' ? rec.name.trim() : '',
      amountIdr: typeof rec.amountIdr === 'number' ? rec.amountIdr : NaN,
      targetDate: typeof rec.targetDate === 'string' ? rec.targetDate : '',
      linked,
    };
    if (validateGoal(g) === null) goals.push(g);
  }
  return { goals, allocation };
}

/** Combines goals and optional custom target allocation into one array for storage/sync. */
export function serializeGoalsItems(goals: GoalItem[], allocation: TargetMixRecord | null): GoalsStorageItem[] {
  const out: GoalsStorageItem[] = goals.map((g) => ({ ...g, kind: 'goal' }));
  if (allocation) out.push(allocation);
  return out;
}
