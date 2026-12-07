# Primary Hisaabu — Design System (`DESIGN.md`)

> Machine-readable visual, print, presentation, and layout specification for **Primary Hisaabu** (Maldives NIE Key Stage 2 Mathematics Studio · Grades 4–6 · 100 outcomes).
> Every workspace mode (`Worksheets`, `Teach`, `Puzzles`, `Plan`, `Markbook`) and every Grade 4–6 generator/visual module MUST adhere to these tokens and invariants.

---

## 1. Visual Philosophy & Dual-Surface Architecture

Primary Hisaabu operates across **three distinct surfaces**:
1. **Sunlit Academic Studio Chrome** — calm, low-glare navigation, sidebars, toolbars, and modals (`#F8F9FA` / `#FFFFFF` on `#E8ECEF` stage).
2. **Monochrome Photocopier-Safe A4 Print Sheets** — strictly `#FFFFFF` paper and `#111111` ink so school photocopiers produce razor-sharp student worksheets, puzzles, answer keys, and wall registers with zero ink waste.
3. **Editorial 16:9 Classroom Projector Slides** — 4 curated high-contrast presentation themes designed for back-row legibility with **zero card-in-a-card chrome**.

---

## 2. Studio Chrome Color Tokens (`src/styles/index.css`)

| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Primary Ink | `--color-ink` | `#0F2437` | Headings, active tabs, primary body text |
| Muted Ink | `--color-ink-muted` | `#4A5D6E` | Subtitles, secondary labels, metadata |
| Surface | `--color-surface` | `#F8F9FA` | Sidebars, secondary bars, input wells |
| Elevated Surface | `--color-surface-elevated` | `#FFFFFF` | Mode header, action bars, modals, popovers |
| Stage Canvas | `--color-stage` | `#E8ECEF` | Workspace backdrop behind A4 sheets & 16:9 slides |
| Border | `--color-border` | `#DCE2E8` | Hairline structural dividers |
| Strong Border | `--color-border-strong` | `#C2CDD6` | Interactive controls, hover borders, dialogs |
| Brand Accent | `--color-accent` | `#0E6BA8` | Primary CTAs, selected outcome bar, focus rings |
| Accent Hover | `--color-accent-hover` | `#0A5485` | Hover state for primary CTAs |
| Accent Soft | `--color-accent-soft` | `#EBF4FA` | Selected sidebar row tint, active toggle fill |
| Ready Semantic | `--color-ready` | `#136F4A` | Live generator status, verified marks, Excel icon |
| Ready Background | `--color-ready-bg` | `#E8F5EF` | Live status pill fill |
| Flagged Warning | *(Markbook)* | `#92400E` on `#FEF3C7` (`#D97706` border) | AI OCR low-confidence / anomaly cells |
| Error Alert | *(Markbook)* | `#991B1B` on `#FEF2F2` (`#FECACA` border) | Validation & scan failure banners |

---

## 3. Typography & Multilingual Script Rules

