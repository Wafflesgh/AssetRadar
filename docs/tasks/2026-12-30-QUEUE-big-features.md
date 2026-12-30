# Task queue — Big features B1–B6 + design step 1 (30 Dec 2026; Codex builds, Claude reviews)

Run in order, one after another. Each task: fill "Notes from Codex", run lint/test/build/check-i18n, then go on. Stop at the first failing check or when a file outside a task's allowed list is needed. Never commit.

| # | File | Codex level | Note |
|---|---|---|---|
| 1 | `2026-12-30-B2-annual-report.md` | Medium | portfolio tab, year-end report |
| 2 | `2026-12-30-B1-stress-test.md` | High | portfolio tab, crisis replay |
| 3 | `2026-12-30-B3-earnings-reaction.md` | Medium | Stock Story panel; check date sources first |
| 4 | `2026-12-30-B6-personal-calendar.md` | Medium | `#/calendar` "my stocks" |
| 5 | `2026-12-30-B5-goals-allocation.md` | High | new synced collection `goals` |
| 6 | `2026-12-30-B4-broker-csv-import.md` | High | parser + preview + undo |
| 7 | `2026-12-30-D1-design-foundation.md` | Medium | CSS tokens only, last |

Tasks 1, 2 and 5 all add a tab to `PORTFOLIO_TABS`/`PortfolioView.tsx`: add yours next to the earlier ones, never remove theirs.
