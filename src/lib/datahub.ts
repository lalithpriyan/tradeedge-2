/* Data Hub — flexible trading databases with automatic analytics. */

export type FieldType =
  | "text"
  | "longtext"
  | "number"
  | "currency"
  | "percent"
  | "checkbox"
  | "select"
  | "multiselect"
  | "rating"
  | "date"
  | "time"
  | "url"
  | "images"
  | "formula";

export interface DbField {
  id: string;
  name: string;
  type: FieldType;
  options?: string[]; // select / multiselect
  optionColors?: Record<string, string>; // option -> TAG_PALETTE key
  formula?: string; // e.g. "{Reward} / {Risk}"
  width?: number;
}

export interface DbRecord {
  id: string;
  values: Record<string, unknown>; // fieldId -> value
  createdAt: number;
  updatedAt: number;
}

export type ViewKind = "table" | "gallery" | "kanban" | "list" | "calendar";
export type FilterOp = "is" | "is not" | "contains" | ">" | "<" | "=" | "is set" | "is empty";

export interface DbFilter {
  fieldId: string;
  op: FilterOp;
  value: string;
}

export interface DbView {
  id: string;
  name: string;
  kind: ViewKind;
  filters: DbFilter[];
  filterLogic: "and" | "or";
  sortField: string | null;
  sortDir: "asc" | "desc";
  groupField: string | null; // kanban column / calendar date field
  hidden: string[]; // hidden field ids
}

export interface TradingDatabase {
  id: string;
  name: string;
  icon: string; // lucide icon name key from DB_ICONS
  description: string;
  fields: DbField[];
  records: DbRecord[];
  views: DbView[];
  favorite: boolean;
  createdAt: number;
}

export const DB_ICONS = ["Database", "NotebookPen", "FlaskConical", "BrainCircuit", "LineChart", "Newspaper", "GraduationCap", "Target"] as const;

