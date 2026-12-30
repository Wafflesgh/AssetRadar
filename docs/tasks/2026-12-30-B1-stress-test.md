# Task: B1 Portfolio stress test (crisis replay)

<!-- Task file for Codex, written by Claude (lead). -->

**Status:** open
**Written by:** Claude · **Date:** 2026-12-30

## Goal
"What would my current holdings have done in a past crash?" Replay today's portfolio through real past episodes using each asset's own daily history. Information only.

## Allowed files
- New: `src/utils/stressTest.ts`, `src/utils/stressTest.test.ts`, `src/components/PortfolioStressTest.tsx`
- `src/utils/router.ts` (+ test): add `'stress'` to `PORTFOLIO_TABS`
- `src/components/PortfolioView.tsx` (lazy tab), `src/i18n/en.ts`, `src/i18n/id.ts`

## Steps
1. Episodes (fixed list in `stressTest.ts`, start/end dates): 2008 global financial crisis (2008-05-19 → 2009-03-09), 2013 taper tantrum (2013-05-20 → 2013-08-27), 2015 China devaluation (2015-08-10 → 2015-09-29), 2018 rupiah slide (2018-01-29 → 2018-10-31), 2020 COVID crash (2020-02-19 → 2020-03-23), 2022 rate hikes (2022-01-03 → 2022-10-12). Each with a one-line i18n description.
2. Weights = today's live portfolio value per holding in Rupiah (`buildPositions` + `valuePosition` + `idrPerUnit`). For each episode and holding: return from the last close on/before start to the close on/before end, from `/api/market/daily` (full history); dollar assets converted with USD/IDR daily history the same way Compare does in Rupiah (`compare.ts`).
3. Per episode: portfolio return over the episode, deepest drop inside it (daily path of the weighted basket), days to the bottom, days to recover to the start value after the episode (or "not recovered within 2 years"), the holding that hurt most.
4. A holding without history covering the episode is listed as "not covered" and left out; the episode shows the covered share of today's value (e.g. "covers 72% of your portfolio"). Never estimate missing history.
5. A visible caution: today's holdings in old markets (survivorship); not a forecast. Disclaimer "Information and education only, not investment advice".

## Done when
- [ ] lint, test, build pass; check-i18n = 0
- [ ] Tests: weighted return of two holdings; a holding starting after the episode is "not covered" and the covered share is right; recovery days; USD holding converted with the IDR rate of each day
- [ ] Fetches each symbol's history once (cache in the component), not once per episode
- [ ] Notes from Codex filled in

## Do not
- Anything in AGENTS.md section 3. No server change, no new data source, no projection of future returns.

## Notes from Codex

## Review (Claude)
