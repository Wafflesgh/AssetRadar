# Task: B3 Earnings reaction history

<!-- Task file for Codex, written by Claude (lead). -->

**Status:** done
**Written by:** Claude · **Date:** 2026-12-30

## Goal
"How does this stock usually move around its financial report?" For each past report date: move from the close before the report to +1 and +5 sessions; median and spread. Panel in Stock Story.

## Allowed files
- New: `src/utils/earningsReaction.ts`, `src/utils/earningsReaction.test.ts`
- `src/components/StockStoryView.tsx` (new panel), `src/i18n/en.ts`, `src/i18n/id.ts`
- `server.ts` ONLY if the statements endpoint does not already send the SEC filing date: then add the existing `firstFiled`/`filed` per quarter to the `/api/fundamentals/statements` response (no new fetch). Keep CRLF line endings in server.ts (edit with the Edit tool, never sed).

## Steps
1. Report dates: US stocks = SEC filing dates of quarterly/annual reports already parsed in `src/utils/statements.ts` (`filed` / `firstFiled`). IDX stocks: use only dates the app already has (past `earnings` events if `/api/idx/calendar?symbol=` returns any). First check what really exists and write it in the notes. If there are none for IDX, the panel says "report dates not available for this market" — do not add a new source.
2. `earningsReaction(dates, bars)` (pure): base = last close before the report date (a report after the close counts from that day's close; state the rule in a comment), +1 and +5 session returns, also the same for the IHSG/S&P 500 to show the move relative to the market when that index history is available.
3. Panel: table of the last up to 12 reports (date, +1, +5, vs market), median, share of reports with a rise, "based on N reports". Fewer than 4 reports → show the table but no median.
4. Wording: past reactions, not a prediction; disclaimer.

## Done when
- [ ] lint, test, build pass; check-i18n = 0
- [ ] Tests: report on a weekend/holiday uses the next session; +5 beyond the last bar is left out; median with an even count; fewer than 4 → no median
- [ ] Notes from Codex: which date source was used per market and how many reports a sample US and IDX stock has

## Do not
- Anything in AGENTS.md section 3. No scraping, no new external source.

## Notes from Codex
- **Files changed:**
  - New: `src/utils/earningsReaction.ts`, `src/utils/earningsReaction.test.ts`
  - Edited: `src/components/StockStoryView.tsx`, `src/i18n/en.ts`, `src/i18n/id.ts`
  - `server.ts`: **Not modified** — verified that `buildStatementRows` in `src/utils/statements.ts` already spreads `PeriodValues` including `filed` (earliest SEC filing date `firstFiled`) in `/api/fundamentals/statements?period=quarterly` (`STATEMENT_LIMITS.quarterly = 20` quarters).
- **Date sources verified per market:**
  - **US stocks (SEC CIK in `secCik.ts`):** Uses `filed` dates from `/api/fundamentals/statements?period=quarterly` (up to 20 quarters returned by server, last 12 shown in the table).
  - **IDX & Global stocks:** Yahoo `parseYahooStatements` does not provide filing dates (`filed` is always `undefined`), and `/api/idx/calendar?symbol=` (`parseCalendarEvents`) only returns at most 1 `earnings` event from Yahoo `calendarEvents` (typically upcoming/future; `parseChartEvents` only parses dividends and splits). Past `earnings` calendar events are included if present; otherwise the panel displays "Report dates are not available for this market."
  - *Sample count note:* Did not query external/live endpoints (code-only session); by code inspection a US SEC-covered stock (e.g. `AAPL`) provides up to 20 quarterly `filed` dates (capped to 12 in the panel), while an IDX stock (e.g. `BBCA.JK`) typically has 0 past report dates from the existing sources.
- **What was done:**
  - Added pure `earningsReaction.ts` (`earningsReaction`, `extractReportDates`, `median`) measuring +1 and +5 trading-session moves from the last close before the report date (documented session rule; weekend/holiday reports map to the next session; +5 beyond last bar omitted as `null`; excess return vs `^GSPC` or `^JKSE`; median and spread only shown when `>= 4` reports).
  - Added the Earnings Reaction History panel to `StockStoryView.tsx` with table of up to 12 reports, median/spread/rise-share chips, and past-reactions-not-prediction wording alongside Stock Story's disclaimer.
  - Added all UI strings to `src/i18n/en.ts` and `src/i18n/id.ts`.
- **Checks:** `npm run lint` PASS · `npm test` PASS · `npm run build` PASS · `node scripts/check-i18n.mjs` PASS (`0 untranslated text(s) found`).

## Review (Claude)
Pass with one wording fix (Claude): US dates are SEC 10-Q/10-K filing dates, often days after the earnings announcement; story.earn.note (en + id) now says so. IDX shows 'not available' as specified.
