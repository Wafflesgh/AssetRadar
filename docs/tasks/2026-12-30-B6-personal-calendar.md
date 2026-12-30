# Task: B6 Personal market calendar

<!-- Task file for Codex, written by Claude (lead). -->

**Status:** open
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

## Review (Claude)
