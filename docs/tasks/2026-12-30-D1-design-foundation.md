# Task: D1 New design, step 1 (colors, fonts, cards)

<!-- Task file for Codex, written by Claude (lead). -->

**Status:** open
**Written by:** Claude · **Date:** 2026-12-30

## Goal
The owner approved the direction of `docs/antigravity/design/mockup-v2.html` (modern, livelier). Step 1 changes only the look shared by every page — color tokens, fonts, cards, buttons, focus and motion — so all pages change at once. Menu structure and new interactions come in later tasks.

## Allowed files
- `src/index.css` (tokens on `:root`/`[data-theme]`, shared classes `.surface-card`, `.btn-accent`, `.skeleton`, `.radar-hero`, `.breadth-bar`, `.terminal-root` stays as it is)
- `index.html` (font links only; keep non-blocking loading)
- `docs/antigravity/design/mockup-v2.html` (read only, the reference)

## Steps
1. Read mockup-v2.html and its README "v2 changes". Copy its palette into the existing token names (`--bg-canvas`, `--bg-surface`, `--bg-surface-subtle`, `--border-subtle`, `--border-strong`, `--accent-radar`, `--color-up`, `--color-down`, `--color-gold`, `--shadow-card`, text tokens) for light and dark. Do not rename tokens; components use them.
2. Fonts: keep Plus Jakarta Sans + JetBrains Mono (the mockup uses them); adjust weights/sizes only via CSS.
3. Cards and buttons: radius, border, shadow, hover/press states and the subtle gradient on hero cards as in the mockup — through the shared classes and the `.rounded-xl.border` rule, not per component.
4. Contrast: text on `--accent-radar` buttons must reach WCAG AA in both themes (audit item 14: many buttons use `#0B1220` text on the accent; pick an accent where that passes, or add a `--on-accent` token and use it only in index.css rules).
5. Motion: any new transition sits inside `@media (prefers-reduced-motion: no-preference)`.

## Done when
- [ ] lint, test, build pass; check-i18n = 0
- [ ] Notes from Codex list every token old → new value, and the AA contrast ratios checked
- [ ] No component file changed

## Do not
- Anything in AGENTS.md section 3. No component edits, no new libraries, no menu changes.

## Notes from Codex

## Review (Claude)
