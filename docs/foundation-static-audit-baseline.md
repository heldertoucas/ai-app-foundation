# Foundation Static Audit Baseline

- **Branch**: `auto/rui/foundation-static-and-e2e-a11y`
- **Base SHA**: `faefd52aefbc52a79c441345d6943af92e19e0d7`
- **Command**: `node scripts/audit/static-audit.mjs . /tmp/static-baseline.json`
- **Environment**: Pure Node.js (`v26.15.0`) stdlib static inspection only (no Chromium / Playwright).

> **Note**: `scripts/audit/render-audit.cjs` (Chromium) and `scripts/audit/grade.mjs` were intentionally **not** executed in this environment. This document records the static audit baseline only and does not claim a runtime or visual grade (such as "Grade A").

---

## 1. Summary Totals & Checked Areas

| Area | Scope | Key Totals |
| :--- | :--- | :--- |
| **Design Tokens** | `app/globals.css` vs `public/html/core/tokens.css` | `:root`: 76 React, 70 HTML, 68 common, **0 different**; `.dark`: 75 React, 67 HTML, 67 common, **0 different** |
| **CSS Class Definitions** | `du-components.css`, `shadcn-html.all.css`, `tokens.css` | **231** defined `ui-*` / `du-*` classes across **44** families (top: `du-bento` 69, `du-sheet` 25, `du-status` 8, `du-gauge` 8, `du-bento12` 8) |
| **HTML Pages** | Tracked kits, blueprints mockups, and catalog | **11** HTML files (`4,636` total lines) |
| **React Components & Routes** | `components/**/*.tsx`, `app/**/*.tsx` (non-test) | **112** `.tsx` files (`16,507` lines) across **9** layers; **75** `'use client'` files; **18** tested; **74** in component registry |
| **Test Files** | Tracked `*.test.ts` / `*.test.tsx` | **14** test files |
| **Modules & Recipes** | `public/html/modules/*`, `recipes/*` | **4** HTML modules (`1,492` code lines), **4** React recipes |
| **Core HTML Runtime** | `public/html/core/du-runtime.js` | **285** lines, **0** `innerHTML`, **6** `window.du*` globals, **12** `data-du-*` attributes, **4** keyboard shortcut checks |
| **Vocabulary** | Docs & UI term frequency | **12** tracked terms (`blueprint`, `template`, `vertical`, `recipe`, `kit`, `mockup`, `starter`, `module`, `scaffold`, `cockpit`, `modelo`, `receita`) |

---

## 2. Clean Checks (Zero Issues Reported)

- **Token value mismatches**: `0` different values among common tokens in `:root` (68) and `.dark` (67).
- **React architecture & naming**:
  - `0` layer import violations across all 112 React files.
  - `0` non-kebab-case filenames (excluding Next.js `page.tsx` / `layout.tsx`).
  - `0` unassigned/bad ports in React files.
  - `0` `lucide-react` imports (Phosphor Icons standardized).
  - `0` raw `<img>` tags in React files.
  - `0` arbitrary color classes (`arbColor`).
- **HTML & Runtime safety**:
  - `0` `.innerHTML` assignments across all 11 HTML files, 4 HTML modules, and `du-runtime.js`.
  - `0` inline `style=""` attributes across all 11 HTML files.

---

## 3. Warnings, Offenders & Gaps

### Design Token Parity
- **`:root`**: `8` React-only tokens; `2` HTML-only tokens (`--font-sans`, `--font-mono`).
- **`.dark`**: `8` React-only tokens; `0` HTML-only tokens.

### HTML Pages (`11` files)

| File | Lines | Handlers | Emoji | Literal Colors | Core (`T/C/V/R`) | Token Copies | Undefined Classes | Bad Ports | External Assets |
| :--- | ---: | ---: | ---: | ---: | :---: | ---: | ---: | :--- | :--- |
| `public/blueprints/cockpit/mockups/mission-control.html` | 410 | 14 | 7 | 0 | `0000` | 0 | 0 | `3002` | `cdn.tailwindcss.com`, `fonts.googleapis.com`, `fonts.gstatic.com` |
| `public/blueprints/dashboard/mockups/clean.html` | 582 | 20 | 0 | 0 | `0000` | 0 | 0 | `3000, 5173, 8000` | `cdn.tailwindcss.com` |
| `public/blueprints/dashboard/mockups/reference.html` | 221 | 0 | 7 | 0 | `1111` | 0 | 15 | `-` | `-` |
| `public/html/index.html` | 216 | 0 | 0 | 22 | `1111` | 0 | 0 | `-` | `-` |
| `public/html/kits/avaliacao/index.html` | 233 | 0 | 0 | 21 | `1111` | 0 | 0 | `-` | `-` |
| `public/html/kits/bento-operations/index.html` | 710 | 0 | 0 | 0 | `1111` | 0 | 0 | `-` | `-` |
| `public/html/kits/cockpit-starter/index.html` | 225 | 0 | 0 | 1 | `1111` | 0 | 0 | `-` | `-` |
| `public/html/kits/dashboard-starter/index.html` | 345 | 0 | 0 | 0 | `1111` | 0 | 0 | `-` | `-` |
| `public/html/kits/futuro-digital/galeria.html` | 356 | 0 | 0 | 5 | `1111` | 5 | 0 | `-` | `-` |
| `public/html/kits/futuro-digital/index.html` | 278 | 0 | 0 | 4 | `1111` | 5 | 0 | `-` | `-` |
| `public/html/kits/mission-control/index.html` | 1060 | 0 | 0 | 12 | `1111` | 0 | 0 | `-` | `-` |

