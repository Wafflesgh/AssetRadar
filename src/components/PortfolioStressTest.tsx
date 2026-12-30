/**
 * PortfolioStressTest.tsx — Portfolio stress test (crisis replay) tab (#/portfolio/stress):
 * replays today's Rupiah-weighted holdings across 6 historical market drawdowns using real daily
 * history from /api/market/daily (fetched once per symbol and cached in memory). Never estimates
 * missing history. Information and education only, not investment advice.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { getAssetBySymbol, type AssetConfig } from '../config/assets.ts';
import { fetchDailyHistory } from '../services/marketDataService.ts';
import { useT, type TranslationKey } from '../i18n/index.ts';
import { assetShortName } from '../i18n/assetNames.ts';
import { formatNumber } from '../utils/format.ts';
import type { DatedClose } from '../utils/compare.ts';
import type { ValuedPosition } from '../utils/portfolio.ts';
import { replayAllEpisodes, type StressHolding } from '../utils/stressTest.ts';

const card = { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' };
const muted = { color: 'var(--text-secondary)' };

function historyCurrencyOf(asset: AssetConfig): string {
  if (asset.symbol === 'XAU/USD') return 'USD';
  if (asset.currency === 'IDR') return 'IDR';
  return asset.currency === 'USX' ? 'USD' : asset.currency;
}

function labelOf(symbol: string): string {
  const a = getAssetBySymbol(symbol);
  return a ? assetShortName(a) : symbol;
}

function signedPct(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const pct = v * 100;
  return `${pct > 0 ? '+' : ''}${formatNumber(pct, 1)}%`;
}

export function PortfolioStressTest({ positions }: { positions: Array<{ asset: AssetConfig; v: ValuedPosition }> }) {
  const t = useT();
  const holdings = useMemo<StressHolding[]>(
    () =>
      positions
        .filter((x) => x.v.quantity > 0 && (x.v.marketValueIdr ?? 0) > 0)
        .map((x) => ({
          symbol: x.asset.symbol,
          valueIdr: x.v.marketValueIdr as number,
          currency: historyCurrencyOf(x.asset),
        })),
    [positions]
  );

  const neededSymbols = useMemo(() => {
    const syms = new Set<string>();
    for (const h of holdings) {
      syms.add(h.symbol);
      if (h.currency !== 'IDR') {
        const fxSym = `${h.currency}/IDR`;
        if (getAssetBySymbol(fxSym)) syms.add(fxSym);
      }
    }
    return [...syms].sort();
  }, [holdings]);

  // Cache each symbol's full daily history once inside this component
  const cacheRef = useRef<Record<string, DatedClose[]>>({});
  const [cacheVersion, setCacheVersion] = useState(0);
  const [loading, setLoading] = useState(false);

  const loadMissing = (force = false) => {
    const toFetch = force ? neededSymbols : neededSymbols.filter((s) => !(s in cacheRef.current));
    if (toFetch.length === 0) return;
    setLoading(true);
    Promise.allSettled(toFetch.map((s) => fetchDailyHistory(s))).then((results) => {
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') {
          cacheRef.current[toFetch[i]] = r.value.bars.map((b) => ({ date: b.date, close: b.close }));
        }
      });
      setCacheVersion((v) => v + 1);
      setLoading(false);
    });
  };

  useEffect(() => {
    loadMissing(false);
  }, [neededSymbols.join(',')]);

  const replays = useMemo(() => {
    const hist = cacheRef.current;
    const fxByCur: Record<string, DatedClose[] | undefined> = {};
    for (const h of holdings) {
      if (h.currency !== 'IDR') fxByCur[h.currency] = hist[`${h.currency}/IDR`];
    }
    return replayAllEpisodes(holdings, hist, fxByCur);
  }, [holdings, cacheVersion]);

  if (holdings.length === 0) {
    return (
      <section className="p-6 rounded-xl border text-center space-y-2" style={card}>
        <h2 className="text-base font-bold">{t('stress.title')}</h2>
        <p className="text-sm" style={muted}>{t('stress.empty')}</p>
        <p className="text-xs" style={muted}>{t('stress.disclaimer')}</p>
      </section>
    );
  }

  return (
    <div className="space-y-4 min-w-0 max-w-full">
      <section className="p-4 md:p-5 rounded-xl border space-y-3" style={card}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base md:text-lg font-bold">{t('stress.title')}</h2>
            <p className="text-xs" style={muted}>{t('stress.intro')}</p>
          </div>
          <button
            type="button"
            onClick={() => loadMissing(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-lg border text-xs font-semibold self-start"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> {t('stress.retry')}
          </button>
        </div>
        <p className="text-xs p-2.5 rounded-lg" style={{ backgroundColor: 'var(--bg-surface-subtle)', color: 'var(--text-secondary)' }}>
          {t('stress.caution')}
        </p>
        {loading && <p className="text-xs" style={muted}>{t('stress.loading')}</p>}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {replays.map((r) => {
          const ep = r.episode;
          const coveredPct = formatNumber(r.coveredShare * 100, 0);
          return (
            <article key={ep.id} className="p-4 rounded-xl border space-y-3 min-w-0" style={card}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold">{t(`stress.ep.${ep.id}.title` as TranslationKey)}</h3>
                  <p className="text-[11px] font-mono-num" style={muted}>{ep.start} → {ep.end}</p>
                  <p className="text-xs mt-1" style={muted}>{t(`stress.ep.${ep.id}.desc` as TranslationKey)}</p>
                </div>
                <span className="shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: 'var(--bg-surface-subtle)', color: 'var(--text-secondary)' }}>
                  {t('stress.covers', { pct: coveredPct })}
                </span>
              </div>

              {r.portfolioReturn === null ? (
                <p className="text-xs" style={muted}>{t('stress.notCoveredAny')}</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <Metric
                      label={t('stress.episodeReturn')}
                      value={signedPct(r.portfolioReturn)}
                      color={r.portfolioReturn >= 0 ? 'var(--color-up)' : 'var(--color-down)'}
                    />
                    <Metric
                      label={t('stress.deepestDrop')}
                      value={signedPct(r.deepestDrop)}
                      sub={r.daysToBottom !== null ? t('stress.daysToBottom', { n: r.daysToBottom }) : undefined}
                      color={(r.deepestDrop ?? 0) < 0 ? 'var(--color-down)' : 'var(--color-up)'}
                    />
                    <Metric
                      label={t('stress.recovery')}
                      value={
                        r.recoveryDays === null
                          ? t('stress.notRecovered')
                          : r.recoveryDays === 0
                            ? t('stress.recoveryZero')
                            : t('stress.recoveryDays', { n: r.recoveryDays })
                      }
                      sub={r.recoveryDate ?? undefined}
                    />
                    <Metric
                      label={t('stress.worstHolding')}
                      value={r.worstHolding ? `${labelOf(r.worstHolding.symbol)} (${signedPct(r.worstHolding.returnPct)})` : '—'}
                      sub={r.worstHolding ? signedPct(r.worstHolding.contribution) : undefined}
                      color={r.worstHolding && r.worstHolding.returnPct < 0 ? 'var(--color-down)' : undefined}
                    />
                  </div>

                  <details className="text-xs">
                    <summary className="cursor-pointer font-semibold py-1" style={muted}>{t('stress.impactTable')}</summary>
                    <div className="overflow-x-auto mt-2">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-[11px] text-left" style={muted}>
                            <th className="py-1 pr-2 font-semibold">{t('stress.colAsset')}</th>
                            <th className="py-1 px-2 font-semibold text-right">{t('stress.colWeight')}</th>
                            <th className="py-1 px-2 font-semibold text-right">{t('stress.colReturn')}</th>
                            <th className="py-1 pl-2 font-semibold text-right">{t('stress.colImpact')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {r.impacts.map((imp) => (
                            <tr key={imp.symbol} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                              <td className="py-1 pr-2 font-semibold whitespace-nowrap">{labelOf(imp.symbol)}</td>
                              <td className="py-1 px-2 text-right font-mono-num whitespace-nowrap">{formatNumber(imp.weight * 100, 1)}%</td>
                              <td className="py-1 px-2 text-right font-mono-num whitespace-nowrap" style={{ color: imp.returnPct >= 0 ? 'var(--color-up)' : 'var(--color-down)' }}>
                                {signedPct(imp.returnPct)}
                              </td>
                              <td className="py-1 pl-2 text-right font-mono-num whitespace-nowrap" style={{ color: imp.contribution >= 0 ? 'var(--color-up)' : 'var(--color-down)' }}>
                                {signedPct(imp.contribution)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                </>
              )}

              {r.uncoveredSymbols.length > 0 && (
                <p className="text-[11px]" style={muted}>
                  {t('stress.notCoveredList', { list: r.uncoveredSymbols.map(labelOf).join(', ') })}
                </p>
              )}
            </article>
          );
        })}
      </div>

      <p className="text-[11px]" style={muted}>{t('stress.disclaimer')}</p>
    </div>
  );
}

function Metric({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--bg-surface-subtle)' }}>
      <div className="text-[11px]" style={muted}>{label}</div>
      <div className="text-sm font-bold font-mono-num truncate" style={{ color: color ?? 'var(--text-primary)' }}>{value}</div>
      {sub && <div className="text-[10px] font-mono-num truncate" style={muted}>{sub}</div>}
    </div>
  );
}
