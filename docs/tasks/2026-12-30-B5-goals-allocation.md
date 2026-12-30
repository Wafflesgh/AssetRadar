# Task: B5 Goals and target allocation

<!-- Task file for Codex, written by Claude (lead). -->

**Status:** open
**Written by:** Claude · **Date:** 2026-12-30

## Goal
"Am I on track, and is my mix drifting?" Savings goals (name, amount, date) with progress from the live portfolio value, and a target mix per asset class with the drift and a plain arithmetic "how much per class to get back to target". No return projection, no specific-asset advice.

## Allowed files
- New: `src/utils/goals.ts`, `src/utils/goals.test.ts`, `src/components/PortfolioGoals.tsx`
- `src/utils/sync.ts` (+ `sync.test.ts`): new synced collection `goals` (add to `SYNC_COLLECTIONS` and `COLLECTION_LABELS`)
- `src/utils/storage.ts`: load/save wrapped in `tracked('goals', …)` exactly like the other synced collections
- `src/utils/dataExport.ts` (+ test): include `goals` in export/import with validation
- `src/utils/router.ts` (+ test): `'goals'` in `PORTFOLIO_TABS`; `src/components/PortfolioView.tsx`
- `src/i18n/en.ts`, `src/i18n/id.ts`

## Steps
1. Goal = {id, name, amountIdr, targetDate, linked: 'all' | asset class list}. Progress = current value of the linked holdings ÷ amount, plus "needed per month to reach it by the date if you add money" = (amount − value) ÷ months left (simple arithmetic, no growth assumption; say so in the UI).
2. Target mix per asset class (`assetClassOf`: stocks, crypto, gold, other), must sum to 100% (same rule as the Risk Profile sliders). Default suggestion = the Risk Profile result allocation if one is saved, clearly labelled as coming from the questionnaire.
3. Drift table: current %, target %, difference, and "to rebalance by adding money only: add Rp X to class Y" (arithmetic). Never names a specific asset to buy or sell.
4. Disclaimer visible.

## Done when
- [ ] lint, test, build pass; check-i18n = 0
- [ ] Tests: progress and monthly amount; past target date; targets not summing to 100 rejected; add-only rebalance arithmetic; sync merge of `goals` (newest wins, delete = null) like other collections; export/import round-trip
- [ ] Notes from Codex filled in

## Do not
- Anything in AGENTS.md section 3. No server change. No return projection, no buy/sell wording.

## Notes from Codex

## Review (Claude)
