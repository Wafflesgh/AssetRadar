# Task: B4 Broker statement import (CSV / Excel)

<!-- Task file for Codex, written by Claude (lead). -->

**Status:** done
**Written by:** Claude · **Date:** 2026-12-30

## Goal
Import a trade history file exported from any broker into the portfolio, instead of typing every trade. Generic column mapping, preview, duplicate detection, undo.

## Allowed files
- New: `src/utils/brokerImport.ts`, `src/utils/brokerImport.test.ts`, `src/components/BrokerImportDialog.tsx`
- `src/components/PortfolioView.tsx` (an "Import from broker file" button on the positions tab)
- `src/utils/xlsxSheet.ts` only to reuse it for .xlsx in the browser (read-only use preferred)
- `src/i18n/en.ts`, `src/i18n/id.ts`

## Steps
1. Read .csv (comma or semicolon, quoted fields, BOM) and .xlsx (via the existing `xlsxSheet.ts`). Size limit 5 MB, 5,000 rows.
2. Mapping step: the owner picks which column is date, code/symbol, side (buy/sell), quantity, price, fee (optional). Remember the last mapping per header signature (storage helper, try/catch). Parse Indonesian and English number formats (1.234,5 and 1,234.5) and dates (DD/MM/YYYY, YYYY-MM-DD, DD-MMM-YYYY). Quantity in lots → a "quantity is in lots (×100)" checkbox for IDX.
3. Symbols: match to app assets (IDX code → `<CODE>.JK`, then `searchAssets`/universe). Unknown symbols are listed and skipped.
4. Preview table: every row with status OK / duplicate (same symbol, date, side, quantity, price as an existing transaction) / error (reason). Validate each row with the existing `validateTx`. Import adds only OK rows.
5. Undo: before writing, keep the previous transaction list; a "Undo import" button restores it for this session. Writes go through the normal portfolio save (so sync works).

## Done when
- [ ] lint, test, build pass; check-i18n = 0
- [ ] Tests: semicolon CSV with Indonesian numbers; quoted field with a comma; lots ×100; duplicate detection; unknown symbol skipped; bad date reported with row number; undo restores the exact old list
- [ ] Notes from Codex filled in

## Do not
- Anything in AGENTS.md section 3. No upload to the server; the file stays in the browser. No broker-specific presets yet.

## Notes from Codex
- **Files changed:**
  - New: `src/utils/brokerImport.ts`, `src/utils/brokerImport.test.ts`, `src/components/BrokerImportDialog.tsx`
  - Edited: `src/components/PortfolioView.tsx`, `src/i18n/en.ts`, `src/i18n/id.ts`
  - `src/utils/xlsxSheet.ts`: reused read-only (not modified).
- **What was done:**
  - Added pure client-side `brokerImport.ts`: parses `.csv` (UTF-8 BOM, comma or semicolon auto-detected, RFC 4180 quoted fields) and `.xlsx` (browser zip central-directory reader + Web `DecompressionStream('deflate-raw')` feeding `sheetPaths`/`parseSharedStrings`/`parseSheetRows` from `xlsxSheet.ts`), enforcing 5 MB and 5,000-row limits with zero server upload.
  - Added Indonesian & English number parsing (`1.234,5` / `1,234.5`), multi-format date parsing (`YYYY-MM-DD`, `DD/MM/YYYY`, `DD-MMM-YYYY` EN/ID, Excel serial dates), IDX lot multiplier (`×100`), asset symbol matching (`<CODE>.JK` + universe/search), header-signature column mapping persistence (`try/catch` localStorage), duplicate detection against existing transactions, chronological validation via existing `validateTx`, and `applyBrokerImport` undo snapshot helper.
  - Added `BrokerImportDialog.tsx` and wired the "Import from broker file" button plus session-scoped "Undo import" button into `PortfolioView.tsx`, saving via the normal `persist` (`savePortfolioTxs` → sync).
  - Added all UI strings (`broker.*`) to `src/i18n/en.ts` and `src/i18n/id.ts`.
- **Checks:** `npm run lint` PASS · `npm test` PASS (471/471) · `npm run build` PASS · `node scripts/check-i18n.mjs` PASS (`0 untranslated text(s) found`).
- **Could not check / notes:** Real broker `.xlsx` files were not tested in a browser; `.xlsx` parsing uses the exact same zip central-directory logic as `server/xlsx.ts` with standard `DecompressionStream('deflate-raw')`.

## Review (Claude)
Fixed by Claude: parseBrokerNumber read Indonesian '1.500' as 1.5. A single dot followed by exactly 3 digits (integer part 1-3 digits, not 0) is now a thousands separator, like the comma rule; tests added ('1.500' = 1500, '1.50' = 1.5, '0.125' = 0.125, '9.500,5' = 9500.5). Still to try with a real broker .xlsx file.