### Studio Chrome
- **Font stack**: `"IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
- **Numeric alignment**: Always apply `tabular-nums` to NIE outcome codes (`NAN604`), question counts, marks, roll numbers, scores, and countdown timers.

### Curated Classroom Sheet & Slide Fonts (`SheetFontFamily`)
Teachers can switch worksheet/puzzle/slide typography across 7 vetted fonts (`src/engine/paperOptions.ts`):
- `ibm-plex` (`IBM Plex Sans`, default)
- `andika` (`Andika`, Primary literacy-friendly)
- `lexend` (`Lexend`, Reader clarity)
- `nunito` (`Nunito`, Rounded)
- `arial` (`Arial`, Classic)
- `times-new-roman` (`Times New Roman`, Classic serif)
- `source-serif` (`Source Serif 4`, Exam serif)
- **A4 sheet font sizes**: `11pt | 12pt | 13pt | 14pt | 16pt` (default `12pt`).

### Strict Dhivehi Thaana (`.dhivehi`) & Arabic-Indic (`.arabic-indic`) Rules
- **`.dhivehi`** (bundled `src/assets/fonts/Faruma.ttf`):
  - `font-family: 'Faruma', 'MV Boli', 'Thaana', sans-serif !important;`
  - `direction: rtl; unicode-bidi: isolate; font-size: 1.15em; line-height: 1.9; letter-spacing: 0;`
  - Always tag with `lang="dv"`. Never apply letter-spacing or uppercase transforms to Thaana.
- **`.arabic-indic`**:
  - `font-family: 'Noto Naskh Arabic', 'Traditional Arabic', serif; unicode-bidi: isolate; font-weight: 700; font-size: 1.08em; letter-spacing: 0.01em;`
- **Canvas/PPTX Rasterization (`src/engine/svgToPng.ts`)**: Always `await document.fonts?.ready` (and `document.fonts.load(...)` for `"Faruma"`) before rasterizing SVGs or Thaana text onto `<canvas>` so macOS Safari never falls back before custom fonts finish painting.

---

## 4. Monochrome Photocopier-Safe A4 Print Rules (`src/styles/print.css`)

### Print Palette (Zero Color Fills)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--color-sheet-paper` | `#FFFFFF` | Physical A4 page background |
| `--color-sheet-ink` | `#111111` | Primary text, borders, axes, solid cut lines, labels |
| `--color-sheet-muted` | `#444444` / `#525252` | Secondary labels, dashed hidden edges, hatch strokes |
| `--color-sheet-rule` | `#CCCCCC` / `#D4D4D4` | Gridlines, light shading, answer lines |
| Neutral Fills | `#F3F4F6`, `#E5E7EB`, `#D4D4D4`, `#9CA3AF` | Distinct monochrome region shading paired with SVG patterns |

### A4 Geometry & Pagination
- **Portrait**: `210mm × 297mm` · **Landscape**: `297mm × 210mm`
- **Margins (`PaperSpacing`)**: `compact: 8mm`, `standard: 11mm`, `spacious: 13mm`
- **Page Breaks**: Apply `break-inside: avoid` on `.question-card`, `.mps-reflection-box`, `.answer-key-item`, and puzzle cards; apply `break-before: page` on `.answer-key-page` and `.puzzle-page-break`.

### Mandatory SVG Visual Primitive Contract (`src/components/visuals/`)
Every `QuestionVisual` SVG component MUST satisfy:
1. Explicit numeric `viewBox="0 0 W H"` and `preserveAspectRatio="xMidYMid meet"`.
2. Accessibility attributes: `role="img"`, `aria-label={visual.alt}`, `data-visual-type="<type>"`, `data-mode={mode}`.
3. Unique `<defs>` IDs (`<pattern>`, `<clipPath>`, `<marker>`) generated via React `useId()` (sanitized to `[a-zA-Z0-9_-]`) so multiple instances on one A4 page or Answer Key never collide.
4. Monochrome photocopier-safe fills and patterns only (`#FFFFFF` / grays / hatches / cross-hatch / dots / `#111111` strokes).
5. Supports `mode?: 'question' | 'answer' | 'interactive'` (hiding `?` slots or answer-only annotations in `'question'` and revealing them in `'answer'`).
6. Renders cleanly inside both A4 constrained boxes (`QuestionVisualRenderer` max-height classes) and 16:9 Teach/Projector `fitContainer` boxes (`.slide-visual-host`), and extracts cleanly via `prepareStandaloneSvgMarkup()` for 3× PNG PPTX export.

---

## 5. The 4 Editorial Presentation Themes (`src/engine/lessonDeck.ts`)

| Theme ID | Label | Polarity | Slide BG | Surface | Ink | Primary Accent | Secondary Accent | Cover BG | Diagram Plate |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `maldives-editorial` | Maldives Editorial *(default)* | Light | `#FCFBF8` | `#F4F1EA` | `#0B1F3A` | `#0D7C8C` | `#D97706` | `#0B1F3A` | `#FFFFFF` |
| `chalkboard-botanical` | Chalkboard | Dark | `#122620` | `#19322A` | `#F7F9F8` | `#F5B942` | `#6EE7B7` | `#0C1B16` | `#FCFBF8` |
| `warm-studio` | Studio Paper | Light | `#F7F3EA` | `#EFE8DA` | `#1C1917` | `#C2410C` | `#166534` | `#29221E` | `#FFFDF9` |
| `midnight-keynote` | Midnight Keynote | Dark | `#090E1A` | `#111A2E` | `#F8FAFC` | `#38BDF8` | `#FBBF24` | `#050811` | `#FCFBF8` |

