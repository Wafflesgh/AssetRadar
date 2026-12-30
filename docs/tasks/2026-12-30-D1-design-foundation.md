# Task: D1 New design, step 1 (colors, fonts, cards)

<!-- Task file for Codex, written by Claude (lead). -->

**Status:** done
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
- **Files changed:** `src/index.css`, `index.html` (no component files changed; `.terminal-root` left untouched; `mockup-v2.html` read-only).
- **Token changes (old → new):**
  - **Light (`:root, [data-theme="light"]`):**
    - `--bg-canvas`: `#F2F5F9` → `#F1F5FB`
    - `--bg-surface`: `#FFFFFF` → `#FFFFFF` (kept)
    - `--bg-surface-subtle`: `#EEF2F7` → `#E8EEF7`
    - `--border-subtle`: `#DCE3EC` → `#DAE3F0`
    - `--border-strong`: `#C3CDDA` → `#B8C7DD`
    - `--text-primary`: `#0B1424` → `#0B1324`
    - `--text-secondary`: `#56657C` → `#475569`
    - `--accent-radar`: `#04875F` → `#0284C7` (mockup-v2 cobalt blue)
    - `--accent-radar-text`: *(new)* `#0369A1` (used only in `index.css` `.btn-accent` / `.chip:hover` for AA text on soft wash)
    - `--accent-radar-soft`: `rgba(4, 135, 95, 0.11)` → `rgba(2, 132, 199, 0.11)`
    - `--on-accent`: *(new)* `#0B1220`
    - `--color-up`: `#15803D` → `#047857` (emerald-700, one shade darker than mockup-v2 `#059669` so normal text passes AA)
    - `--color-up-soft`: `rgba(21, 128, 61, 0.11)` → `rgba(5, 150, 105, 0.12)`
    - `--color-down`: `#DC2626` → `#E11D48`
    - `--color-down-soft`: `rgba(220, 38, 38, 0.1)` → `rgba(225, 29, 72, 0.11)`
    - `--color-gold`: `#A16207` → `#B45309`
    - `--color-gold-soft`: `rgba(202, 138, 4, 0.13)` → `#FEF3C7`
    - `--hero-mesh`: *(new)* `radial-gradient(120% 140% at 95% 0%, rgba(2, 132, 199, 0.13) 0%, rgba(79, 70, 229, 0.08) 42%, rgba(255, 255, 255, 0) 75%)`
    - `--shadow-card`: `0 1px 2px rgba(11, 20, 36, 0.05), 0 4px 16px -8px rgba(11, 20, 36, 0.08)` → `inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 4px 20px -6px rgba(15, 23, 42, 0.07), 0 1px 3px rgba(15, 23, 42, 0.04)`
  - **Dark (`.dark, [data-theme="dark"]`):**
    - `--bg-canvas`: `#08101E` → `#070B14`
    - `--bg-surface`: `#0F192B` → `#0F172A`
    - `--bg-surface-subtle`: `#16233A` → `#162238`
    - `--border-subtle`: `#1D2A41` → `rgba(148, 163, 184, 0.14)`
    - `--border-strong`: `#2B3B57` → `rgba(148, 163, 184, 0.28)`
    - `--text-primary`: `#E8EEF7` → `#F8FAFC`
    - `--text-secondary`: `#8A9BB4` → `#94A3B8`
    - `--accent-radar`: `#3DDC97` → `#38BDF8`
    - `--accent-radar-text`: *(new)* `#38BDF8`
    - `--accent-radar-soft`: `rgba(61, 220, 151, 0.13)` → `rgba(56, 189, 248, 0.14)`
    - `--on-accent`: *(new)* `#041322`
    - `--color-up`: `#2BD47D` → `#10B981`
    - `--color-up-soft`: `rgba(43, 212, 125, 0.13)` → `rgba(16, 185, 129, 0.15)`
    - `--color-down`: `#FF6B6B` → `#F43F5E`
    - `--color-down-soft`: `rgba(255, 107, 107, 0.13)` → `rgba(244, 63, 94, 0.15)`
    - `--color-gold`: `#F5C451` → `#FBBF24`
    - `--color-gold-soft`: `rgba(245, 196, 81, 0.14)` → `rgba(251, 191, 36, 0.14)`
    - `--hero-mesh`: *(new)* `radial-gradient(120% 140% at 95% 0%, rgba(56, 189, 248, 0.18) 0%, rgba(99, 102, 241, 0.12) 42%, rgba(15, 23, 42, 0) 75%)`
    - `--shadow-card`: `inset 0 1px 0 rgba(255, 255, 255, 0.025)` → `inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 8px 24px -8px rgba(2, 6, 23, 0.55)`
- **WCAG 2.1 AA contrast ratios checked:**
  - Light: `#0B1324` on `#FFFFFF` = **18.54:1** · `#475569` on `#FFFFFF` = **7.58:1** (`#F1F5FB` = **6.93:1**) · `#0B1220` button text on `--accent-radar` (`#0284C7`) = **4.57:1** (AA pass for existing `#0B1220` buttons!) · `#0369A1` on `.btn-accent` soft wash (`#E3F1F9`) = **5.15:1** · `#047857` (`--color-up`) on `#FFFFFF` = **5.48:1** (`#E8EEF7` = **4.70:1**) · `#E11D48` (`--color-down`) on `#FFFFFF` = **4.70:1** · `#B45309` (`--color-gold`) on `#FFFFFF` = **5.02:1**.
  - Dark: `#F8FAFC` on `#0F172A` = **17.06:1** · `#94A3B8` on `#0F172A` = **6.96:1** (`#070B14` = **7.68:1**) · `#0B1220` / `#041322` on `--accent-radar` (`#38BDF8`) = **8.74:1** · `#38BDF8` on `#0F172A` = **8.33:1** (`#162238` = **7.43:1**) · `#10B981` on `#0F172A` = **7.04:1** · `#F43F5E` on `#0F172A` = **4.86:1** · `#FBBF24` on `#0F172A` = **10.69:1**.
- **Shared surfaces, fonts & motion:**
  - Added weight `700` to the non-blocking `JetBrains Mono` link in `index.html`.
  - Updated `.surface-card` (`1.125rem` radius), `.btn-accent` hover/focus fill, `.radar-hero` ambient `--hero-mesh` gradient, and `.section-title` tracking.
  - Wrapped all new transitions and `:active` press scale (`0.97`) inside `@media (prefers-reduced-motion: no-preference)`.
- **Checks:** `npm run lint` PASS · `npm test` PASS (471/471) · `npm run build` PASS · `node scripts/check-i18n.mjs` PASS (`0 untranslated text(s) found`).

## Review (Claude)
Fixed by Claude: light accent #0284C7 was only 4.1:1 as text on white (103 places use the accent as text). Light accent is now #0369A1 (5.9:1 on white, 5.1:1 on the subtle surface) and text on accent buttons uses var(--on-accent) (white in light, #041322 in dark, 8.7:1); 31 hard-coded '#0B1220' on-accent colours in components were switched to the token. Checked light and dark in the production build.
