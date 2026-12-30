/**
 * personalCalendar.ts — Pure helpers for the Personal Market Calendar (#/calendar): merges
 * corporate events (ex-dividend, dividend payment, earnings, splits), FOMC meetings, macro
 * release dates, and SBN retail offering windows into one sorted, deduplicated 60-day timeline
 * grouped by week in Asia/Jakarta (WIB) dates. Market-wide events always stay visible even when
 * "My stocks only" is enabled.
 */
import { addDays, type CalendarEvent, type CalendarEventType } from './corporateCalendar.ts';
import type { SbnSeries } from './sbnRetail.ts';

export type PersonalEventKind = CalendarEventType | 'fomc' | 'biRate' | 'macro' | 'sbnStart' | 'sbnEnd';

export interface PersonalCalendarEvent {
  id: string;
  date: string;
  kind: PersonalEventKind;
  marketWide: boolean;
  /** Stock symbol for corporate events (links to asset page). */
  symbol?: string;
  /** SBN series code or macro label when not tied to a stock symbol. */
  code?: string;
  /** Optional custom title from a macro source. */
  title?: string;
  /** Target hash route for market-wide items (e.g. '#/macro'). */
  href?: string;
  /** Dividend amount per share, split ratio, or estimate flag for corporate events. */
  amount?: number;
  ratio?: string;
  estimate?: boolean;
  isHeld: boolean;
  inWatchlist: boolean;
}

export interface CalendarSources {
  corporate?: CalendarEvent[];
  fomc?: ReadonlyArray<{ date: string }>;
  macro?: ReadonlyArray<{ type: string; date: string; title?: string }>;
  sbn?: ReadonlyArray<Pick<SbnSeries, 'code' | 'offerStart' | 'offerEnd'>>;
}

export interface MineFilter {
  onlyMine: boolean;
  held: ReadonlySet<string>;
  watchlist: ReadonlySet<string>;
}

export interface CalendarWeekGroup {
  weekStart: string;
  weekEnd: string;
  items: PersonalCalendarEvent[];
}

const WIB_FMT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' });
const STORAGE_KEY = 'assetradar_cal_mine_v1';

/** Converts a Date, epoch ms, or ISO timestamp to a YYYY-MM-DD calendar date in Asia/Jakarta (WIB). */
export function toWibDate(input: Date | number | string): string {
  if (typeof input === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
    const ms = Date.parse(input);
    if (Number.isFinite(ms)) return WIB_FMT.format(new Date(ms));
    return input.slice(0, 10);
  }
  const d = typeof input === 'number' ? new Date(input) : input;
  return WIB_FMT.format(d);
}

/** Reads the saved "My stocks only" preference in try/catch (null when unset). */
export function loadMyStocksOnlyPref(): boolean | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === '1') return true;
    if (raw === '0') return false;
  } catch {
    // Storage unavailable
  }
  return null;
}

/** Saves the "My stocks only" preference in try/catch. */
export function saveMyStocksOnlyPref(onlyMine: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, onlyMine ? '1' : '0');
  } catch {
    // Ignore quota/private-mode errors
  }
}

/**
 * Merges corporate, FOMC, macro, and SBN events into one sorted, deduplicated list covering
 * `[today, today + windowDays]` (default 60 days, WIB). Market-wide events are never filtered out
 * by `mine.onlyMine`.
 */
export function mergeCalendar(
  sources: CalendarSources,
  mine: MineFilter,
  today: Date | number | string,
  windowDays = 60,
  rangeOverride?: [string, string]
): PersonalCalendarEvent[] {
  const todayIso = toWibDate(today);
  const [from, to] = rangeOverride ?? [todayIso, addDays(todayIso, windowDays)];
  const raw: PersonalCalendarEvent[] = [];

  for (const e of sources.corporate ?? []) {
    const date = toWibDate(e.date);
    const isHeld = mine.held.has(e.symbol);
    const inWatchlist = mine.watchlist.has(e.symbol);
    raw.push({
      id: `corp|${e.symbol}|${e.type}|${date}`,
      date,
      kind: e.type,
      marketWide: false,
      symbol: e.symbol,
      amount: e.amount,
      ratio: e.ratio,
      estimate: e.estimate,
      isHeld,
      inWatchlist,
    });
  }

  for (const m of sources.fomc ?? []) {
    const date = toWibDate(m.date);
    raw.push({
      id: `fomc|${date}`,
      date,
      kind: 'fomc',
      marketWide: true,
      href: '#/macro',
      isHeld: false,
      inWatchlist: false,
    });
  }

  for (const m of sources.macro ?? []) {
    const date = toWibDate(m.date);
    const t = m.type.toLowerCase();
    const kind: PersonalEventKind = t === 'fomc' ? 'fomc' : t === 'bi' || t === 'birate' ? 'biRate' : 'macro';
    const id = kind === 'fomc' ? `fomc|${date}` : `${kind}|${m.title ?? t}|${date}`;
    raw.push({
      id,
      date,
      kind,
      marketWide: true,
      title: m.title,
      href: '#/macro',
      isHeld: false,
      inWatchlist: false,
    });
  }

  for (const s of sources.sbn ?? []) {
    if (s.offerStart) {
      const date = toWibDate(s.offerStart);
      raw.push({
        id: `sbnStart|${s.code}|${date}`,
        date,
        kind: 'sbnStart',
        marketWide: true,
        code: s.code,
        href: '#/macro',
        isHeld: false,
        inWatchlist: false,
      });
    }
    if (s.offerEnd) {
      const date = toWibDate(s.offerEnd);
      raw.push({
        id: `sbnEnd|${s.code}|${date}`,
        date,
        kind: 'sbnEnd',
        marketWide: true,
        code: s.code,
        href: '#/macro',
        isHeld: false,
        inWatchlist: false,
      });
    }
  }

  const deduped = new Map<string, PersonalCalendarEvent>();
  for (const item of raw) {
    if (item.date < from || item.date > to) continue;
    if (mine.onlyMine && !item.marketWide && !item.isHeld && !item.inWatchlist) continue;
    const existing = deduped.get(item.id);
    if (!existing) {
      deduped.set(item.id, item);
    } else if (existing.amount === undefined && item.amount !== undefined) {
      deduped.set(item.id, { ...existing, amount: item.amount });
    }
  }

  return [...deduped.values()].sort((a, b) => {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) return byDate;
    if (a.marketWide !== b.marketWide) return a.marketWide ? -1 : 1;
    if (a.isHeld !== b.isHeld) return a.isHeld ? -1 : 1;
    return (a.symbol ?? a.code ?? a.kind).localeCompare(b.symbol ?? b.code ?? b.kind) || a.kind.localeCompare(b.kind);
  });
}

/** Monday of the ISO week containing `isoDate` (YYYY-MM-DD). */
export function weekStartOf(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  return addDays(isoDate, -dow);
}

/** Groups sorted calendar events into Monday–Sunday weeks. */
export function groupByWeek(items: PersonalCalendarEvent[]): CalendarWeekGroup[] {
  const map = new Map<string, CalendarWeekGroup>();
  for (const item of items) {
    const start = weekStartOf(item.date);
    let group = map.get(start);
    if (!group) {
      group = { weekStart: start, weekEnd: addDays(start, 6), items: [] };
      map.set(start, group);
    }
    group.items.push(item);
  }
  return [...map.values()].sort((a, b) => a.weekStart.localeCompare(b.weekStart));
}
