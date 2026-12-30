/**
 * earningsReaction.ts — Pure calculations for the Earnings Reaction History panel on Stock Story:
 * measures how a stock moved around each past financial report date (+1 and +5 trading sessions
 * from the close before the report, plus excess return vs IHSG or S&P 500 when available), along
 * with median, min–max spread, and share of positive reactions. Past reactions only; not a forecast.
 */
import type { DatedClose } from './compare.ts';
import type { CalendarEvent } from './corporateCalendar.ts';
import { closeOn } from './portfolioAnalytics.ts';

export interface ReportDateItem {
  date: string;
  label?: string;
}

export interface EarningsReactionRow {
  date: string;
  label?: string;
  baseDate: string;
  plus1Date: string;
  plus5Date: string | null;
  /** Return from base close to +1 session close (e.g. 0.032 = +3.2%). */
  ret1: number;
  /** Return from base close to +5 session close (null if +5 is beyond the last bar). */
  ret5: number | null;
  /** Excess +1 return vs benchmark index over the same dates (null if index unavailable). */
  vsMarket1: number | null;
  /** Excess +5 return vs benchmark index over the same dates (null if unavailable). */
  vsMarket5: number | null;
}

export interface EarningsReactionSummary {
  rows: EarningsReactionRow[];
  count: number;
  median1: number | null;
  median5: number | null;
  spread1: { min: number; max: number } | null;
  spread5: { min: number; max: number } | null;
  positiveShare1: number | null;
  positiveShare5: number | null;
}

export const MIN_REPORTS_FOR_MEDIAN = 4;
export const MAX_REACTION_REPORTS = 12;

/** Statistical median of a non-empty numeric list (average of the two middle values for even n). */
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Extracts past report dates from already-fetched statements (SEC `filed` dates for US stocks)
 * or past `earnings` calendar events (if present for IDX/other markets). Deduplicates by date.
 */
export function extractReportDates(
  statementRows: Array<{ filed?: string; label?: string }>,
  calendarEvents: CalendarEvent[],
  today: string
): { source: 'sec' | 'calendar' | 'none'; items: ReportDateItem[] } {
  const byDate = new Map<string, ReportDateItem>();
  for (const r of statementRows) {
    if (r.filed && /^\d{4}-\d{2}-\d{2}$/.test(r.filed) && r.filed <= today) {
      if (!byDate.has(r.filed)) byDate.set(r.filed, { date: r.filed, label: r.label });
    }
  }
  if (byDate.size > 0) {
    return { source: 'sec', items: [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date)) };
  }
  for (const e of calendarEvents) {
    if (e.type === 'earnings' && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.date <= today) {
      if (!byDate.has(e.date)) byDate.set(e.date, { date: e.date });
    }
  }
  if (byDate.size > 0) {
    return { source: 'calendar', items: [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date)) };
  }
  return { source: 'none', items: [] };
}

function cleanSorted(bars: DatedClose[] | undefined): DatedClose[] {
  if (!bars || bars.length === 0) return [];
  return [...bars].filter((b) => Number.isFinite(b.close) && b.close > 0).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Computes +1 and +5 trading-session reactions around each report date.
 *
 * Session timing rule:
 * - The base close is the last trading session strictly BEFORE `reportDate` (`bar.date < reportDate`).
 * - Consequently, `+1` is the first trading session on or after `reportDate` (`bars[baseIdx + 1]`),
 *   so reports filed on a weekend or exchange holiday automatically measure the reaction on the next
 *   open trading session. (If a report is known to be after-close on a trading day, pass `afterClose: true`
 *   so that day's close is used as the base instead.)
 * - `+5` is `bars[baseIdx + 5]`; if fewer than 5 sessions exist after base, `ret5` is `null` (omitted).
 */
export function earningsReaction(
  dates: Array<string | (ReportDateItem & { afterClose?: boolean })>,
  bars: DatedClose[],
  marketBars?: DatedClose[],
  maxReports = MAX_REACTION_REPORTS
): EarningsReactionSummary {
  const sortedBars = cleanSorted(bars);
  const sortedMkt = cleanSorted(marketBars);

  const normalized: Array<ReportDateItem & { afterClose?: boolean }> = dates
    .map((d) => (typeof d === 'string' ? { date: d } : d))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date))
    .sort((a, b) => b.date.localeCompare(a.date));

  const seen = new Set<string>();
  const rows: EarningsReactionRow[] = [];

  for (const item of normalized) {
    if (seen.has(item.date)) continue;
    seen.add(item.date);

    // Find baseIdx: last bar strictly before reportDate (or <= reportDate when afterClose is true)
    let baseIdx = -1;
    for (let i = 0; i < sortedBars.length; i++) {
      const cmp = sortedBars[i].date.localeCompare(item.date);
      if (item.afterClose ? cmp <= 0 : cmp < 0) baseIdx = i;
      else break;
    }

    if (baseIdx < 0 || baseIdx + 1 >= sortedBars.length) continue;

    const baseBar = sortedBars[baseIdx];
    const p1Bar = sortedBars[baseIdx + 1];
    const p5Bar = baseIdx + 5 < sortedBars.length ? sortedBars[baseIdx + 5] : null;

    const ret1 = p1Bar.close / baseBar.close - 1;
    const ret5 = p5Bar ? p5Bar.close / baseBar.close - 1 : null;

    let vsMarket1: number | null = null;
    let vsMarket5: number | null = null;
    if (sortedMkt.length > 0) {
      const mBase = closeOn(sortedMkt, baseBar.date);
      const m1 = closeOn(sortedMkt, p1Bar.date);
      if (mBase !== undefined && mBase > 0 && m1 !== undefined) {
        vsMarket1 = ret1 - (m1 / mBase - 1);
      }
      if (p5Bar && ret5 !== null && mBase !== undefined && mBase > 0) {
        const m5 = closeOn(sortedMkt, p5Bar.date);
        if (m5 !== undefined) vsMarket5 = ret5 - (m5 / mBase - 1);
      }
    }

    rows.push({
      date: item.date,
      label: item.label,
      baseDate: baseBar.date,
      plus1Date: p1Bar.date,
      plus5Date: p5Bar ? p5Bar.date : null,
      ret1,
      ret5,
      vsMarket1,
      vsMarket5,
    });

    if (rows.length >= maxReports) break;
  }

  const r1 = rows.map((r) => r.ret1);
  const r5 = rows.map((r) => r.ret5).filter((v): v is number => v !== null);

  return {
    rows,
    count: rows.length,
    median1: r1.length >= MIN_REPORTS_FOR_MEDIAN ? median(r1) : null,
    median5: r5.length >= MIN_REPORTS_FOR_MEDIAN ? median(r5) : null,
    spread1: r1.length >= MIN_REPORTS_FOR_MEDIAN ? { min: Math.min(...r1), max: Math.max(...r1) } : null,
    spread5: r5.length >= MIN_REPORTS_FOR_MEDIAN ? { min: Math.min(...r5), max: Math.max(...r5) } : null,
    positiveShare1: r1.length > 0 ? r1.filter((v) => v > 0).length / r1.length : null,
    positiveShare5: r5.length > 0 ? r5.filter((v) => v > 0).length / r5.length : null,
  };
}
