/**
 * PortfolioAnnualReport.tsx — Annual portfolio report tab (#/portfolio/annual): year picker,
 * per-currency summary cards (realized P/L, dividends, fees, 31 Dec holdings), CSV export, and
 * print/PDF view. Uses real daily closes from /api/market/daily and never estimates missing prices.
 * For personal records only; does not calculate tax.
 */
import { useEffect, useMemo, useState } from 'react';
import { Download, Printer, RefreshCw } from 'lucide-react';
import { getAssetBySymbol } from '../config/assets.ts';
import { fetchDailyHistory, type DailyHistory } from '../services/marketDataService.ts';
import { onSyncApplied } from '../services/syncService.ts';
import { useT } from '../i18n/index.ts';
import { assetShortName } from '../i18n/assetNames.ts';
import { formatNumber, formatPrice, formatRupiah } from '../utils/format.ts';
import { tradeUnitOf, type PortfolioTx } from '../utils/portfolio.ts';
import { closeOn, parseDividends, type DividendRecord } from '../utils/portfolioAnalytics.ts';
import { getDividendsRaw } from '../utils/storage.ts';
import {
  annualReport,
  annualReportCsv,
  defaultReportYear,
  reportYears,
  type CloseInput,
} from '../utils/annualReport.ts';

const GRAMS_PER_TROY_OUNCE = 31.1034768;
const card = { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' };
const muted = { color: 'var(--text-secondary)' };

function currentYearWib(): number {
  const iso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  return Number(iso.slice(0, 4));
}

function currencyOf(symbol: string): string {
  const a = getAssetBySymbol(symbol);
  return a ? tradeUnitOf(a).currency : 'IDR';
}

function labelOf(symbol: string): string {
  const a = getAssetBySymbol(symbol);
  return a ? assetShortName(a) : symbol;
}

function money(v: number | undefined, currency: string): string {
  if (v === undefined || !Number.isFinite(v)) return '—';
  return currency === 'IDR' ? formatRupiah(v, Math.abs(v) >= 1000 ? 0 : 2) : formatPrice(v, currency);
}

function signedMoney(v: number | undefined, currency: string): string {
  if (v === undefined || !Number.isFinite(v)) return '—';
  const abs = money(Math.abs(v), currency);
  return `${v >= 0 ? '+' : '−'}${abs}`;
}

function fmtQty(symbol: string, qty: number): string {
  const a = getAssetBySymbol(symbol);
  const unit = a ? tradeUnitOf(a) : null;
  if (!unit) return formatNumber(qty, 4);
  return formatNumber(qty / unit.perInput, unit.perInput > 1 ? 0 : 4);
}

export function PortfolioAnnualReport({ txs }: { txs: PortfolioTx[] }) {
  const t = useT();
  const [dividends, setDividends] = useState<DividendRecord[]>(() => parseDividends(getDividendsRaw()));
  useEffect(() => onSyncApplied(['dividends'], () => setDividends(parseDividends(getDividendsRaw()))), []);

  const currentYear = currentYearWib();
  const years = useMemo(() => reportYears(txs, dividends), [txs, dividends]);
  const [selectedYear, setSelectedYear] = useState<number | null>(() => defaultReportYear(years, currentYear));

  useEffect(() => {
    if (years.length === 0) {
      setSelectedYear(null);
    } else if (selectedYear === null || !years.includes(selectedYear)) {
      setSelectedYear(defaultReportYear(years, currentYear));
    }
  }, [years, selectedYear, currentYear]);

  const activeYear = selectedYear ?? defaultReportYear(years, currentYear);

  // Symbols that may need a year-end close
  const neededSymbols = useMemo(() => {
    const syms = new Set(txs.map((tx) => tx.symbol));
    if (syms.has('XAU/USD')) syms.add('USD/IDR');
    return [...syms].sort();
  }, [txs]);

  const [hist, setHist] = useState<Record<string, DailyHistory>>({});
  const [loading, setLoading] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (neededSymbols.length === 0) return;
    let alive = true;
    setLoading(true);
    Promise.allSettled(neededSymbols.map((s) => fetchDailyHistory(s))).then((results) => {
      if (!alive) return;
      const next: Record<string, DailyHistory> = {};
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') next[neededSymbols[i]] = r.value;
      });
      setHist(next);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [neededSymbols.join(','), retryKey]);

  const closes = useMemo<Record<string, CloseInput>>(() => {
    if (activeYear === null) return {};
    const out: Record<string, CloseInput> = {};
    const cutoff = `${activeYear}-12-31`;
    const usdBars = hist['USD/IDR']?.bars;
    for (const sym of neededSymbols) {
      const bars = hist[sym]?.bars;
      if (!bars || bars.length === 0) continue;
      if (sym === 'XAU/USD') {
        if (!usdBars || usdBars.length === 0) continue;
        const xau = closeOn(bars, cutoff);
        const fx = closeOn(usdBars, cutoff);
        if (xau !== undefined && fx !== undefined) out[sym] = (xau * fx) / GRAMS_PER_TROY_OUNCE;
        continue;
      }
      const asset = getAssetBySymbol(sym);
      if (asset?.currency === 'USX') {
        const c = closeOn(bars, cutoff);
        if (c !== undefined) out[sym] = c / 100;
        continue;
      }
      out[sym] = bars;
    }
    return out;
  }, [hist, neededSymbols, activeYear]);

  const report = useMemo(() => {
    if (activeYear === null) return null;
    return annualReport(txs, dividends, activeYear, closes, currencyOf);
  }, [txs, dividends, activeYear, closes]);

  const doCsv = () => {
    if (!report) return;
    const blob = new Blob([annualReportCsv(report)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `assetradar-annual-report-${report.year}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (years.length === 0 || !report) {
    return (
      <section className="p-6 rounded-xl border text-center space-y-2" style={card}>
        <h2 className="text-base font-bold">{t('annual.title')}</h2>
        <p className="text-sm" style={muted}>{t('annual.empty')}</p>
        <p className="text-xs" style={muted}>{t('annual.taxNote')}</p>
      </section>
    );
  }

  return (
    <div className="space-y-5 min-w-0 max-w-full">
      <section className="p-4 md:p-5 rounded-xl border space-y-3 print-card" style={card}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base md:text-lg font-bold">{t('annual.title')}</h2>
            <p className="text-xs" style={muted}>{t('annual.intro')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 no-print">
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              <span style={muted}>{t('annual.year')}</span>
              <select
                value={report.year}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="min-h-10 px-2.5 py-1.5 rounded-lg border text-sm bg-transparent"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                {years.map((y) => (
                  <option key={y} value={y} style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}>
                    {y === currentYear ? t('annual.soFar', { year: y }) : String(y)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={doCsv}
              className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-lg border text-xs font-semibold"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <Download className="w-3.5 h-3.5" /> {t('annual.exportCsv')}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-lg border text-xs font-semibold"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <Printer className="w-3.5 h-3.5" /> {t('annual.print')}
            </button>
            <button
              type="button"
              onClick={() => setRetryKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-lg border text-xs font-semibold"
              style={{ borderColor: 'var(--border-subtle)' }}
              disabled={loading}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> {t('annual.retry')}
            </button>
          </div>
        </div>
        <p className="text-xs p-2.5 rounded-lg" style={{ backgroundColor: 'var(--bg-surface-subtle)', color: 'var(--text-secondary)' }}>
          {t('annual.taxNote')}
        </p>
        {loading && <p className="text-xs" style={muted}>{t('annual.loading')}</p>}
      </section>

      {report.currencies.length === 0 ? (
        <section className="p-6 rounded-xl border text-center" style={card}>
          <p className="text-sm" style={muted}>{t('annual.noActivity', { year: report.year })}</p>
        </section>
      ) : (
        report.currencies.map((cur) => (
          <div key={cur.currency} className="space-y-4 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold uppercase tracking-wide">{t('annual.currencyTitle', { cur: cur.currency })}</h3>
              {cur.incomplete && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: 'var(--bg-surface-subtle)', color: 'var(--color-gold)' }}>
                  {t('annual.incompleteBadge')}
                </span>
              )}
            </div>

            {cur.incomplete && (
              <p className="text-xs" style={{ color: 'var(--color-gold)' }}>
                {t('annual.incompleteNote', { list: cur.missingCloses.map(labelOf).join(', ') })}
              </p>
            )}

            <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 print-card">
              <SummaryCard label={t('annual.realized')} value={signedMoney(cur.realized, cur.currency)} color={cur.realized >= 0 ? 'var(--color-up)' : 'var(--color-down)'} />
              <SummaryCard label={t('annual.dividends')} value={money(cur.dividends, cur.currency)} />
              <SummaryCard label={t('annual.fees')} value={money(cur.fees, cur.currency)} />
              <SummaryCard
                label={t('annual.yearEndValue')}
                value={money(cur.yearEndValue, cur.currency)}
                sub={cur.incomplete ? t('annual.incompleteBadge') : undefined}
              />
              <SummaryCard
                label={t('annual.yearEndUnrealized')}
                value={signedMoney(cur.yearEndUnrealized, cur.currency)}
                color={cur.yearEndUnrealized >= 0 ? 'var(--color-up)' : 'var(--color-down)'}
                sub={cur.incomplete ? t('annual.incompleteBadge') : undefined}
              />
            </section>

            <section className="rounded-xl border overflow-x-auto print-card" style={card}>
              <h4 className="text-sm font-bold px-4 pt-3 pb-2">{t('annual.sellsHeading')}</h4>
              {cur.sells.length === 0 ? (
                <p className="text-xs px-4 pb-4" style={muted}>{t('annual.noSells', { year: report.year })}</p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wide text-left" style={{ color: 'var(--text-secondary)', backgroundColor: 'var(--bg-surface-subtle)' }}>
                      <th className="px-3 py-2 font-semibold">{t('annual.colDate')}</th>
                      <th className="px-3 py-2 font-semibold">{t('annual.colAsset')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('annual.colQty')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('annual.colSellPrice')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('annual.colAvgCost')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('annual.colFee')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('annual.colRealized')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cur.sells.map((s) => (
                      <tr key={s.id} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        <td className="px-3 py-2 font-mono-num whitespace-nowrap">{s.date}</td>
                        <td className="px-3 py-2 font-semibold whitespace-nowrap">{labelOf(s.symbol)}</td>
                        <td className="px-3 py-2 text-right font-mono-num whitespace-nowrap">{fmtQty(s.symbol, s.quantity)}</td>
                        <td className="px-3 py-2 text-right font-mono-num whitespace-nowrap">{money(s.sellPrice, cur.currency)}</td>
                        <td className="px-3 py-2 text-right font-mono-num whitespace-nowrap">{money(s.avgCost, cur.currency)}</td>
                        <td className="px-3 py-2 text-right font-mono-num whitespace-nowrap">{money(s.fee, cur.currency)}</td>
                        <td className="px-3 py-2 text-right font-mono-num whitespace-nowrap" style={{ color: s.realized >= 0 ? 'var(--color-up)' : 'var(--color-down)' }}>
                          {signedMoney(s.realized, cur.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="rounded-xl border overflow-x-auto print-card" style={card}>
              <h4 className="text-sm font-bold px-4 pt-3 pb-2">{t('annual.dividendsHeading')}</h4>
              {cur.dividendRows.length === 0 ? (
                <p className="text-xs px-4 pb-4" style={muted}>{t('annual.noDividends', { year: report.year })}</p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wide text-left" style={{ color: 'var(--text-secondary)', backgroundColor: 'var(--bg-surface-subtle)' }}>
                      <th className="px-3 py-2 font-semibold">{t('annual.colDate')}</th>
                      <th className="px-3 py-2 font-semibold">{t('annual.colAsset')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('annual.colQty')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('annual.colPerShare')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('annual.colAmount')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cur.dividendRows.map((d) => (
                      <tr key={d.id} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        <td className="px-3 py-2 font-mono-num whitespace-nowrap">{d.payDate ?? d.exDate}</td>
                        <td className="px-3 py-2 font-semibold whitespace-nowrap">{labelOf(d.symbol)}</td>
                        <td className="px-3 py-2 text-right font-mono-num whitespace-nowrap">{formatNumber(d.shares, 0)}</td>
                        <td className="px-3 py-2 text-right font-mono-num whitespace-nowrap">{money(d.perShare, cur.currency)}</td>
                        <td className="px-3 py-2 text-right font-mono-num whitespace-nowrap">{money(d.amount, cur.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="rounded-xl border overflow-x-auto print-card" style={card}>
              <h4 className="text-sm font-bold px-4 pt-3 pb-2">{t('annual.feesHeading')}</h4>
              {cur.feeRows.length === 0 ? (
                <p className="text-xs px-4 pb-4" style={muted}>{t('annual.noFees', { year: report.year })}</p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wide text-left" style={{ color: 'var(--text-secondary)', backgroundColor: 'var(--bg-surface-subtle)' }}>
                      <th className="px-3 py-2 font-semibold">{t('annual.colDate')}</th>
                      <th className="px-3 py-2 font-semibold">{t('annual.colAsset')}</th>
                      <th className="px-3 py-2 font-semibold">{t('annual.colSide')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('annual.colFee')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cur.feeRows.map((f) => (
                      <tr key={f.id} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        <td className="px-3 py-2 font-mono-num whitespace-nowrap">{f.date}</td>
                        <td className="px-3 py-2 font-semibold whitespace-nowrap">{labelOf(f.symbol)}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{f.side === 'buy' ? t('pf.buy') : t('pf.sell')}</td>
                        <td className="px-3 py-2 text-right font-mono-num whitespace-nowrap">{money(f.fee, cur.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="rounded-xl border overflow-x-auto print-card" style={card}>
              <h4 className="text-sm font-bold px-4 pt-3 pb-2">{t('annual.holdingsHeading', { year: report.year })}</h4>
              {cur.holdings.length === 0 ? (
                <p className="text-xs px-4 pb-4" style={muted}>{t('annual.noHoldings', { year: report.year })}</p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wide text-left" style={{ color: 'var(--text-secondary)', backgroundColor: 'var(--bg-surface-subtle)' }}>
                      <th className="px-3 py-2 font-semibold">{t('annual.colAsset')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('annual.colQty')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('annual.colAvgCost')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('annual.colClose')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('annual.colValue')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('annual.colUnrealized')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cur.holdings.map((h) => (
                      <tr key={h.symbol} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        <td className="px-3 py-2 font-semibold whitespace-nowrap">{labelOf(h.symbol)}</td>
                        <td className="px-3 py-2 text-right font-mono-num whitespace-nowrap">{fmtQty(h.symbol, h.quantity)}</td>
                        <td className="px-3 py-2 text-right font-mono-num whitespace-nowrap">{money(h.avgCost, cur.currency)}</td>
                        <td className="px-3 py-2 text-right font-mono-num whitespace-nowrap">
                          {h.yearEndClose !== undefined ? money(h.yearEndClose, cur.currency) : <span style={muted}>{t('annual.unavailable')}</span>}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-num whitespace-nowrap">
                          {h.marketValue !== undefined ? money(h.marketValue, cur.currency) : <span style={muted}>{t('annual.unavailable')}</span>}
                        </td>
                        <td
                          className="px-3 py-2 text-right font-mono-num whitespace-nowrap"
                          style={{ color: h.unrealized === undefined ? 'var(--text-secondary)' : h.unrealized >= 0 ? 'var(--color-up)' : 'var(--color-down)' }}
                        >
                          {h.unrealized !== undefined ? signedMoney(h.unrealized, cur.currency) : t('annual.unavailable')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        ))
      )}
    </div>
  );
}

function SummaryCard({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="p-3 rounded-xl border" style={card}>
      <div className="text-[11px]" style={muted}>{label}</div>
      <div className="text-base font-bold font-mono-num truncate" style={{ color: color ?? 'var(--text-primary)' }}>{value}</div>
      {sub && <div className="text-[10px]" style={{ color: 'var(--color-gold)' }}>{sub}</div>}
    </div>
  );
}
