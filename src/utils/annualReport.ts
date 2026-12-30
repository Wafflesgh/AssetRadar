/**
 * annualReport.ts — Pure calculations for the Annual Portfolio Report tab (#/portfolio/annual):
 * realized P/L (reusing buildPositions average-cost), dividends received, fees paid, and 31 Dec
 * holdings with year-end closes, strictly separated by currency (never summed across currencies).
 * Also builds a plain CSV export. For personal records only; does not calculate tax.
 */
import { buildPositions, type PortfolioTx } from './portfolio.ts';
import { closeOn, type DividendRecord } from './portfolioAnalytics.ts';

export type CloseInput = number | Array<{ date: string; close: number }> | undefined;

export interface AnnualSellRow {
  id: string;
  date: string;
  symbol: string;
  currency: string;
  quantity: number;
  sellPrice: number;
  avgCost: number;
  fee: number;
  proceeds: number;
  costBasis: number;
  realized: number;
}

export interface AnnualFeeRow {
  id: string;
  date: string;
  symbol: string;
  side: 'buy' | 'sell';
  currency: string;
  fee: number;
}

export interface AnnualHoldingRow {
  symbol: string;
  currency: string;
  quantity: number;
  avgCost: number;
  costBasis: number;
  yearEndClose?: number;
  marketValue?: number;
  unrealized?: number;
}

export interface CurrencyAnnualSummary {
  currency: string;
  realized: number;
  dividends: number;
  fees: number;
  yearEndCostBasis: number;
  yearEndValue: number;
  yearEndUnrealized: number;
  incomplete: boolean;
  missingCloses: string[];
  sells: AnnualSellRow[];
  dividendRows: DividendRecord[];
  feeRows: AnnualFeeRow[];
  holdings: AnnualHoldingRow[];
}

export interface AnnualReport {
  year: number;
  cutoffDate: string;
  currencies: CurrencyAnnualSummary[];
  incomplete: boolean;
}

function yearOf(date: string): number | null {
  const m = /^(\d{4})-\d{2}-\d{2}$/.exec(date);
  return m ? Number(m[1]) : null;
}

/** Distinct years that have at least one transaction or dividend, newest first. */
export function reportYears(txs: PortfolioTx[], dividends: DividendRecord[]): number[] {
  const years = new Set<number>();
  for (const tx of txs) {
    const y = yearOf(tx.date);
    if (y !== null) years.add(y);
  }
  for (const d of dividends) {
    const y = yearOf(d.payDate ?? d.exDate);
    if (y !== null) years.add(y);
  }
  return [...years].sort((a, b) => b - a);
}

/** Default picker year: latest complete year (< currentYear) when available, else newest year. */
export function defaultReportYear(years: number[], currentYear: number): number | null {
  if (years.length === 0) return null;
  const complete = years.find((y) => y < currentYear);
  return complete ?? years[0];
}

/** Resolves a symbol's year-end close (last real daily close on or before 31 Dec). */
export function resolveYearEndClose(input: CloseInput, year: number): number | undefined {
  if (typeof input === 'number') {
    return Number.isFinite(input) && input > 0 ? input : undefined;
  }
  if (Array.isArray(input) && input.length > 0) {
    const sorted = [...input].sort((a, b) => a.date.localeCompare(b.date));
    const c = closeOn(sorted, `${year}-12-31`);
    return c !== undefined && Number.isFinite(c) && c > 0 ? c : undefined;
  }
  return undefined;
}

function byDate(a: PortfolioTx, b: PortfolioTx): number {
  return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
}

/**
 * Builds the annual report for a single calendar year.
 * Reuses `buildPositions` (average-cost method) so realized P/L and year-end holdings match the
 * Portfolio page exactly. Totals are grouped by currency and never mixed.
 */
