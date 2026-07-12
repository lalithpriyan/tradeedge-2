# TradeEdge — Complete Website Specification (v4 Final)

> **Purpose of this document:** A full, self-contained blueprint of the TradeEdge trading journal website. Any AI or developer given ONLY this file should be able to recreate the entire website from scratch, 0 → 100, matching the final approved version — including design, data model, every page, every feature, and every behavior.

---

## 1. Product Overview

**TradeEdge** is a professional trading journal web application for discretionary traders. It lets a trader log trades across multiple accounts, review performance on a dashboard and calendar, journal execution notes (technical / risk / psychology), maintain a rule sheet, define trading models (setups), and share performance summaries as images. All data persists in the browser's localStorage (no backend). Demo data is seeded on first load so every page looks alive.

**Design philosophy — "Quiet Terminal":** professional trading-terminal aesthetic. Near-black canvas, ONE accent color (indigo), green/red used ONLY where money is at stake, all numerals in tabular monospace font, uppercase micro-labels, no glows/gradients/emoji, subtle hover motion on cards. Serious, expensive, data-first.

---

## 2. Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, `src/` dir, TypeScript) |
| Styling | Tailwind CSS v4 (CSS-variable token system via `@theme inline`) |
| State | Zustand with `persist` middleware → localStorage key `tradeedge-store-v3` |
| Charts | Recharts (area, line, bar, pie) + hand-built SVG (semi-gauge, progress ring, candle preview) |
| Icons | lucide-react (SVG only, never emoji) |
| Fonts | Inter (UI) + JetBrains Mono (ALL numerals) via next/font/google |
| Theme | next-themes, class strategy, **dark default**, light mode fully supported |

Key implementation notes:
- Next 16: dynamic route `params` is a Promise → use `use(params)` in client pages; `useSearchParams` pages need a `<Suspense>` wrapper.
- Zustand persist doesn't write seed data until first mutation → force `useTradeStore.setState({})` inside a `useHydrated()` hook (which also gates rendering until client hydration to avoid SSR mismatch).
- Suppress Recharts focus outlines globally: `.recharts-wrapper, .recharts-wrapper svg, .recharts-surface { outline: none !important; }` and `.recharts-tooltip-wrapper { z-index: 50; }` (Recharts makes SVGs focusable → ugly blue border on click otherwise).

---

## 3. Design System (exact tokens)

### 3.1 Colors — dark theme (default)
```
--background:#09090b  --surface:#101014  --surface-2:#16161c  --sidebar:#0c0c0f
--border:#1e1e26  --border-strong:#2c2c38
--foreground:#ededf0  --muted-foreground:#9b9ba7  --faint-foreground:#5d5d6b
--primary:#7c7cf2 (indigo)  --primary-soft:rgba(124,124,242,.1)
--profit:#3fdd8c  --profit-soft:rgba(63,221,140,.08)
--loss:#f26d6d    --loss-soft:rgba(242,109,109,.08)
--breakeven:#d3a13c  --chart-grid:#17171d
```
### 3.2 Colors — light theme
```
--background:#f6f6f7  --surface:#ffffff  --surface-2:#f1f1f3  --sidebar:#fbfbfc
--border:#e6e6ea  --border-strong:#d4d4da
--foreground:#17171c  --muted:#5f5f6b  --faint:#9494a1
--primary:#5b5bd6  --profit:#0f7b45  --loss:#c73a3a  --breakeven:#a16207
```
### 3.3 Rules of color
- Green/red ONLY for P&L meaning (profit/loss, buy/sell, win/loss).
- Indigo primary ONLY for interactive/selected elements and brand.
- Everything else grayscale. No other accent colors anywhere.

### 3.4 Typography & utility classes
- `.num` → JetBrains Mono, `font-variant-numeric: tabular-nums`, letter-spacing -0.02em. Applied to EVERY number in the app.
- `.label` → 10.5px, weight 600, letter-spacing 0.09em, UPPERCASE, faint color. Used for all card titles/micro-labels.
- `.card` → surface bg, 1px border, radius 0.75rem.
- `.card-hover` → on hover: stronger border + `background: color-mix(in srgb, var(--primary) 3%, var(--surface))` + soft shadow. Many cards also add `hover:-translate-y-0.5` (subtle lift). **Every card must react to hover.**
- `.rule-moved` keyframe: scale 0.98→1 with primary-soft bg flash, 0.45s (used when reordering rules).
- Respect `prefers-reduced-motion` (kill all animation).