Key HTML warnings:
- **Legacy mockups without core (`0000`)**: `mission-control.html` (cockpit mockup) and `clean.html` (dashboard mockup) use external Tailwind CDN, inline `on*` event handlers (`14` and `20`), and unassigned ports (`3002`; `3000, 5173, 8000`).
- **Undefined classes**: `reference.html` references `15` undefined `du-*`/`ui-*` classes (`du-app-main`, `du-content-container`, `du-dialog*`, `du-stat-*`, `du-topbar*`, `ui-badge-success`, `ui-kbd`, `ui-label`) and `7` emojis.
- **Literal colors & token copies**: `public/html/index.html` (`22`), `kits/avaliacao/index.html` (`21`), `kits/mission-control/index.html` (`12`), `kits/futuro-digital/galeria.html` (`5` + `5` token copies), `kits/futuro-digital/index.html` (`4` + `5` token copies), `kits/cockpit-starter/index.html` (`1`). `bento-operations/index.html` and `dashboard-starter/index.html` have `0` across all warning columns.

### React Layers (`112` files)

| Layer | Files | Lines | Client | Palette | Arbitrary | ArbText | Literal | Style | Emoji | Dangerous | RawBtn | RawInput | RawTable | Tested | Registry | Domain |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `catalog` | 4 | 1391 | 4 | 1 | 11 | 1 | 0 | 3 | 0 | 0 | 15 | 0 | 0 | 1 | 0 | 0 |
| `dashboard` | 30 | 4225 | 30 | 2 | 26 | 12 | 7 | 4 | 0 | 0 | 19 | 1 | 2 | 3 | 30 | 0 |
| `kit:avaliacao` | 5 | 933 | 5 | 5 | 6 | 2 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 44 |
| `kit:bento-operations` | 9 | 3666 | 9 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `kit:futuro-digital` | 5 | 204 | 1 | 0 | 9 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 |
| `primitive` | 17 | 2378 | 12 | 1 | 174 | 0 | 5 | 6 | 0 | 1 | 0 | 0 | 0 | 6 | 13 | 0 |
| `route` | 25 | 2257 | 5 | 8 | 162 | 8 | 0 | 0 | 0 | 0 | 3 | 5 | 1 | 1 | 23 | 93 |
| `shell` | 9 | 627 | 9 | 2 | 7 | 3 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 |
| `web` | 8 | 826 | 0 | 4 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 7 | 0 |
| **Total** | **112** | **16507** | **75** | **23** | **399** | **26** | **12** | **13** | **1** | **1** | **41** | **6** | **3** | **18** | **74** | **138** |

Key React warnings:
- **`dangerouslySetInnerHTML`**: `1` occurrence in `components/ui/chart.tsx`.
- **Top token offenders** (`palette + arbColor + literalColors`):
  `app/(site)/page.tsx:5`, `ui/chart.tsx:5`, `kits/avaliacao/auth-pin-pad.tsx:4`, `dashboard/charts/target-distribution-bar-chart.tsx:3`, `web/callout.tsx:3`, `dashboard/charts/evaluation-radar-chart.tsx:2`, `dashboard/charts/timeline-activity-area-chart.tsx:2`, `sidebar-footer-renderer.tsx:2`, `app/(cockpit)/avaliacao-dashboard/admin/page.tsx:1`, `app/(dashboard)/dashboard/workshops/error.tsx:1`, `app/(dashboard)/dashboard/workshops/page.tsx:1`, `dashboard/charts/charts-client-view.tsx:1`.
- **Raw HTML controls outside `primitive`**: `41` raw `<button>`, `6` raw `<input>`, `3` raw `<table>` (highest in `dashboard` and `catalog`).
- **`kit:bento-operations`** (`9` files, `3,666` lines): `0` palette, `0` arbitrary, `0` literal colors, `0` style props, `0` raw controls, `0` domain words.