### Zero Card-in-a-Card Chrome Rule
- 16:9 slides use **open editorial composition**: strong typographic hierarchy, hairline rules, generous negative space, and flat tonal bands.
- **Never nest boxed cards inside boxed panels.** Reserve crisp bordered plates (`diagramBg`) strictly for monochrome `#111111` SVG visuals so diagrams remain >15:1 contrast on dark projector themes (`chalkboard-botanical`, `midnight-keynote`).

---

## 6. Layout, Motion, Platform & Viewport Guardrails

- **App Shell**: Full-viewport `h-dvh` flex column with `52px` desktop `StudioModeHeader`, collapsible `296px` left sidebar (`300px` / `max-w-[85vw]` drawer below `lg`), and scrollable stage.
- **Motion**: `.studio-transition` (`160ms cubic-bezier(0.22, 1, 0.36, 1)`), strictly disabled under `@media (prefers-reduced-motion: reduce)`.
- **MacBook & Safari Compatibility**:
  - Clipboard paste hints display OS-aware `⌘V` on macOS or `Cmd/Ctrl+V` on non-Mac platforms while keeping standard `paste` event handling identical.
  - Fullscreen presenters (`FullscreenPresenter`, `ProjectorQuizWorkspace`) use `src/engine/fullscreen.ts` with `webkitRequestFullscreen` / `webkitExitFullscreen` / `webkitfullscreenchange` fallbacks.
  - Canvas rasterization awaits `document.fonts?.ready` before painting SVGs or Thaana text.
- **Verified Viewports (Zero Horizontal Overflow Mandatory)**:
  - `1280×720` — Classroom laptop
  - `1366×768` — Standard school laptop
  - `1440×900` — Desktop / MacBook
  - `390×844` — Mobile phone (`scrollWidth <= clientWidth`, touch targets `>= 40–44px`)

### Single-Scroll Sidebar & Top-Bar Utility Popovers (Mandatory Laptop Invariant)
To keep the `296px` left sidebar calm, scannable, and clutter-free on `1280×720` and `1366×768` school laptops across every workspace mode:
1. **Zero Nested Scrollbars Inside Sidebars**: Every left sidebar (`StudioSidebar`, `ExamBlueprintPanel`, `ArithmeticDrillPanel`, `PuzzlesSidebar`, `LessonPlanSidebar`) MUST have at most **one** primary vertical scroll container (`min-h-0 flex-1 overflow-y-auto`). Never nest a secondary `max-h-[...] overflow-y-auto` list inside a scrolling sidebar or stack two independent scroll panes vertically.
2. **Switch, Don't Stack**: When a sidebar mode manages both a curated selection and a full catalog (e.g., `Exam Builder`'s `My Exam (N)` vs `Browse Topics`), use a clean 2-tab switch so each view receives 100% of the sidebar's vertical height.
3. **Top-Bar Utility Popovers & Modals**: Secondary management tools that teachers open occasionally — such as `Teacher Profile & Schedule`, `Saved Plans (N)`, `Exam Presets & Saved Blueprints`, `Sheet Options`, and `Scanner Settings` — belong in crisp top-bar popovers/modals, leaving the left sidebar exclusively for active daily/weekly teaching controls.
4. **Compact Single-Row Strips & Collapsible Advanced Options**:
   - Strand filters (`All | Number | Geometry | Data | MPS`) and sidebar quick-jump resource chips (`Worksheet ↗ · Teach PPT ↗ · Puzzle ↗`) MUST fit on a single horizontal row without wrapping onto 2–3 rows.
   - Secondary fine-tuning options (e.g. `Drills -> Advanced Options ▾`, `Plan -> + Add 2nd outcome`) default collapsed behind a subtle toggle with an active customization count badge.