export function annualReport(
  txs: PortfolioTx[],
  dividends: DividendRecord[],
  year: number,
  closes: Record<string, CloseInput>,
  currencyOf: (symbol: string) => string = () => 'IDR'
): AnnualReport {
  const cutoffDate = `${year}-12-31`;
  const yearPrefix = `${year}-`;
  const upToEnd = [...txs].filter((t) => t.date <= cutoffDate).sort(byDate);

  const byCur = new Map<string, CurrencyAnnualSummary>();
  const ensure = (currency: string): CurrencyAnnualSummary => {
    let cur = byCur.get(currency);
    if (!cur) {
      cur = {
        currency,
        realized: 0,
        dividends: 0,
        fees: 0,
        yearEndCostBasis: 0,
        yearEndValue: 0,
        yearEndUnrealized: 0,
        incomplete: false,
        missingCloses: [],
        sells: [],
        dividendRows: [],
        feeRows: [],
        holdings: [],
      };
      byCur.set(currency, cur);
    }
    return cur;
  };

  // Group transactions up to year-end by symbol and compute each sell's realized P/L via buildPositions
  const bySymbol = new Map<string, PortfolioTx[]>();
  for (const tx of upToEnd) {
    const arr = bySymbol.get(tx.symbol) ?? [];
    arr.push(tx);
    bySymbol.set(tx.symbol, arr);
  }

  for (const [symbol, symTxs] of bySymbol) {
    const currency = currencyOf(symbol);
    for (let i = 0; i < symTxs.length; i++) {
      const tx = symTxs[i];
      if (!tx.date.startsWith(yearPrefix)) continue;
      const bucket = ensure(currency);
      if (tx.fee > 0) {
        bucket.fees += tx.fee;
        bucket.feeRows.push({
          id: tx.id,
          date: tx.date,
          symbol,
          side: tx.side,
          currency,
          fee: tx.fee,
        });
      }
      if (tx.side === 'sell') {
        const before = buildPositions(symTxs.slice(0, i)).get(symbol);
        const after = buildPositions(symTxs.slice(0, i + 1)).get(symbol);
        const soldQty = Math.min(tx.quantity, before?.quantity ?? 0);
        const avgCost = before?.avgCost ?? 0;
        const realized = (after?.realized ?? 0) - (before?.realized ?? 0);
        const proceeds = soldQty * tx.price - tx.fee;
        const costBasis = avgCost * soldQty;
        bucket.realized += realized;
        bucket.sells.push({
          id: tx.id,
          date: tx.date,
          symbol,
          currency,
          quantity: soldQty,
          sellPrice: tx.price,
          avgCost,
          fee: tx.fee,
          proceeds,
          costBasis,
          realized,
        });
      }
    }
  }

  // Dividends received in `year` (by payment date if known, otherwise ex-date)
  for (const d of dividends) {
    const effectiveDate = d.payDate ?? d.exDate;
    if (!effectiveDate.startsWith(yearPrefix)) continue;
    const bucket = ensure(d.currency || currencyOf(d.symbol));
    bucket.dividends += d.amount;
    bucket.dividendRows.push(d);
  }

  // Year-end holdings on 31 Dec using buildPositions
  const endPositions = buildPositions(upToEnd);
  for (const pos of endPositions.values()) {
    if (pos.quantity <= 0) continue;
    const currency = currencyOf(pos.symbol);
    const bucket = ensure(currency);
    const close = resolveYearEndClose(closes[pos.symbol], year);
    const marketValue = close !== undefined ? pos.quantity * close : undefined;
    const unrealized = marketValue !== undefined ? marketValue - pos.costBasis : undefined;
    bucket.yearEndCostBasis += pos.costBasis;
    if (marketValue !== undefined && unrealized !== undefined) {
      bucket.yearEndValue += marketValue;
      bucket.yearEndUnrealized += unrealized;
    } else {
      bucket.incomplete = true;
      bucket.missingCloses.push(pos.symbol);
    }
    bucket.holdings.push({
      symbol: pos.symbol,
      currency,
      quantity: pos.quantity,
      avgCost: pos.avgCost,
      costBasis: pos.costBasis,
      yearEndClose: close,
      marketValue,
      unrealized,
    });
  }

  const currencies = [...byCur.values()]
    .map((c) => ({
      ...c,
      sells: [...c.sells].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
      dividendRows: [...c.dividendRows].sort((a, b) => (a.payDate ?? a.exDate).localeCompare(b.payDate ?? b.exDate)),
      feeRows: [...c.feeRows].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
      holdings: [...c.holdings].sort((a, b) => a.symbol.localeCompare(b.symbol)),
    }))
    .sort((a, b) => (a.currency === 'IDR' ? -1 : b.currency === 'IDR' ? 1 : a.currency.localeCompare(b.currency)));

  return {
    year,
    cutoffDate,
    currencies,
    incomplete: currencies.some((c) => c.incomplete),
  };
}

function csvCell(v: string | number | undefined | null): string {
  if (v === undefined || v === null) return '';
  const s = typeof v === 'number' ? (Number.isFinite(v) ? String(Math.round(v * 1e6) / 1e6) : '') : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Exports the entire annual report as one CSV file with ISO dates and plain numbers. */
export function annualReportCsv(report: AnnualReport): string {
  const rows: Array<Array<string | number | undefined>> = [
    ['section', 'year', 'date', 'currency', 'symbol', 'side', 'quantity', 'price_or_per_share', 'avg_cost', 'fee', 'cost_basis', 'proceeds_or_value', 'realized_or_unrealized_pl', 'status', 'note'],
  ];

  for (const cur of report.currencies) {
    rows.push([
      'summary',
      report.year,
      report.cutoffDate,
      cur.currency,
      '',
      '',
      '',
      '',
      '',
      cur.fees,
      cur.yearEndCostBasis,
      cur.yearEndValue,
      cur.realized,
      cur.incomplete ? 'incomplete' : 'complete',
      `dividends=${Math.round(cur.dividends * 1e6) / 1e6};unrealized=${Math.round(cur.yearEndUnrealized * 1e6) / 1e6}`,
    ]);
    for (const s of cur.sells) {
      rows.push(['realized_sell', report.year, s.date, s.currency, s.symbol, 'sell', s.quantity, s.sellPrice, s.avgCost, s.fee, s.costBasis, s.proceeds, s.realized, 'complete', '']);
    }
    for (const d of cur.dividendRows) {
      rows.push(['dividend', report.year, d.payDate ?? d.exDate, d.currency, d.symbol, '', d.shares, d.perShare, '', '', '', d.amount, '', 'complete', d.note ?? '']);
    }
    for (const f of cur.feeRows) {
      rows.push(['fee', report.year, f.date, f.currency, f.symbol, f.side, '', '', '', f.fee, '', '', '', 'complete', '']);
    }
    for (const h of cur.holdings) {
      rows.push([
        'year_end_holding',
        report.year,
        report.cutoffDate,
        h.currency,
        h.symbol,
        '',
        h.quantity,
        h.yearEndClose,
        h.avgCost,
        '',
        h.costBasis,
        h.marketValue,
        h.unrealized,
        h.yearEndClose === undefined ? 'unavailable' : 'complete',
        '',
      ]);
    }
  }

  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