let seq = 0;
export const fid = (p = "f") => `${p}${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export function defaultView(): DbView {
  return { id: fid("v"), name: "Table", kind: "table", filters: [], filterLogic: "and", sortField: null, sortDir: "desc", groupField: null, hidden: [] };
}

/* ---------------- Field library (one-click trading fields) ---------------- */
export const FIELD_LIBRARY: { name: string; type: FieldType; options?: string[]; group: string }[] = [
  { name: "Date", type: "date", group: "Core" },
  { name: "Day", type: "select", options: ["Mon", "Tue", "Wed", "Thu", "Fri"], group: "Core" },
  { name: "Time", type: "time", group: "Core" },
  { name: "Pair", type: "select", options: ["XAUUSD", "EURUSD", "GBPUSD", "NAS100", "US30", "USDJPY", "BTCUSD"], group: "Core" },
  { name: "Market", type: "select", options: ["Forex", "Indices", "Gold", "Crypto", "Stocks"], group: "Core" },
  { name: "Direction", type: "select", options: ["Buy", "Sell"], group: "Core" },
  { name: "Session", type: "select", options: ["Asia", "London", "New York AM", "New York PM"], group: "Core" },
  { name: "Result", type: "select", options: ["Win", "Loss", "Break Even"], group: "Performance" },
  { name: "RR", type: "number", group: "Performance" },
  { name: "Risk", type: "currency", group: "Performance" },
  { name: "Reward", type: "currency", group: "Performance" },
  { name: "Profit/Loss", type: "currency", group: "Performance" },
  { name: "Position Size", type: "number", group: "Performance" },
  { name: "Commission", type: "currency", group: "Performance" },
  { name: "Entry Model", type: "select", options: ["Liquidity Sweep", "Breakout", "CISD", "FVG", "Order Block"], group: "Strategy" },
  { name: "Strategy", type: "select", options: ["Trend", "Reversal", "Range", "News"], group: "Strategy" },
  { name: "Setup", type: "text", group: "Strategy" },
  { name: "Entry Confirmation", type: "multiselect", options: ["BOS", "CHoCH", "SMT", "FVG", "Volume"], group: "Strategy" },
  { name: "Timeframe", type: "select", options: ["1M", "5M", "15M", "1H", "4H", "Daily"], group: "Strategy" },
  { name: "HTF Bias", type: "select", options: ["Bullish", "Bearish", "Neutral"], group: "Strategy" },
  { name: "Psychology", type: "select", options: ["Calm", "Confident", "Fear", "Greed", "FOMO", "Revenge"], group: "Mindset" },
  { name: "Confidence", type: "rating", group: "Mindset" },
  { name: "Execution Rating", type: "rating", group: "Mindset" },
  { name: "Emotions", type: "multiselect", options: ["Patient", "Anxious", "Rushed", "Focused", "Tired"], group: "Mindset" },
  { name: "Mistakes", type: "multiselect", options: ["Early Entry", "Early Exit", "Overtrading", "No Stop", "Revenge"], group: "Mindset" },
  { name: "Rules Followed", type: "checkbox", group: "Mindset" },
  { name: "Notes", type: "longtext", group: "Extras" },
  { name: "Images", type: "images", group: "Extras" },
  { name: "Chart Link", type: "url", group: "Extras" },
  { name: "Win %", type: "percent", group: "Extras" },
];

export function libField(name: string): DbField {
  const l = FIELD_LIBRARY.find((x) => x.name === name)!;
  return { id: fid(), name: l.name, type: l.type, options: l.options ? [...l.options] : undefined };
}

/* ---------------- Templates ---------------- */
export const DB_TEMPLATES: { name: string; icon: string; description: string; fields: string[] }[] = [
  { name: "Trade Journal", icon: "NotebookPen", description: "Full journal — pairs, sessions, RR, psychology and screenshots.", fields: ["Date", "Pair", "Direction", "Session", "Result", "RR", "Risk", "Profit/Loss", "Entry Model", "Confidence", "Mistakes", "Notes", "Images"] },
  { name: "Backtesting Journal", icon: "FlaskConical", description: "Replay & backtest log — models, timeframes, confirmations, outcomes.", fields: ["Date", "Day", "Pair", "Session", "Entry Model", "Timeframe", "HTF Bias", "Entry Confirmation", "Result", "RR", "Notes", "Images"] },
  { name: "Daily Trading Journal", icon: "NotebookPen", description: "One entry per day — bias, execution, lessons.", fields: ["Date", "Day", "Session", "HTF Bias", "Result", "Profit/Loss", "Execution Rating", "Emotions", "Notes"] },
  { name: "Psychology Journal", icon: "BrainCircuit", description: "Track state of mind against outcomes.", fields: ["Date", "Psychology", "Emotions", "Confidence", "Result", "Mistakes", "Notes"] },
  { name: "Strategy Performance", icon: "Target", description: "Compare strategies and setups over time.", fields: ["Date", "Strategy", "Entry Model", "Pair", "Result", "RR", "Profit/Loss", "Notes"] },
  { name: "Market Observations", icon: "Newspaper", description: "Notes, news reactions and levels worth remembering.", fields: ["Date", "Pair", "Market", "Notes", "Chart Link", "Images"] },
  { name: "Learning Journal", icon: "GraduationCap", description: "Concepts studied, sources and takeaways.", fields: ["Date", "Setup", "Notes", "Chart Link", "Confidence"] },
];

/* ---------------- Formula (tiny, safe: numbers, + - * / ( ), {Field} refs) ---------------- */
export function evalFormula(formula: string, rec: DbRecord, fields: DbField[]): number | null {
  let expr = formula.replace(/\{([^}]+)\}/g, (_, name) => {
    const f = fields.find((x) => x.name.toLowerCase() === String(name).trim().toLowerCase());
    const v = f ? Number(rec.values[f.id]) : NaN;
    return Number.isFinite(v) ? String(v) : "NaN";
  });
  if (!/^[\d\s+\-*/().NaN]+$/.test(expr)) return null;
  try {
    const val = new Function(`return (${expr});`)();
    return Number.isFinite(val) ? Math.round(val * 100) / 100 : null;
  } catch {
    return null;
  }
}

export function cellValue(rec: DbRecord, f: DbField, fields: DbField[]): unknown {
  if (f.type === "formula" && f.formula) return evalFormula(f.formula, rec, fields);
  return rec.values[f.id];
}

/* ---------------- Filtering / sorting ---------------- */
export function matches(rec: DbRecord, f: DbFilter, fields: DbField[]): boolean {
  const field = fields.find((x) => x.id === f.fieldId);
  if (!field) return true;
  const raw = cellValue(rec, field, fields);
  const s = raw == null ? "" : Array.isArray(raw) ? raw.join(", ") : String(raw);
  const n = Number(raw);
  switch (f.op) {
    case "is": return s.toLowerCase() === f.value.toLowerCase();
    case "is not": return s.toLowerCase() !== f.value.toLowerCase();
    case "contains": return s.toLowerCase().includes(f.value.toLowerCase());
    case ">": return Number.isFinite(n) && n > Number(f.value);
    case "<": return Number.isFinite(n) && n < Number(f.value);
    case "=": return Number.isFinite(n) && n === Number(f.value);
    case "is set": return s !== "" && s !== "false";
    case "is empty": return s === "";
  }
}

export function applyView(records: DbRecord[], view: DbView, fields: DbField[], search: string): DbRecord[] {
  let out = records;
  if (view.filters.length) {
    out = out.filter((r) =>
      view.filterLogic === "and" ? view.filters.every((f) => matches(r, f, fields)) : view.filters.some((f) => matches(r, f, fields))
    );
  }
  if (search.trim()) {
    const q = search.toLowerCase();
    out = out.filter((r) => fields.some((f) => String(cellValue(r, f, fields) ?? "").toLowerCase().includes(q)));
  }
  if (view.sortField) {
    const f = fields.find((x) => x.id === view.sortField);
    if (f) {
      const dir = view.sortDir === "asc" ? 1 : -1;
      out = [...out].sort((a, b) => {
        const av = cellValue(a, f, fields), bv = cellValue(b, f, fields);
        const an = Number(av), bn = Number(bv);
        if (Number.isFinite(an) && Number.isFinite(bn)) return dir * (an - bn);
        return dir * String(av ?? "").localeCompare(String(bv ?? ""));
      });
    }
  } else {
    out = [...out].sort((a, b) => b.createdAt - a.createdAt);
  }
  return out;
}

/* ---------------- Semantic detection → automatic analytics ---------------- */
export interface Semantics {
  outcome?: DbField; // select with win/loss-ish options
  winValue?: string;
  lossValue?: string;
  pnl?: DbField; // currency
  rr?: DbField; // number named rr
  date?: DbField;
  dims: DbField[]; // categorical dimensions (select)
  numerics: DbField[];
  ratings: DbField[];
}

export function detectSemantics(fields: DbField[]): Semantics {
  const sem: Semantics = { dims: [], numerics: [], ratings: [] };
  for (const f of fields) {
    const n = f.name.toLowerCase();
    if (f.type === "select") {
      const opts = (f.options ?? []).map((o) => o.toLowerCase());
      const win = (f.options ?? [])[opts.findIndex((o) => /win|profit|tp/.test(o))];
      const loss = (f.options ?? [])[opts.findIndex((o) => /loss|sl|lose/.test(o))];
      if (!sem.outcome && win && loss && /result|outcome|p\/?l|w\/?l/.test(n)) {
        sem.outcome = f; sem.winValue = win; sem.lossValue = loss;
      } else if (!sem.outcome && win && loss) {
        sem.outcome = f; sem.winValue = win; sem.lossValue = loss; sem.dims.push(f);
      } else {
        sem.dims.push(f);
      }
    }
    if ((f.type === "currency" || f.type === "number") && !sem.pnl && /p&?l|profit|pnl|net/.test(n)) sem.pnl = f;
    else if (f.type === "number" && !sem.rr && /^rr$|r:r|r multiple|risk.?reward/.test(n)) sem.rr = f;
    else if (f.type === "number" || f.type === "currency" || f.type === "percent" || f.type === "formula") sem.numerics.push(f);
    if (f.type === "rating") sem.ratings.push(f);
    if (f.type === "date" && !sem.date) sem.date = f;
  }
  return sem;
}

export interface HubStats {
  total: number;
  winRate: number | null;
  wins: number;
  losses: number;
  netPnl: number | null;
  avgRR: number | null;
  bestDay: { date: string; pnl: number } | null;
  worstDay: { date: string; pnl: number } | null;
  streakW: number;
  streakL: number;
  numericAvgs: { field: DbField; avg: number; sum: number; min: number; max: number }[];
}

export function computeHubStats(records: DbRecord[], fields: DbField[]): HubStats {
  const sem = detectSemantics(fields);
  const total = records.length;
  let wins = 0, losses = 0;
  if (sem.outcome) {
    for (const r of records) {
      const v = String(r.values[sem.outcome.id] ?? "").toLowerCase();
      if (v === sem.winValue?.toLowerCase()) wins++;
      else if (v === sem.lossValue?.toLowerCase()) losses++;
    }
  }
  const pnlOf = (r: DbRecord) => (sem.pnl ? Number(r.values[sem.pnl.id]) || 0 : 0);
  const netPnl = sem.pnl ? records.reduce((s, r) => s + pnlOf(r), 0) : null;
  const rrs = sem.rr ? records.map((r) => Number(r.values[sem.rr!.id])).filter(Number.isFinite) : [];
  // best/worst day
  let bestDay: HubStats["bestDay"] = null, worstDay: HubStats["worstDay"] = null;
  if (sem.pnl && sem.date) {
    const byDay = new Map<string, number>();
    for (const r of records) {
      const d = String(r.values[sem.date.id] ?? "");
      if (d) byDay.set(d, (byDay.get(d) ?? 0) + pnlOf(r));
    }
    for (const [date, pnl] of byDay) {
      if (!bestDay || pnl > bestDay.pnl) bestDay = { date, pnl };
      if (!worstDay || pnl < worstDay.pnl) worstDay = { date, pnl };
    }
  }
  // streaks (chronological by date else createdAt)
  let curW = 0, curL = 0, streakW = 0, streakL = 0;
  if (sem.outcome) {
    const seq = [...records].sort((a, b) =>
      sem.date ? String(a.values[sem.date!.id] ?? "").localeCompare(String(b.values[sem.date!.id] ?? "")) : a.createdAt - b.createdAt
    );
    for (const r of seq) {
      const v = String(r.values[sem.outcome.id] ?? "").toLowerCase();
      if (v === sem.winValue?.toLowerCase()) { curW++; curL = 0; }
      else if (v === sem.lossValue?.toLowerCase()) { curL++; curW = 0; }
      streakW = Math.max(streakW, curW);
      streakL = Math.max(streakL, curL);
    }
  }
  const numericAvgs = [...sem.numerics, ...(sem.rr ? [sem.rr] : [])].slice(0, 4).map((field) => {
    const vals = records.map((r) => Number(cellValue(r, field, fields))).filter(Number.isFinite);
    const sum = vals.reduce((s, v) => s + v, 0);
    return { field, avg: vals.length ? sum / vals.length : 0, sum, min: Math.min(...vals, 0), max: Math.max(...vals, 0) };
  });
  return {
    total,
    winRate: wins + losses > 0 ? (wins / (wins + losses)) * 100 : null,
    wins, losses, netPnl,
    avgRR: rrs.length ? rrs.reduce((s, v) => s + v, 0) / rrs.length : null,
    bestDay, worstDay, streakW, streakL, numericAvgs,
  };
}

/** Per-dimension breakdown: win rate / pnl / count per option of each select field. */
export function dimBreakdown(records: DbRecord[], fields: DbField[], dim: DbField) {
  const sem = detectSemantics(fields);
  const map = new Map<string, { count: number; wins: number; losses: number; pnl: number; rr: number; rrN: number }>();
  for (const r of records) {
    const key = String(r.values[dim.id] ?? "").trim();
    if (!key) continue;
    const e = map.get(key) ?? { count: 0, wins: 0, losses: 0, pnl: 0, rr: 0, rrN: 0 };
    e.count++;
    if (sem.outcome) {
      const v = String(r.values[sem.outcome.id] ?? "").toLowerCase();
      if (v === sem.winValue?.toLowerCase()) e.wins++;
      else if (v === sem.lossValue?.toLowerCase()) e.losses++;
    }
    if (sem.pnl) e.pnl += Number(r.values[sem.pnl.id]) || 0;
    if (sem.rr) { const rv = Number(r.values[sem.rr.id]); if (Number.isFinite(rv)) { e.rr += rv; e.rrN++; } }
    map.set(key, e);
  }
  return [...map.entries()].map(([option, e]) => ({
    option, count: e.count,
    winRate: e.wins + e.losses ? (e.wins / (e.wins + e.losses)) * 100 : null,
    pnl: e.pnl, avgRR: e.rrN ? e.rr / e.rrN : null,
  })).sort((a, b) => b.count - a.count);
}

/** Rule-based intelligent insights across all dimensions. */
export function hubInsights(records: DbRecord[], fields: DbField[]): string[] {
  const sem = detectSemantics(fields);
  const out: string[] = [];
  if (records.length < 5) return out;
  for (const dim of sem.dims.slice(0, 6)) {
    const rows = dimBreakdown(records, fields, dim).filter((r) => r.count >= 3);
    if (rows.length < 2) continue;
    if (sem.outcome) {
      const byWr = [...rows].filter((r) => r.winRate != null).sort((a, b) => b.winRate! - a.winRate!);
      if (byWr.length >= 2 && byWr[0].winRate! - byWr[byWr.length - 1].winRate! >= 15) {
        out.push(`Your win rate is highest when ${dim.name} is “${byWr[0].option}” (${byWr[0].winRate!.toFixed(0)}%) and lowest at “${byWr[byWr.length - 1].option}” (${byWr[byWr.length - 1].winRate!.toFixed(0)}%).`);
      }
    }
    if (sem.pnl) {
      const byPnl = [...rows].sort((a, b) => b.pnl - a.pnl);
      if (byPnl[byPnl.length - 1].pnl < 0) {
        out.push(`“${byPnl[byPnl.length - 1].option}” (${dim.name}) is net negative across ${byPnl[byPnl.length - 1].count} records — consider cutting it.`);
      }
    }
    if (sem.rr) {
      const byRR = [...rows].filter((r) => r.avgRR != null).sort((a, b) => b.avgRR! - a.avgRR!);
      if (byRR.length >= 2 && byRR[0].avgRR! - byRR[byRR.length - 1].avgRR! >= 0.8) {
        out.push(`${dim.name} “${byRR[0].option}” produces your highest average RR (${byRR[0].avgRR!.toFixed(2)}).`);
      }
    }
  }
  // rating correlation vs outcome
  if (sem.outcome && sem.ratings[0]) {
    const f = sem.ratings[0];
    const w: number[] = [], l: number[] = [];
    for (const r of records) {
      const v = Number(r.values[f.id]);
      if (!Number.isFinite(v)) continue;
      const o = String(r.values[sem.outcome.id] ?? "").toLowerCase();
      if (o === sem.winValue?.toLowerCase()) w.push(v);
      else if (o === sem.lossValue?.toLowerCase()) l.push(v);
    }
    if (w.length >= 3 && l.length >= 3) {
      const aw = w.reduce((s, v) => s + v, 0) / w.length, al = l.reduce((s, v) => s + v, 0) / l.length;
      if (aw - al >= 0.6) out.push(`Higher ${f.name} strongly correlates with winning — wins average ${aw.toFixed(1)}/5 vs ${al.toFixed(1)}/5 on losses.`);
    }
  }
  const st = computeHubStats(records, fields);
  if (st.streakL >= 3) out.push(`Longest losing streak is ${st.streakL} — define a stop-after-losses rule to protect the account.`);
  return out.slice(0, 5);
}

/* ---------------- CSV ---------------- */
export function toCsv(db: TradingDatabase): string {
  const head = db.fields.map((f) => `"${f.name.replaceAll('"', '""')}"`).join(",");
  const rows = db.records.map((r) =>
    db.fields.map((f) => {
      const v = cellValue(r, f, db.fields);
      const s = v == null ? "" : Array.isArray(v) ? (f.type === "images" ? `${v.length} image(s)` : v.join("; ")) : String(v);
      return `"${s.replaceAll('"', '""')}"`;
    }).join(",")
  );
  return [head, ...rows].join("\n");
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cur = "", inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur); cur = "";
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
    } else cur += c;
  }
  row.push(cur);
  if (row.some((x) => x !== "")) rows.push(row);
  return rows;
}