---

## 4. Data Model (TypeScript)

```ts
type Session = "Asia" | "London" | "New York AM" | "New York PM";
type Direction = "Buy" | "Sell";
type TradeResult = "Take Profit" | "Stop Loss" | "Break Even" | "Manual Close";

interface Account { id; name; size: number; currency: string /* symbol e.g. "$" */; currencyCode; createdAt }

interface RatingBlock {
  technical: 1|2|3|4|5; risk; psychology; rules;           // four 1–5 star scores
  technicalNote?; riskNote?; psychologyNote?; rulesNote?;  // optional notes
}

interface Trade {
  id; accountId; pair; pairName; direction; date /* YYYY-MM-DD */;
  session; result; rr /* realized R, negative on loss */; risk /* $ */; pnl /* $ */;
  entryPrice; exitPrice; entryTime /* "08:30" 24h */; exitTime;
  modelId: string | null; ratings: RatingBlock;
  screenshots: string[] /* data-URLs, max 10 */; mistakes: string[]; isDraft?; createdAt;
}

interface TradingModel {
  id; name; category; description /* plain text */;
  descriptionHtml?; checklistHtml? /* rich text */; checklist: string[];
  images?: string[] /* custom chart examples, max 20 */; starred; createdAt;
}

interface RuleSection { id; name; order }
interface Rule { id; sectionId; text; order; checked: boolean; createdAt }

interface JournalNote {
  id; tradeId: string | null; category: "technical"|"risk"|"psychology";
  text; order; createdAt;
}
```

**Store state:** `trades, models, ruleSections, rules, journalNotes, accounts, selectedAccountId ("all" | id), pairs [{symbol,name}], profile {name, plan, startingBalance}`.

**Derived helpers (pure functions):**
- `computeStats(trades)` → totalPnl, winRate (wins/(wins+losses)), profitFactor (grossProfit/grossLoss), avgRR, expectancy (totalPnl/trades), wins/losses/breakevens, grossProfit/Loss, best/worst trade, avgScore.
- `tradeScore(ratings)` = round(((t+r+p+ru)/20)*100) → 0–100. Grade: 95+ A+, 85+ A, 75+ A−, 65+ B, 50+ C, 35+ D, else F.
- `equityCurve(trades)` → daily cumulative P&L points.
- `sessionBreakdown(trades)` → per-session pnl/trades/winRate/share.
- Currency: a module-level symbol set from the ACTIVE account (`useActiveAccount()` syncs it); `fmtMoney` prefixes every amount with it. "All Accounts" uses the first account's symbol.
- `useActiveTrades()` → trades filtered by `selectedAccountId` ("all" = everything). **Every page reads trades through this** so the account switcher scopes the whole app.

**Seed data (deterministic, seeded RNG):** 2 accounts (Main $50K, Funded 25K), ~150 trades over the last 120 days (weekdays only, ~72% trading days, 1–3 trades/day usually), 5 models (Liquidity Sweep, Breakout, Trend Continuation, Retracement, Range Trading — each with description + 4–5 checklist items and different win-rate/RR edges, London slightly boosted, Asia slightly worse), 4 rule sections with 12 rules, journal notes generated from trade note fields. Pairs list: XAUUSD, EURUSD, GBPUSD, NAS100, US30, USDJPY, BTCUSD (with full-form names like "Gold / U.S. Dollar").

---

## 5. App Shell

### 5.1 Sidebar (collapsible)
- Width 216px, collapses to 60px (chevron button top-right of logo row; when collapsed a chevron-right button appears to expand; icons centered, labels hidden, group headers hidden).
- Logo: small indigo rounded square with white trending-up line + "TradeEdge" wordmark.
- **NO search box** (removed by request). ⌘K still opens a command palette (navigate to any page/action/recent trade with arrow keys + Enter).
- Nav groups (uppercase micro-headers): **OVERVIEW** Dashboard, Calendar, Analytics · **LOG** Add Trade, All Trades, Journal · **EDGE** Models, Rule Sheet, Reports.
- Active item: surface-2 bg + indigo icon + left position; inactive: muted text.
- Bottom: profile chip (initials avatar in indigo-soft circle, name, plan, settings gear) → links to /settings. When collapsed: only the avatar, perfectly centered.

