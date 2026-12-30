/**
 * stressTest.ts — Pure historical crisis replay ("Portfolio stress test") for #/portfolio/stress:
 * replays today's Rupiah-weighted portfolio through 6 real historical market drawdowns using each
 * holding's own daily history (with daily FX conversion for foreign-currency assets). Holdings
 * without history covering an episode are marked "not covered" and excluded (never estimated).
 * Information and education only, not investment advice.
 */
import { closeOn } from './portfolioAnalytics.ts';
import type { DatedClose } from './compare.ts';

export interface CrisisEpisode {
  id: 'gfc2008' | 'taper2013' | 'china2015' | 'rupiah2018' | 'covid2020' | 'rates2022';
  start: string;
  end: string;
}

export const CRISIS_EPISODES: readonly CrisisEpisode[] = [
  { id: 'gfc2008', start: '2008-05-19', end: '2009-03-09' },
  { id: 'taper2013', start: '2013-05-20', end: '2013-08-27' },
  { id: 'china2015', start: '2015-08-10', end: '2015-09-29' },
  { id: 'rupiah2018', start: '2018-01-29', end: '2018-10-31' },
  { id: 'covid2020', start: '2020-02-19', end: '2020-03-23' },
  { id: 'rates2022', start: '2022-01-03', end: '2022-10-12' },
] as const;

export interface StressHolding {
  symbol: string;
  /** Current live market value in Rupiah (used for portfolio weights). */
  valueIdr: number;
  /** Native price currency of the daily history bars ('IDR', 'USD', 'EUR', ...). */
  currency: string;
}

export interface HoldingEpisodeImpact {
  symbol: string;
  weight: number;
  /** Asset return in Rupiah over the episode (e.g. -0.35 = -35%). */
  returnPct: number;
  /** Weighted contribution to the covered basket return (weight * returnPct). */
  contribution: number;
}

export interface EpisodeReplay {
  episode: CrisisEpisode;
  /** Share of today's total portfolio value covered by history (0..1). */
  coveredShare: number;
  coveredSymbols: string[];
  uncoveredSymbols: string[];
  /** Weighted basket return from episode.start to episode.end (null if nothing covered). */
  portfolioReturn: number | null;
  /** Deepest drop from start inside [start, end] (<= 0, null if nothing covered). */
  deepestDrop: number | null;
  bottomDate: string | null;
  /** Calendar days from episode.start to bottomDate. */
  daysToBottom: number | null;
  /** Calendar days after episode.end to recover to start value, or null if not recovered within 2 years. */
  recoveryDays: number | null;
  recoveryDate: string | null;
  /** Holding with the most negative weighted contribution (null if nothing covered). */
  worstHolding: HoldingEpisodeImpact | null;
  impacts: HoldingEpisodeImpact[];
  /** Daily path of the covered basket (start = 100) from start to end. */
  path: Array<{ date: string; value: number }>;
}

const MS_PER_DAY = 86_400_000;

export function daysBetween(startIso: string, endIso: string): number {
  const a = Date.parse(`${startIso}T00:00:00Z`);
  const b = Date.parse(`${endIso}T00:00:00Z`);
  return Math.max(0, Math.round((b - a) / MS_PER_DAY));
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function addYears(iso: string, years: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() + years);
  return d.toISOString().slice(0, 10);
}