/* ---------------- Demo seed database ---------------- */
export function seedDatabase(): TradingDatabase {
  const tmpl = DB_TEMPLATES[1]; // Backtesting Journal
  const fields = [...tmpl.fields.map(libField), libField("Profit/Loss")];
  const by = (n: string) => fields.find((f) => f.name === n)!;
  const rand = (() => { let s = 42; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  const records: DbRecord[] = [];
  const start = Date.now() - 45 * 864e5;
  for (let i = 0; i < 18; i++) {
    const d = new Date(start + i * 2.2 * 864e5);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    const win = rand() < 0.6;
    records.push({
      id: fid("r"),
      createdAt: d.getTime(),
      updatedAt: d.getTime(),
      values: {
        [by("Date").id]: d.toISOString().slice(0, 10),
        [by("Day").id]: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()],
        [by("Pair").id]: pick(["NAS100", "XAUUSD", "EURUSD", "US30"]),
        [by("Session").id]: pick(["London", "New York AM", "New York PM", "Asia"]),
        [by("Entry Model").id]: pick(["Liquidity Sweep", "CISD", "FVG", "Breakout"]),
        [by("Timeframe").id]: pick(["5M", "15M", "1H"]),
        [by("HTF Bias").id]: pick(["Bullish", "Bearish", "Neutral"]),
        [by("Entry Confirmation").id]: [pick(["BOS", "SMT", "CHoCH"]), ...(rand() < 0.4 ? ["FVG"] : [])],
        [by("Result").id]: win ? "Win" : rand() < 0.15 ? "Break Even" : "Loss",
        [by("RR").id]: win ? +(1 + rand() * 3).toFixed(1) : -1,
        [by("Profit/Loss").id]: win ? Math.round((100 + rand() * 300)) : -100,
        [by("Notes").id]: win ? pick(["Clean sweep of Asia low into 5M CISD.", "Textbook entry, held to target.", "SMT confirmed at the high."]) : pick(["Entered before confirmation.", "Chopped out in lunch hours.", "Wrong HTF bias."]),
      },
    });
  }
  return {
    id: "db-demo",
    name: "Backtesting Journal",
    icon: tmpl.icon,
    description: tmpl.description,
    fields,
    records,
    views: [defaultView()],
    favorite: true,
    createdAt: Date.now(),
  };
}