### 5.2 Fullscreen page pattern
Dashboard, Calendar, Add Trade, Trade Detail must fit ONE screen with no vertical scrolling **at desktop (≥1280px)**: root `flex flex-col gap-3 xl:h-[calc(100dvh-3rem)] xl:overflow-hidden`, rows use fixed xl heights + one `flex-1` middle section; below xl everything stacks naturally with normal scrolling (half-screen windows must look clean, nothing overlapping).

---

## 6. Pages (exact layout & behavior)

### 6.1 Dashboard (`/dashboard`) — fullscreen
**Header row:** "Overview" + today's date (left) · Account switcher, Date-range picker, theme toggle (right).

- **Account switcher:** button showing active account name + compact size ("Main $50K") → dropdown: "All Accounts", each account (with delete on hover if >1), divider, "+ Add New Account" → dialog: name, size with a **currency picker button** (opens searchable list of ~20 countries with symbol + code; chosen symbol is used for every number of that account).
- **Date-range picker:** button with label → popover (300px): preset grid (Last 30 Days / Last 90 Days / This Month / Last Month / This Year / All Time) + "Custom range" with stacked labeled From/To date rows + full-width "Apply Range" — supports ANY date to ANY date.

**Top row — exactly 5 KPI cards (xl:grid-cols-5, h≈158px, all monochrome + hover lift):**
1. **Net P&L** — big number only (green/red), ▲/▼ % vs previous equal-length period, "Expectancy $X / trade" footer.
2. **Trade Win %** — semi-circular gauge (green arc, 128px), center %, "XW · YL" under, footer "Day win N% of trading days".
3. **Profit Factor** — donut (96px, green=gross profit slice, red=gross loss), PF value centered (auto-shrinks for long values), side legend "$Xk won / $Yk lost". **No tooltip on hover** (values live in legend — tooltips previously collided with center text).
4. **Avg Win / Loss** — horizontal diverging bar (red left = avg loss magnitude, green right = avg win), values under each side, "ratio X.XX".
5. **Win / Loss · N Trades** — small donut (wins green / losses red / BE gray) + count legend.

**Middle (flex-1):** Account Balance card — "ACCOUNT BALANCE · MAIN" label, huge balance (account size + all-time P&L; "All Accounts" sums sizes), Period P&L, Avg RR, range label right; below: **equity area chart** filling remaining height (indigo above zero w/ gradient fill, red below zero, dashed zero line, tooltip, ResizeObserver so it always fits exactly).