function cleanBars(bars: DatedClose[] | undefined): DatedClose[] {
  if (!bars || bars.length === 0) return [];
  return [...bars].filter((b) => Number.isFinite(b.close) && b.close > 0).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Replays one historical crisis episode on today's holdings.
 * `fxByCurrency` maps foreign currency code (e.g. 'USD') to daily `<CUR>/IDR` closes.
 */
export function replayEpisode(
  holdings: StressHolding[],
  episode: CrisisEpisode,
  historyBySymbol: Record<string, DatedClose[] | undefined>,
  fxByCurrency: Record<string, DatedClose[] | undefined> = {}
): EpisodeReplay {
  const validHoldings = holdings.filter((h) => Number.isFinite(h.valueIdr) && h.valueIdr > 0);
  const totalValueIdr = validHoldings.reduce((s, h) => s + h.valueIdr, 0);

  if (totalValueIdr <= 0) {
    return {
      episode,
      coveredShare: 0,
      coveredSymbols: [],
      uncoveredSymbols: [],
      portfolioReturn: null,
      deepestDrop: null,
      bottomDate: null,
      daysToBottom: null,
      recoveryDays: null,
      recoveryDate: null,
      worstHolding: null,
      impacts: [],
      path: [],
    };
  }

  const fxClean = new Map<string, DatedClose[]>();
  for (const [cur, bars] of Object.entries(fxByCurrency)) {
    const cleaned = cleanBars(bars);
    if (cleaned.length > 0) fxClean.set(cur, cleaned);
  }

  const minEndDate = addDays(episode.end, -14);
  const covered: Array<{
    holding: StressHolding;
    bars: DatedClose[];
    fx?: DatedClose[];
    startIdr: number;
    endIdr: number;
  }> = [];
  const uncoveredSymbols: string[] = [];

  const priceIdrOn = (bars: DatedClose[], fx: DatedClose[] | undefined, date: string): number | undefined => {
    const p = closeOn(bars, date);
    if (p === undefined) return undefined;
    if (!fx) return p;
    const rate = closeOn(fx, date);
    return rate !== undefined ? p * rate : undefined;
  };

  for (const h of validHoldings) {
    const bars = cleanBars(historyBySymbol[h.symbol]);
    const fx = h.currency === 'IDR' ? undefined : fxClean.get(h.currency);
    if (bars.length === 0 || (h.currency !== 'IDR' && !fx)) {
      uncoveredSymbols.push(h.symbol);
      continue;
    }
    const lastBarDate = bars[bars.length - 1].date;
    const startIdr = priceIdrOn(bars, fx, episode.start);
    const endIdr = priceIdrOn(bars, fx, episode.end);
    if (startIdr === undefined || endIdr === undefined || lastBarDate < minEndDate) {
      uncoveredSymbols.push(h.symbol);
      continue;
    }
    covered.push({ holding: h, bars, fx, startIdr, endIdr });
  }

  const coveredValueIdr = covered.reduce((s, c) => s + c.holding.valueIdr, 0);
  const coveredShare = coveredValueIdr / totalValueIdr;

  if (covered.length === 0 || coveredValueIdr <= 0) {
    return {
      episode,
      coveredShare: 0,
      coveredSymbols: [],
      uncoveredSymbols,
      portfolioReturn: null,
      deepestDrop: null,
      bottomDate: null,
      daysToBottom: null,
      recoveryDays: null,
      recoveryDate: null,
      worstHolding: null,
      impacts: [],
      path: [],
    };
  }

  const weights = covered.map((c) => c.holding.valueIdr / coveredValueIdr);
  const recoveryLimit = addYears(episode.end, 2);

  // Collect all unique dates from covered assets + FX between start and end+2y
  const dateSet = new Set<string>([episode.start, episode.end]);
  for (const c of covered) {
    for (const b of c.bars) {
      if (b.date > episode.start && b.date <= recoveryLimit) dateSet.add(b.date);
    }
    if (c.fx) {
      for (const b of c.fx) {
        if (b.date > episode.start && b.date <= recoveryLimit) dateSet.add(b.date);
      }
    }
  }
  const allDates = [...dateSet].sort();

  const basketValueOn = (date: string): number => {
    let sum = 0;
    for (let i = 0; i < covered.length; i++) {
      const c = covered[i];
      const p = priceIdrOn(c.bars, c.fx, date) ?? c.startIdr;
      sum += weights[i] * (p / c.startIdr);
    }
    return sum * 100;
  };

  const path: Array<{ date: string; value: number }> = [];
  let minValue = 100;
  let bottomDate = episode.start;

  for (const d of allDates) {
    if (d > episode.end) break;
    const v = basketValueOn(d);
    path.push({ date: d, value: v });
    if (v < minValue) {
      minValue = v;
      bottomDate = d;
    }
  }

  const endValue = basketValueOn(episode.end);
  const portfolioReturn = endValue / 100 - 1;
  const deepestDrop = minValue / 100 - 1;
  const daysToBottom = daysBetween(episode.start, bottomDate);

  // Recovery: first date >= episode.end (within 2 years) where basket >= 100
  let recoveryDays: number | null = null;
  let recoveryDate: string | null = null;
  if (endValue >= 100) {
    recoveryDays = 0;
    recoveryDate = episode.end;
  } else {
    for (const d of allDates) {
      if (d <= episode.end) continue;
      if (basketValueOn(d) >= 100) {
        recoveryDate = d;
        recoveryDays = daysBetween(episode.end, d);
        break;
      }
    }
  }

  const impacts: HoldingEpisodeImpact[] = covered.map((c, i) => {
    const returnPct = c.endIdr / c.startIdr - 1;
    return {
      symbol: c.holding.symbol,
      weight: weights[i],
      returnPct,
      contribution: weights[i] * returnPct,
    };
  });

  const sortedByHurt = [...impacts].sort((a, b) => a.contribution - b.contribution);
  const worstHolding = sortedByHurt[0] ?? null;

  return {
    episode,
    coveredShare,
    coveredSymbols: covered.map((c) => c.holding.symbol),
    uncoveredSymbols,
    portfolioReturn,
    deepestDrop,
    bottomDate,
    daysToBottom,
    recoveryDays,
    recoveryDate,
    worstHolding,
    impacts,
    path,
  };
}

/** Replays all fixed historical crisis episodes for the given holdings. */
export function replayAllEpisodes(
  holdings: StressHolding[],
  historyBySymbol: Record<string, DatedClose[] | undefined>,
  fxByCurrency: Record<string, DatedClose[] | undefined> = {}
): EpisodeReplay[] {
  return CRISIS_EPISODES.map((ep) => replayEpisode(holdings, ep, historyBySymbol, fxByCurrency));
}
