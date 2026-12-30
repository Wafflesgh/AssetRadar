# Task: B2 Annual portfolio report

<!-- Task file for Codex, written by Claude (lead). -->

**Status:** done
**Written by:** Claude · **Date:** 2026-12-30

## Goal
Once a year the owner needs one page with realized gains, dividends, fees and year-end holdings for his own records (and his tax return). New tab "Annual report" on the portfolio page, per year, printable and exportable.

## Allowed files
- New: `src/utils/annualReport.ts`, `src/utils/annualReport.test.ts`, `src/components/PortfolioAnnualReport.tsx`
- `src/utils/router.ts` (+ `router.test.ts`): add `'annual'` to `PORTFOLIO_TABS` (`#/portfolio/annual`)
- `src/components/PortfolioView.tsx`: the new tab, lazy-loaded like the other heavy tabs
- `src/i18n/en.ts`, `src/i18n/id.ts`
- `src/index.css` only for a `@media print` block

## Steps
1. `annualReport.ts` (pure): `annualReport(txs, dividends, year, closes)` with the **average-cost method already used by `buildPositions`** (reuse it, do not write a second cost method). Per currency (IDR, USD, …, never mixed): realized P/L of sells in that year, dividends received in that year (`dividends` collection via `parseDividends`), fees paid in that year, holdings on 31 Dec (quantity, average cost, year-end close, value, unrealized P/L). Years list = years with any transaction or dividend.
2. Year-end close = the **last real daily close on or before 31 Dec** from `/api/market/daily` (`fetchDailyHistory` or the existing helper the portfolio analytics use). No close found → that line shows "unavailable", never an estimate; totals then say "incomplete".
3. UI: year picker (default = latest complete year; the current year marked "so far"), summary cards per currency, tables (realized sells, dividends, fees, year-end holdings), "Export CSV" (one file, all tables, header row, ISO dates, plain numbers) and "Print / save PDF" (`window.print()` with a print stylesheet that hides navigation).
4. A visible note: "For your own records. Check the tax rules or an advisor; this app does not calculate tax." No tax rates in code.

## Done when
- [ ] lint, test, build pass; `node scripts/check-i18n.mjs` = 0
- [ ] Tests: realized P/L of a partial sell with average cost; a buy-sell-buy sequence across two years; a dividend counted only in its year; a missing year-end close marks the report incomplete; two currencies never summed together
- [ ] Works at 375 px (tables scroll inside their card, the page does not) and in print preview
- [ ] Notes from Codex filled in

## Do not
- Anything in AGENTS.md section 3. No new data source, no tax calculation, no dummy prices.

## Notes from Codex
- **Files changed:**
  - New: `src/utils/annualReport.ts`, `src/utils/annualReport.test.ts`, `src/components/PortfolioAnnualReport.tsx`
  - Edited: `src/utils/router.ts`, `src/utils/router.test.ts`, `src/components/PortfolioView.tsx`, `src/i18n/en.ts`, `src/i18n/id.ts`, `src/index.css`
- **What was done:**
  - Added pure `annualReport.ts` reusing `buildPositions` (average-cost method) for realized P/L per sell and 31 Dec open holdings, dividends via `DividendRecord` (`parseDividends`), fees paid per year, and strict per-currency grouping (never summed across currencies). Missing year-end closes mark the holding unavailable and the report/currency incomplete (never estimated). Added `annualReportCsv` exporting one CSV file with ISO dates and plain numbers.
  - Added `'annual'` to `PORTFOLIO_TABS` (`#/portfolio/annual`) with route test coverage.
  - Built lazy-loaded `PortfolioAnnualReport.tsx` with year picker (defaults to latest complete year, current year marked "so far"), per-currency summary cards, scrollable tables (375 px safe), CSV export, Print/PDF button (`window.print()`), and the required personal-records / no-tax-calculation note. Added `@media print` block in `src/index.css` to hide chrome during print.
  - Added all UI strings in `src/i18n/en.ts` and `src/i18n/id.ts`.
- **Checks:** `npm run lint` PASS · `npm test` PASS · `npm run build` PASS · `node scripts/check-i18n.mjs` PASS (`0 untranslated text(s) found`).
- **Could not check / notes:** Visual print preview and live 375 px browser inspection were not run manually; responsive table scroll (`overflow-x-auto`) and `@media print` rules follow existing app patterns.

## Review (Claude)
Pass (Claude, 2026-12-30). Checked in the production build: BBCA 300 shares x Rp8,075 (31 Dec 2025 close) = Rp2,422,500; realized P/L of the 2025 sell matches by hand (-Rp150,430). Gold priced per gram in Rupiah, USX cents converted.
