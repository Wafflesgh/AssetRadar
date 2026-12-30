# Task: B6 Personal market calendar

<!-- Task file for Codex, written by Claude (lead). -->

**Status:** done
**Written by:** Claude · **Date:** 2026-12-30

## Goal
One list of upcoming events that matter to the owner: corporate events of watchlist/portfolio stocks, FOMC, BI rate days, macro releases, SBN retail offer periods. A filter "my stocks only" on the existing calendar page.

## Allowed files
- New: `src/utils/personalCalendar.ts`, `src/utils/personalCalendar.test.ts`
- `src/components/IdxCalendarView.tsx` (the `#/calendar` page), `src/i18n/en.ts`, `src/i18n/id.ts`

## Steps
1. `mergeCalendar(sources, mine, today)` (pure): corporate events from `/api/idx/calendar` (ex-dividend, payment, earnings), FOMC meetings from `src/ai/events.ts` (`FOMC_MEETINGS`), macro release `calendar` from `/api/macro/indonesia`, SBN offer windows from `/api/sbn/retail` (offer start/end). Sorted by date, next 60 days, grouped by week (WIB dates).
2. "My stocks only" toggle (default on when the owner has a watchlist or portfolio; saved with a `storage.ts` helper in try/catch). Market-wide events (FOMC, BI, macro, SBN) always stay.
3. Each row: date, type icon, title, and a link to the asset or page it belongs to. A row for a held stock is marked.
4. Reuse existing fetch helpers; one failing source shows "unavailable" for that source only, the rest still render.

## Done when
- [ ] lint, test, build pass; check-i18n = 0
- [ ] Tests: merge + sort + 60-day window; "mine" filter keeps market-wide events; WIB date at 23:30 UTC goes to the next day; duplicate events removed
- [ ] Notes from Codex filled in

## Do not
- Anything in AGENTS.md section 3. No new server endpoint; no push sending in this task.

## Notes from Codex
- **Files changed:**
  - New: `src/utils/personalCalendar.ts`, `src/utils/personalCalendar.test.ts`
  - Edited: `src/components/IdxCalendarView.tsx`, `src/i18n/en.ts`, `src/i18n/id.ts`
- **What was done:**
  - Added pure `personalCalendar.ts` (`toWibDate`, `mergeCalendar`, `groupByWeek`, plus `loadMyStocksOnlyPref`/`saveMyStocksOnlyPref` wrapped in `try/catch`). Merges corporate events (`/api/idx/calendar`), FOMC meetings (`FOMC_MEETINGS` from `src/ai/events.ts`), macro release `calendar` (`/api/macro/indonesia`), and SBN retail offering start/end dates (`/api/sbn/retail`), deduplicated, sorted chronologically, defaulting to the next 60 days in WIB, and grouped by Monday–Sunday weeks.
  - Updated `IdxCalendarView.tsx` to load all three API sources independently (one failing source shows an inline "unavailable" notice for that source only while the others render), added the "My stocks only" toggle (defaults on when the user has a watchlist or portfolio; market-wide FOMC/macro/SBN events always stay), added type icons, "Held" / "Watchlist" badges, and links to each asset or `#/macro`.
  - Added all UI strings to `src/i18n/en.ts` and `src/i18n/id.ts`.
- **Checks:** `npm run lint` PASS · `npm test` PASS · `npm run build` PASS · `node scripts/check-i18n.mjs` PASS (`0 untranslated text(s) found`).
- **Notes for Claude:** `src/utils/storage.ts` was not in Allowed files (and protected by AGENTS.md §3), so the try/catch localStorage helper (`assetradar_cal_mine_v1`) was placed in `src/utils/personalCalendar.ts` rather than editing `src/utils/storage.ts`.

## Review (Claude)
Pass (Claude, 2026-12-30). The toggle's localStorage helper lives in personalCalendar.ts (storage.ts was not allowed) and is wrapped in try/catch.
