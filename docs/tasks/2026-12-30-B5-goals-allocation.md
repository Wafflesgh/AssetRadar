# Task: B5 Goals and target allocation

<!-- Task file for Codex, written by Claude (lead). -->

**Status:** done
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
- **Files changed:**
  - New: `src/utils/goals.ts`, `src/utils/goals.test.ts`, `src/components/PortfolioGoals.tsx`
  - Edited: `src/utils/sync.ts`, `src/utils/sync.test.ts`, `src/utils/storage.ts`, `src/utils/dataExport.ts`, `src/utils/dataExport.test.ts`, `src/utils/router.ts`, `src/utils/router.test.ts`, `src/components/PortfolioView.tsx`, `src/i18n/en.ts`, `src/i18n/id.ts`
- **What was done:**
  - Added pure `goals.ts` with savings goal validation & progress (simple arithmetic `(amount - value) / monthsLeft` with 0% growth assumption, handling reached and past-due dates), 4-class target mix validation (must sum to 100%, mapping saved Risk Profile allocations via `targetMixFromRiskProfile`), drift calculation, add-only rebalance arithmetic by asset class (`computeAllocationDrift`, never naming specific assets), and `parseGoalsItems`/`serializeGoalsItems`.
  - Registered new synced collection `goals` across `sync.ts` (`SYNC_COLLECTIONS`, `COLLECTION_LABELS`), `storage.ts` (`STORAGE_KEYS.GOALS`, `listAdapter`, `getGoalsRaw`, `saveGoals` wrapped in `tracked('goals', ...)`), and `dataExport.ts` (validated export/import round-trip). Added tests in `goals.test.ts`, `sync.test.ts`, and `dataExport.test.ts`.
  - Added `'goals'` to `PORTFOLIO_TABS` (`#/portfolio/goals`) next to `'annual'` and `'stress'`, with lazy-loaded `PortfolioGoals.tsx` showing goals, target-mix editor, Risk Profile suggestion label, drift + add-only rebalance table, and visible disclaimer.
  - Added all UI strings (`pft.goals`, `sync.col.goals`, `export.col.goals`, `goals.*`) to `src/i18n/en.ts` and `src/i18n/id.ts`.
- **Checks:** `npm run lint` PASS · `npm test` PASS · `npm run build` PASS · `node scripts/check-i18n.mjs` PASS (`0 untranslated text(s) found`).

## Review (Claude)
Pass (Claude, 2026-12-30). Sync collection added the same way as the others (listAdapter + tracked). Add-only rebalance checked by hand: Rp22.1 jt brings stocks from 100% back to 60%.
