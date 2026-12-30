/**
 * IdxCalendarView.tsx — Personal & IDX market calendar (#/calendar): merges corporate events
 * (earnings, ex-dividend, payment, splits), FOMC meetings, macro calendar releases, and SBN retail
 * offer windows into one weekly timeline (default next 60 days, WIB). Includes a "My stocks only"
 * toggle that filters stock events to portfolio/watchlist while keeping market-wide events visible.
 * Each source loads independently so one failing source never hides the others.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  BadgeDollarSign,
  CalendarDays,
  FileBarChart2,
  Globe2,
  Landmark,
  RefreshCw,
  Scissors,
  ShieldCheck,
} from 'lucide-react';
import { getAssetBySymbol } from '../config/assets.ts';
import { FOMC_MEETINGS } from '../ai/events.ts';
import {
  fetchCorporateCalendar,
  fetchIndonesiaMacro,
  fetchSbnRetail,
  type CalendarResponse,
  type IndonesiaMacro,
  type SbnPayload,
} from '../services/marketDataService.ts';
import { onSyncApplied } from '../services/syncService.ts';
import { useT, type TranslationKey } from '../i18n/index.ts';
import { assetName } from '../i18n/assetNames.ts';
import { addDays, type CalendarEventType } from '../utils/corporateCalendar.ts';
import { formatAssetPrice } from '../utils/format.ts';
import { buildPositions, type PortfolioTx } from '../utils/portfolio.ts';
import {
  groupByWeek,
  loadMyStocksOnlyPref,
  mergeCalendar,
  saveMyStocksOnlyPref,
  toWibDate,
  type PersonalCalendarEvent,
  type PersonalEventKind,
} from '../utils/personalCalendar.ts';
import { getPortfolioTxs } from '../utils/storage.ts';
import { niceDate } from './CorporateCalendarPanel.tsx';

type Window = 'next60' | 'week' | 'month' | 'next90' | 'past30';
const WINDOWS: Window[] = ['next60', 'week', 'month', 'next90', 'past30'];
const CORP_TYPES: CalendarEventType[] = ['earnings', 'exDividend', 'dividendPayment', 'dividend', 'split'];

function windowRange(w: Window, today: string): [string, string] {
  const d = new Date(`${today}T00:00:00Z`);
  if (w === 'next60') return [today, addDays(today, 60)];
  if (w === 'week') {
    const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
    const monday = addDays(today, -dow);
    return [monday, addDays(monday, 6)];
  }
  if (w === 'month') {
    const first = `${today.slice(0, 7)}-01`;
    const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
    return [first, addDays(next.toISOString().slice(0, 10), -1)];
  }
  if (w === 'next90') return [today, addDays(today, 90)];
  return [addDays(today, -30), addDays(today, -1)];
}

function EventIcon({ kind }: { kind: PersonalEventKind }) {
  const cls = 'w-4 h-4 shrink-0';
  switch (kind) {
    case 'fomc':
      return <Globe2 className={cls} style={{ color: 'var(--accent-radar)' }} aria-hidden="true" />;
    case 'biRate':
    case 'macro':
      return <Landmark className={cls} style={{ color: 'var(--accent-radar)' }} aria-hidden="true" />;
    case 'sbnStart':
    case 'sbnEnd':
      return <ShieldCheck className={cls} style={{ color: 'var(--color-gold)' }} aria-hidden="true" />;
    case 'earnings':
      return <FileBarChart2 className={cls} style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />;
    case 'split':
      return <Scissors className={cls} style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />;
    default:
      return <BadgeDollarSign className={cls} style={{ color: 'var(--color-up)' }} aria-hidden="true" />;
  }
}

export function IdxCalendarView({ onSelectAsset, watchlist }: { onSelectAsset: (symbol: string) => void; watchlist: string[] }) {
  const tr = useT();
  const [txs, setTxs] = useState<PortfolioTx[]>(() => getPortfolioTxs<PortfolioTx>());
  useEffect(() => onSyncApplied(['portfolio'], () => setTxs(getPortfolioTxs<PortfolioTx>())), []);

  const heldSet = useMemo(() => {
    const pos = buildPositions(txs);
    const out = new Set<string>();
    for (const p of pos.values()) if (p.quantity > 0) out.add(p.symbol);
    // Fallback to all portfolio symbols if positions are closed or partial
    if (out.size === 0) for (const t of txs) out.add(t.symbol);
    return out;
  }, [txs]);
  const watchSet = useMemo(() => new Set(watchlist), [watchlist]);
  const hasMine = heldSet.size > 0 || watchSet.size > 0;

  const [onlyMine, setOnlyMine] = useState<boolean>(() => {
    const saved = loadMyStocksOnlyPref();
    return saved !== null ? saved : hasMine;
  });
  const toggleMine = () => {
    setOnlyMine((prev) => {
      const next = !prev;
      saveMyStocksOnlyPref(next);
      return next;
    });
  };

  const [corpData, setCorpData] = useState<CalendarResponse | null>(null);
  const [corpErr, setCorpErr] = useState(false);
  const [macroData, setMacroData] = useState<IndonesiaMacro | null>(null);
  const [macroErr, setMacroErr] = useState(false);
  const [sbnData, setSbnData] = useState<SbnPayload | null>(null);
  const [sbnErr, setSbnErr] = useState(false);

  const [win, setWin] = useState<Window>('next60');
  const [types, setTypes] = useState<Set<CalendarEventType>>(() => new Set(CORP_TYPES));
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const loadCorp = () =>
      fetchCorporateCalendar()
        .then((d) => {
          if (!alive) return;
          setCorpData(d);
          setCorpErr(false);
          if (d.scanning) timer = setTimeout(loadCorp, 15_000);
        })
        .catch(() => alive && setCorpErr(true));
    loadCorp();

    fetchIndonesiaMacro()
      .then((d) => {
        if (!alive) return;
        setMacroData(d);
        setMacroErr(false);
      })
      .catch(() => alive && setMacroErr(true));

    fetchSbnRetail()
      .then((d) => {
        if (!alive) return;
        setSbnData(d);
        setSbnErr(false);
      })
      .catch(() => alive && setSbnErr(true));

    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [reload]);

  const today = toWibDate(new Date());
  const range = windowRange(win, today);

  const merged = useMemo(() => {
    const corpFiltered = (corpData?.events ?? []).filter((e) => types.has(e.type));
    return mergeCalendar(
      {
        corporate: corpFiltered,
        fomc: FOMC_MEETINGS,
        macro: macroData?.calendar ?? [],
        sbn: [...(sbnData?.current ?? []), ...(sbnData?.earlier ?? [])],
      },
      { onlyMine, held: heldSet, watchlist: watchSet },
      today,
      60,
      range
    );
  }, [corpData, macroData, sbnData, types, onlyMine, heldSet, watchSet, today, range[0], range[1]]);

  const weeks = useMemo(() => groupByWeek(merged), [merged]);

  const unavailableSources: string[] = [];
  if (corpErr && !corpData) unavailableSources.push(tr('idxcal.src.corporate'));
  if (macroErr && !macroData) unavailableSources.push(tr('idxcal.src.macro'));
  if (sbnErr && !sbnData) unavailableSources.push(tr('idxcal.src.sbn'));

  const loadingAll = !corpData && !corpErr && !macroData && !macroErr && !sbnData && !sbnErr;

  const card = { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' };
  const chip = (active: boolean) => ({
    backgroundColor: active ? 'var(--accent-radar-soft)' : 'var(--bg-surface-subtle)',
    borderColor: active ? 'var(--accent-radar)' : 'var(--border-subtle)',
    color: active ? 'var(--accent-radar)' : 'var(--text-secondary)',
  });

  const renderEventRow = (e: PersonalCalendarEvent) => {
    if (e.symbol) {
      const asset = getAssetBySymbol(e.symbol);
      return (
        <button
          type="button"
          onClick={() => onSelectAsset(e.symbol!)}
          className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-surface-subtle)]"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <EventIcon kind={e.kind} />
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono-num text-[11px]" style={{ color: e.date === today ? 'var(--accent-radar)' : 'var(--text-secondary)' }}>
                  {niceDate(e.date)}
                </span>
                <span className="font-mono-num font-bold text-[13px]">{asset?.shortName ?? e.symbol}</span>
                {e.isHeld && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded" style={{ backgroundColor: 'var(--accent-radar-soft)', color: 'var(--accent-radar)' }}>
                    {tr('idxcal.heldBadge')}
                  </span>
                )}
                {!e.isHeld && e.inWatchlist && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded" style={{ backgroundColor: 'var(--bg-surface-subtle)', color: 'var(--text-secondary)' }}>
                    {tr('idxcal.watchBadge')}
                  </span>
                )}
              </span>
              {asset && (
                <span className="text-[11px] block truncate" style={{ color: 'var(--text-secondary)' }}>
                  {assetName(asset)}
                </span>
              )}
            </span>
          </span>
          <span className="text-xs text-right shrink-0">
            {tr(`event.${e.kind}` as TranslationKey)}
            {e.estimate && <span style={{ color: 'var(--text-secondary)' }}> {tr('cal.estimated')}</span>}
            {e.amount !== undefined && asset && <span className="block font-mono-num">{tr('cal.perShare', { amount: formatAssetPrice(e.amount, asset) })}</span>}
            {e.ratio && <span className="block font-mono-num">{e.ratio}</span>}
          </span>
        </button>
      );
    }

    const title =
      e.kind === 'sbnStart'
        ? tr('idxcal.kind.sbnStart', { code: e.code ?? '' })
        : e.kind === 'sbnEnd'
          ? tr('idxcal.kind.sbnEnd', { code: e.code ?? '' })
          : e.title || tr(`idxcal.kind.${e.kind}` as TranslationKey);

    return (
      <a
        href={e.href ?? '#/macro'}
        className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-surface-subtle)]"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <EventIcon kind={e.kind} />
          <span className="min-w-0">
            <span className="font-mono-num text-[11px] block" style={{ color: e.date === today ? 'var(--accent-radar)' : 'var(--text-secondary)' }}>
              {niceDate(e.date)}
              {e.date === today ? tr('idxcal.today') : ''}
            </span>
            <span className="font-semibold text-[13px] block truncate">{title}</span>
          </span>
        </span>
        <span className="text-[11px] font-semibold shrink-0" style={{ color: 'var(--text-secondary)' }}>
          {e.kind === 'sbnStart' || e.kind === 'sbnEnd' ? tr('idxcal.src.sbn') : tr('idxcal.src.macro')}
        </span>
      </a>
    );
  };

  return (
    <div className="space-y-6">
      <section className="p-5 md:p-6 rounded-xl border space-y-2" style={card}>
        <h1 className="text-xl md:text-2xl font-bold tracking-tight flex items-center gap-2">
          <CalendarDays className="w-5 h-5" style={{ color: 'var(--accent-radar)' }} /> {tr('idxcal.title')}
        </h1>
        <p className="text-sm max-w-3xl" style={{ color: 'var(--text-secondary)' }}>
          {tr('idxcal.intro')}
        </p>
        {corpData && (
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {corpData.scanning ? tr('idxcal.checking') : ''}
            {tr('idxcal.checked', { scanned: corpData.scanned ?? 0, total: corpData.total ?? 0 })}
            {corpData.scanning ? tr('idxcal.refreshes') : ''}.
          </p>
        )}
      </section>

      <section className="space-y-3" aria-label={tr('idxcal.filters')}>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={onlyMine}
            onClick={toggleMine}
            className="min-h-10 px-3 py-1.5 rounded-lg text-xs font-semibold border"
            style={chip(onlyMine)}
          >
            {tr('idxcal.myStocksOnly')}
          </button>
          <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {tr('idxcal.myStocksHint')}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={tr('idxcal.period')}>
          {WINDOWS.map((w) => (
            <button key={w} type="button" role="radio" aria-checked={win === w} onClick={() => setWin(w)} className="px-3 py-1.5 rounded-lg text-xs font-semibold border" style={chip(win === w)}>
              {tr(`idxcal.win.${w}` as TranslationKey)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label={tr('idxcal.types')}>
          {CORP_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={types.has(t)}
              onClick={() =>
                setTypes((prev) => {
                  const next = new Set(prev);
                  if (next.has(t)) next.delete(t);
                  else next.add(t);
                  return next;
                })
              }
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold border"
              style={chip(types.has(t))}
            >
              {tr(`event.${t}` as TranslationKey)}
            </button>
          ))}
        </div>
      </section>

      {unavailableSources.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border text-xs" style={card} role="status">
          <div className="flex flex-wrap gap-2">
            {unavailableSources.map((src) => (
              <span key={src} style={{ color: 'var(--color-gold)' }}>
                {tr('idxcal.srcUnavailable', { source: src })}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setReload((r) => r + 1)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold border"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <RefreshCw className="w-3.5 h-3.5" /> {tr('common.tryAgain')}
          </button>
        </div>
      )}

      {loadingAll ? (
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{tr('common.loading')}</p>
      ) : weeks.length === 0 ? (
        <p className="p-6 rounded-xl border text-sm" style={{ ...card, color: 'var(--text-secondary)' }}>
          {tr('idxcal.none', { suffix: corpData?.scanning ? tr('idxcal.noneSoFar') : '' })}
        </p>
      ) : (
        <section className="space-y-4" aria-label={tr('idxcal.events')}>
          {weeks.map((week) => (
            <div key={week.weekStart} className="rounded-xl border overflow-hidden" style={card}>
              <h2 className="px-4 py-2 text-xs font-bold uppercase tracking-wide" style={{ backgroundColor: 'var(--bg-surface-subtle)', color: 'var(--text-secondary)' }}>
                {tr('idxcal.weekOf', { start: niceDate(week.weekStart), end: niceDate(week.weekEnd) })}
              </h2>
              <ul>
                {week.items.map((e) => (
                  <li key={e.id} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    {renderEventRow(e)}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