**Bottom row — 4 cards (h≈172px), each fully filled with 4 rows:**
Expectancy & Risk (expectancy/trade, best trade, worst trade, avg execution score, avg RR) · Top Setups (rank #, model name, trades+avg R, P&L) · Costliest Mistakes (tag, count ×, −R cost) · Recent Trades (arrow icon, pair, date+time, P&L; rows link to trade detail).

### 6.2 Calendar (`/calendar`) — fullscreen, MONTH VIEW ONLY (no week/day tabs)
**Header:** title · account switcher · **Month picker**: ‹ [icon Month Year ▾] › — center opens popover with year stepper + 4×3 month grid (jump to ANY month of ANY year) · **Share button** · theme toggle.

**Top:** 6 compact KPI cards (Total P&L, Trades + "XW·YL days", Win Rate, Profit Factor, Avg RR, Expectancy). Generous gap before the calendar.

**Middle (flex-1):** big calendar (left) + summary panel 280px (right).
- Grid: 7 day columns + an 8th **"Week" summary column**. Header row Sun…Sat + Week.
- **Day cell:** date number top-left, small, colored green/red/amber by day P&L (faint if no trades). Center: **P&L big & bold** (±$X), **RR small below** (+X.XR). Bottom center: "N trades". Background tinted profit-soft/loss-soft with matching border. No-trade in-month cells: faint "—". Out-of-month cells invisible. Click selects (indigo ring); click again deselects. `select-none` so text/images never get selected.
- **Week column cell:** "WEEK n" micro-label, week P&L bold (colored, tinted bg), "Nd · +X.XR" (days traded + total RR).
- **Summary panel (right):** with a day selected + trades → 4 mini stats (P&L, Trades, Win Rate, RR), a "Day Progression" cumulative sparkline, scrollable trade list (pair, session, P&L → links), and an "Add Trade to This Day" button. Selected day WITHOUT trades → friendly empty state + **"Add Trade" button that pre-fills that date** (`/add-trade?date=YYYY-MM-DD`). No selection → Month summary (net P&L, green/red days, best/worst trade, per-session P&L) + hint "Click any day for its breakdown."

**Bottom row:** analytics card (3 columns: Cumulative P&L line · Session P&L bars · day-win donut with green/red day legend) — **always renders charts even with zero data** (flat 0 line, zero bars, gray ring — never "not enough data" text) · small **Discipline Score** card (large X.X/10 colored, one-line explanation). No AI-insight cards anywhere.

**Share dialog (also used by Trade Detail):**
- Mode toggle: Month Summary / Day Summary (+ month & year selects, or a date input).
- Live preview: a 1200×675 canvas-rendered branded image — dark bg, TradeEdge logo + wordmark, title (e.g. "Jul 2026 / Monthly Summary"), KPI card row, **mini calendar grid** (colored green/red day cells with P&L), right column best/worst trade + session breakdown; day mode renders a trades list; footer "Journaled with TradeEdge — trade the process."
- Right side: "INCLUDE" checkboxes (Net P&L, Win Rate, Trade Count, Profit Factor, RR, Best/Worst Trade, Session Breakdown, Calendar Grid / Trades List / Execution Grade depending on mode) — toggling re-renders the preview instantly.
- Buttons: **Download PNG** and **Copy Image** (clipboard; falls back to download).

### 6.3 Add Trade (`/add-trade`) — fullscreen
**Header:** back arrow, "Add Trade / Log it while it's fresh", inline error text, **Save as Draft** + **Save Trade** buttons (normal size, top-right).

**Left column:**
- **Trade Information** card (3-col grid): Direction (Buy/Sell chips, green/red when active) · **Pair** (custom combobox: search box; list of YOUR pairs each showing symbol + full-form name, with hover **pencil (edit full form inline)** and **trash (delete)**; typing an unknown symbol reveals an optional "full form" input + "Add 'XYZ'" — added pairs persist) · Date · **Session** — 4 chips: **Asia, London, NY AM, NY PM** · Account select · **Result** — 4 chips colored when active: Take Profit = light green, Stop Loss = light red, Break Even = light orange, Manual Close = neutral · Model select · Risk $ · Profit/Loss $ (disabled on BE) · **P&L / RR (Auto)** readout box (auto: TP→+profit, SL→−risk-capped, BE→0; RR = pnl/risk) · Entry/Exit price · **Time fields**: professional hour/minute/AM-PM select triplets for entry & exit, with "Duration (Auto) — 1h 15m" in the label.
- **Journal & Review** card: 4 compact rows (Technical Analysis, Risk Management, Psychology, Rule Followed) each showing icon, "note added/no note", score X/5 colored → **clicking opens a clean dialog** with 5 stars + note textarea. Notes for the first three categories automatically become Journal-page cards on save (create/update/delete synced).

**Right column:**
- **Trade Chart / Screenshots**: main image on top (click = fullscreen lightbox); below, numbered thumbnails (1,2,3…) in a horizontal scroll row with "+ Add more" tile; max 10 images, downscaled to ≤900px JPEG data-URLs. **Lightbox**: dark overlay, counter, ‹ › arrows + ←/→ keys, thumbnail strip, Esc/X to exit.
- **Live Score** card: 4 category scores listed, overall ring 0–100 (**no glow**, clean stroke; indigo ≥75, amber ≥50, red below), Grade letter + label.
- **Model Entry Checklist** card: appears when a model is selected — numbered checklist of that model's entry conditions (pre-entry discipline reminder; fills the space).

No AI-insight card. No mistake-tag section. Supports `?edit=<id>` (edit mode), `?from=<id>` (duplicate/template), `?date=YYYY-MM-DD` (pre-filled date from calendar).

### 6.4 All Trades (`/trades`)
Stats strip (P&L, Trades, Win Rate, PF) → filter bar (search pair, direction, 4 sessions, result, model) → sortable table (Date+time, Pair w/ arrow chip, Direction badge, Session, Model, Result badge, RR, P&L, Grade+score), row click → detail; pagination 15/page; drafts banner linking to edit.

### 6.5 Trade Detail (`/trades/[id]`) — fullscreen
**Header (single row):** back · pair + full name · direction chip · result chip · big P&L · RR — then right-aligned: **Share**, Edit, Duplicate, Delete (2-step confirm), ‹ › prev/next trade.
**Left:** Trade Information grid (10 mini stat tiles: date, session, account, model, duration, entry/exit time, risk, entry/exit price) · **Execution Review** (4 equal-height cards: icon, label, 5 mini stars, X/5, the note text) · **Scorecard strip** (4 mini scores + overall ring + grade letter).
**Right:** Chart gallery (same component, read-only w/ lightbox; hint if empty) · Model card (name, description, first 5 checklist steps numbered, link to /models).
Share button opens the Share dialog fixed in "trade" mode → card with pair, chips, huge P&L, RR, entry/exit/risk/time KPIs, grade ring; include-checkboxes for P&L / RR / Grade.

### 6.6 Journal (`/journal`) — the flagship reflection page
Three equal columns: **Technical Analysis** ("Setups, structure, entries"), **Risk Management** ("Sizing, stops, exposure"), **Psychology** ("Emotions, discipline, tilt"). Column header: icon, title, note count badge, + button (manual note dialog).
- Every note written while adding a trade lands in its column automatically as a separate card, linked to its trade (pair · date link, green/red).
- Cards are **drag-and-droppable** — reorder within a column AND move across columns (HTML5 drag; drop on a card inserts before it, drop on empty column appends; category updates on cross-column move).
- Click a card to select → **Edit** (pencil → dialog) and **Remove** (trash) icons appear.
- **Auto Analysis toggle** (top-right, with mini switch): clusters similar/duplicate notes via keyword similarity (lowercase, strip punctuation, drop stopwords, light stemming; Jaccard-style overlap ≥ 0.5 joins a cluster). Each cluster renders as one card: **count badge (red ≥5×, amber ≥2×)**, the shortest member text as label, "combined from N similar notes", sorted most-frequent first. Toggle off → returns to the exact manual list.

### 6.7 Rule Sheet (`/rules`)
Max-width 860px, sections stacked **one below another** (single column, page scrolls).
- Header buttons: Reset (uncheck all) · **Add Section** → dialog: name + **position select (1…N+1)**; inserting at a position shifts others down · **Add Rule** → dialog: rule input rows with **"+ Add another rule"** (n rules at once), X to remove a row, Section select, "Add N Rules".
- Section card: number chip, name (hover: rename inline / delete w/ confirm), checked/total count.
- Rule row: **checklist style** — click toggles a green check square + profit-soft tint (**marked, never struck through**). Hover reveals: ▲▼ move (with `.rule-moved` slide/flash animation), pencil (inline edit, Enter saves), trash.

### 6.8 Models (`/models`)
- 6 stat cards: Total Models, Best Model (P&L), Best Win Rate (name · %), Average RR, Trades Using Models, Best Session.
- Model cards grid: rank chip, name/category, star toggle, **preview = first custom image if uploaded, else a small decorative candle SVG**, 4 stat rows (trades/win rate/avg RR/total PnL), buttons **View / edit / delete** — all the SAME neutral style (no special color for #1).
- **Add/Edit dialog:** name, category, **Model Explanation** and **Model Checklist** as **rich-text editors** — contentEditable with toolbar: Bold, Underline, bulleted list, numbered list, checklist item (inserts ☐), clear formatting.
- **View dialog:** category, 4 stats, rich-text explanation, **Chart Examples** — full image gallery with upload (max 20, numbered thumbnails, + tile, lightbox with arrows), rich-text checklist.
- **Performance Comparison:** ONE TABLE — one row per model (name appears once + trade count), three bar columns: Win Rate (green bar + %), Average RR (indigo bar + value), Total PnL (green/red bar + $).

### 6.9 Analytics (`/analytics`)
4 KPI cards → Drawdown/underwater curve (red, max DD) + **Streaks & Tilt** card (longest win/loss streak, current streak, avg P&L on trade after a loss + tilt diagnosis sentence) → tables (by session, by pair) → bars (P&L by weekday, by entry hour) → RR distribution histogram → mistake cost bars → **What-If Simulator** (toggle mistake tags to exclude those trades; simulated P&L, Δ vs reality, win rate, trades removed + recomputed equity curve) → three-panel insight footer (execution→outcome, best conditions, leak to plug — all computed).

### 6.10 Reports (`/reports`)
Per-month cards (icon, month, sparkline, CSV export per month + Export All): Net P&L, Trades, Win Rate, PF, Best Session, Best Model.

### 6.11 Settings (`/settings`)
Profile (name, starting balance) · Appearance (Dark/Light selectable cards) · Data Management (Export/Import JSON backup of the whole store, Reset to Demo Data, Clear All Data — both with 2-step confirm) + counts line.

---

## 7. Cross-cutting Behaviors
- **Account scoping:** switcher lives on Dashboard/Calendar headers; selection persists and filters trades everywhere; currency symbol follows the active account.
- **Hover:** every card lifts/tints slightly; all clickable things get `cursor-pointer` + visible transition (150–300ms).
- **Confirmations:** every destructive action is 2-step ("Sure?"/"Confirm").
- **Accessibility:** aria-labels on all icon-only buttons, aria-pressed on toggles, role=dialog + aria-modal on overlays, focus-visible rings (except chart surfaces), keyboard support in lightbox & command palette.
- **Empty states:** every list/chart has a designed empty state with guidance + action button — never a blank box (charts render zeroed visuals instead of placeholder text).
- **Numbers:** always `.num` mono; money via `fmtMoney` (sign option, currency symbol); RR as "+2.19R"; percentages 1–2 decimals.

## 8. File Structure
```
src/app/            layout.tsx (fonts, ThemeProvider, Sidebar + <main class="px-5 py-6 lg:px-8">)
  page.tsx → redirect /dashboard
  dashboard/ calendar/ add-trade/ trades/ trades/[id]/ journal/ rules/ models/
  analytics/ reports/ settings/  (each page.tsx, all "use client")
  globals.css       (tokens, .num/.label/.card/.card-hover, recharts fixes, animations)
src/lib/            types.ts, store.ts, stats.ts, seed.ts, insights.ts, utils.ts
src/components/
  shell/            sidebar.tsx, page-header.tsx (PageHeader/ThemeToggle), command-palette.tsx, account-switcher.tsx, theme-provider.tsx
  ui/               primitives.tsx (Button/Input/Select/Field/Badge/Segmented/StarRating/ProgressRing/EmptyState/CardHeader)
                    charts.tsx (EquityChart/PnlLineChart/Donut/SessionBarChart/Sparkline/SemiGauge/DivergingBar/HBar/CandlePreview/ChartTooltip)
                    trade-widgets.tsx (PairPicker/TimeField/ChartGallery+lightbox)
                    share-dialog.tsx (canvas share cards), rich-text.tsx, date-range.tsx, stat-card.tsx
```

## 9. Acceptance Checklist (the definition of "done")
1. Dashboard, Calendar, Add Trade, Trade Detail fit one screen at ≥1280px wide (zero page scroll) AND stack cleanly with scroll at half-screen.
2. No tooltip ever covers a chart's center text; no focus ring appears when clicking chart cards.
3. Calendar has ONLY month view, month/year jump picker works to any year, week summary column present, day cells show centered big PnL / small RR / bottom trade count with green/red date numbers.
4. Empty selected day offers "Add Trade" pre-filled with that date.
5. Share produces a professional branded PNG for month / day / single trade with selectable content, download + clipboard copy.
6. 4 sessions everywhere (Asia, London, NY AM, NY PM). Result chips colored green/red/orange/neutral.
7. Pair manager: add with optional full form, edit full form, delete; persists.
8. Journal: 3 columns auto-filled from trade notes, drag anywhere, edit/remove on click, Auto Analysis clusters duplicates with counts and priority order, toggle restores manual list.
9. Rule Sheet: user-created sections with position insertion, multi-rule add dialog, animated reorder, check-marking without strikethrough, stacked single-column layout.
10. Models: rich-text explanation/checklist, up to 20 custom images with gallery+lightbox, first image becomes card preview, comparison table names each model once.
11. Multi-account with per-account currency symbols applied to every number; "All Accounts" aggregates.
12. Custom any-to-any date range on Dashboard.
13. Sidebar collapsible, no search box (⌘K palette still works), collapsed profile centered.
14. Dark + light themes both polished; `npm run build` passes with zero TypeScript errors.
```
