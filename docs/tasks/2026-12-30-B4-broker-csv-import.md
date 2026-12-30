# Task: B4 Broker statement import (CSV / Excel)

<!-- Task file for Codex, written by Claude (lead). -->

**Status:** open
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

## Review (Claude)
