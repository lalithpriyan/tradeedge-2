import {
  Account,
  JournalNote,
  Rule,
  RuleSection,
  Session,
  Trade,
  TradingModel,
  MISTAKE_TAGS,
  PAIRS,
} from "./types";

// Deterministic RNG so demo data is stable across reloads
function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry32(20250515);
const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
const range = (min: number, max: number) => min + rnd() * (max - min);
const irange = (min: number, max: number) => Math.floor(range(min, max + 1));

export const SEED_MODELS: TradingModel[] = [
  {
    id: "m-liquidity-sweep",
    name: "Liquidity Sweep",
    category: "Trend Continuation",
    description:
      "Price sweeps a liquidity pool (equal highs/lows or session extreme), then reverses through a Fair Value Gap with a Break of Structure confirming direction.",
    checklist: [
      "Identify liquidity pool (equal highs/lows, session high/low)",
      "Wait for the sweep and rejection wick",
      "Confirm FVG forms on displacement",
      "Enter on BOS confirmation, stop below sweep low",
      "Target opposing liquidity at minimum 2R",
    ],
    starred: true,
    createdAt: Date.now() - 200 * 864e5,
  },
  {
    id: "m-breakout",
    name: "Breakout",
    category: "Breakout",
    description:
      "Consolidation range breakout with volume expansion. Enter on retest of the broken level holding as support/resistance.",
    checklist: [
      "Range identified with 3+ touches per side",
      "Breakout candle closes outside range",
      "Wait for retest of broken level",
      "Stop beyond the range midpoint",
    ],
    starred: false,
    createdAt: Date.now() - 180 * 864e5,
  },
  {
    id: "m-trend-continuation",
    name: "Trend Continuation",
    category: "Trend Following",
    description:
      "Pullback entry in an established trend. Higher-timeframe bias aligned, entry at discount/premium zone with momentum confirmation.",
    checklist: [
      "HTF trend clearly defined (HH/HL or LL/LH)",
      "Pullback into 0.5–0.705 retracement zone",
      "LTF shift in structure at the zone",
      "Trail stops behind swing points",
    ],
    starred: false,
    createdAt: Date.now() - 160 * 864e5,
  },
  {
    id: "m-retracement",
    name: "Retracement",
    category: "Pullback Setup",
    description:
      "Deep retracement into an order block after impulsive move. Requires confluence with a key level and session timing.",
    checklist: [
      "Impulsive leg with clear order block origin",
      "61.8% retracement confluence",
      "Session timing filter (London/NY open)",
      "Reduced size on counter-session entries",
    ],
    starred: false,
    createdAt: Date.now() - 120 * 864e5,
  },
  {
    id: "m-range-trading",
    name: "Range Trading",
    category: "Sideways Market",
    description:
      "Fade the extremes of an established range. Buy support, sell resistance, exit at the midpoint or opposite side.",
    checklist: [
      "Range validated with 2+ rejections per side",
      "No pending high-impact news",
      "Enter only at outer third of the range",
      "Hard stop beyond the range extreme",
    ],
    starred: false,
    createdAt: Date.now() - 90 * 864e5,
  },
];

export const SEED_SECTIONS: RuleSection[] = [
  { id: "sec1", name: "Risk Management", order: 0 },
  { id: "sec2", name: "Entry Criteria", order: 1 },
  { id: "sec3", name: "Session & Timing", order: 2 },
  { id: "sec4", name: "Psychology", order: 3 },
];

export const SEED_RULES: Rule[] = [
  { id: "r1", sectionId: "sec1", text: "Never risk more than 1% of account per trade", order: 0, checked: false, createdAt: 1 },
  { id: "r2", sectionId: "sec1", text: "Always set stop loss before entry", order: 1, checked: false, createdAt: 2 },
  { id: "r3", sectionId: "sec1", text: "Maximum 3 trades per day", order: 2, checked: false, createdAt: 3 },
  { id: "r4", sectionId: "sec1", text: "Stop trading after 2 consecutive losses", order: 3, checked: false, createdAt: 4 },
  { id: "r5", sectionId: "sec2", text: "Only trade A+ setups matching a saved model", order: 0, checked: false, createdAt: 5 },
  { id: "r6", sectionId: "sec2", text: "Wait for full confirmation (BOS) before entry", order: 1, checked: false, createdAt: 6 },
  { id: "r7", sectionId: "sec2", text: "Minimum 2:1 reward-to-risk before entering", order: 2, checked: false, createdAt: 7 },
  { id: "r8", sectionId: "sec3", text: "Trade only London and New York sessions", order: 0, checked: false, createdAt: 8 },
  { id: "r9", sectionId: "sec3", text: "No trades 15 minutes before red-folder news", order: 1, checked: false, createdAt: 9 },
  { id: "r10", sectionId: "sec4", text: "No revenge trading after a loss", order: 0, checked: false, createdAt: 10 },
  { id: "r11", sectionId: "sec4", text: "Journal every trade the same day", order: 1, checked: false, createdAt: 11 },
  { id: "r12", sectionId: "sec4", text: "Walk away after hitting daily profit target", order: 2, checked: false, createdAt: 12 },
];

export const SEED_ACCOUNTS: Account[] = [
  { id: "acc-main", name: "Main", size: 50000, currency: "$", currencyCode: "USD", createdAt: 1 },
  { id: "acc-funded", name: "Funded 25K", size: 25000, currency: "$", currencyCode: "USD", createdAt: 2 },
];

const SESSION_TIMES: Record<Session, [number, number]> = {
  Asia: [1, 6],
  London: [8, 12],
  "New York AM": [13, 15],
  "New York PM": [15, 19],
};

function isoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function generateSeedTrades(): Trade[] {
  const trades: Trade[] = [];
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - 120);
  let id = 1;

  const modelWeights: [string, number][] = [
    ["m-liquidity-sweep", 0.34],
    ["m-breakout", 0.2],
    ["m-trend-continuation", 0.18],
    ["m-retracement", 0.16],
    ["m-range-trading", 0.12],
  ];
  const pickModel = () => {
    const r = rnd();
    let acc = 0;
    for (const [m, w] of modelWeights) {
      acc += w;
      if (r < acc) return m;
    }
    return "m-liquidity-sweep";
  };
  // Per-model edge (win prob, avg win RR)
  const modelEdge: Record<string, [number, number]> = {
    "m-liquidity-sweep": [0.62, 2.4],
    "m-breakout": [0.55, 2.0],
    "m-trend-continuation": [0.66, 2.7],
    "m-retracement": [0.57, 2.1],
    "m-range-trading": [0.48, 1.5],
  };

  for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
    const dow = d.getDay();
    if (dow === 0 || dow === 6) continue; // weekends off
    if (rnd() < 0.28) continue; // no-trade days
    const n = rnd() < 0.12 ? irange(4, 6) : irange(1, 3);
    const date = isoDate(d);

    for (let i = 0; i < n; i++) {
      const modelId = pickModel();
      const [winP, avgWin] = modelEdge[modelId];
      const session: Session = rnd() < 0.48 ? "London" : rnd() < 0.55 ? "New York AM" : rnd() < 0.6 ? "New York PM" : "Asia";
      const sessBoost = session === "London" ? 0.06 : session === "Asia" ? -0.08 : 0;
      const win = rnd() < winP + sessBoost;
      const breakeven = !win && rnd() < 0.09;
      const pairInfo = pick(PAIRS.slice(0, 6));
      const risk = pick([100, 100, 100, 150, 200]);
      const rr = breakeven ? 0 : win ? +range(avgWin * 0.5, avgWin * 1.5).toFixed(2) : -+range(0.5, 1.1).toFixed(2);
      const pnl = +(rr * risk).toFixed(2);
      const [h0, h1] = SESSION_TIMES[session];
      const eh = irange(h0, h1);
      const em = pick([0, 5, 15, 20, 30, 45]);
      const durMin = irange(20, 180);
      const exitTotal = eh * 60 + em + durMin;
      const xh = Math.floor(exitTotal / 60) % 24;
      const xm = exitTotal % 60;
      const base =
        pairInfo.symbol === "XAUUSD" ? 2330 : pairInfo.symbol === "NAS100" ? 18500 : pairInfo.symbol === "US30" ? 39200 : 1.08;
      const move = base * range(0.001, 0.004) * (win ? 1 : -0.5);
      const dir = rnd() < 0.62 ? "Buy" : "Sell";
      const entryPrice = +(base * range(0.995, 1.005)).toFixed(base > 100 ? 2 : 5);
      const exitPrice = +((dir === "Buy" ? entryPrice + move : entryPrice - move)).toFixed(base > 100 ? 2 : 5);

      const good = win || breakeven;
      const ratings = {
        technical: good ? irange(3, 5) : irange(2, 4),
        risk: irange(3, 5),
        psychology: good ? irange(3, 5) : irange(1, 4),
        rules: good ? irange(3, 5) : irange(2, 4),
        technicalNote: good && rnd() < 0.4 ? "Structure was clear and the setup aligned with the HTF bias. Entry on confirmation." : undefined,
        riskNote: rnd() < 0.3 ? "Risked 1% as planned. Stop placed below the liquidity level." : undefined,
        psychologyNote: !good && rnd() < 0.5 ? "Felt impatient before the session open and entered slightly early." : undefined,
        rulesNote: !good && rnd() < 0.4 ? "Skipped the confirmation rule. Need to wait for full BOS." : undefined,
      };

      const mistakes: string[] = [];
      if (!good) {
        if (rnd() < 0.35) mistakes.push(pick(MISTAKE_TAGS.slice(0, 4)));
        if (rnd() < 0.15) mistakes.push(pick(MISTAKE_TAGS.slice(4)));
      } else if (rnd() < 0.08) {
        mistakes.push("Early Exit");
      }

      trades.push({
        id: `t${id++}`,
        accountId: rnd() < 0.75 ? "acc-main" : "acc-funded",
        pair: pairInfo.symbol,
        pairName: pairInfo.name,
        direction: dir,
        date,
        session,
        result: breakeven ? "Break Even" : win ? "Take Profit" : rnd() < 0.85 ? "Stop Loss" : "Manual Close",
        rr,
        risk,
        pnl,
        entryPrice,
        exitPrice,
        entryTime: `${String(eh).padStart(2, "0")}:${String(em).padStart(2, "0")}`,
        exitTime: `${String(xh).padStart(2, "0")}:${String(xm).padStart(2, "0")}`,
        modelId,
        ratings,
        screenshots: [],
        mistakes: [...new Set(mistakes)],
        createdAt: d.getTime() + i,
      });
    }
  }
  return trades;
}

export function generateSeedJournalNotes(trades: Trade[]): JournalNote[] {
  const notes: JournalNote[] = [];
  let order = { technical: 0, risk: 0, psychology: 0 };
  for (const t of trades) {
    const push = (category: "technical" | "risk" | "psychology", text?: string) => {
      if (!text) return;
      notes.push({
        id: `n${notes.length + 1}`,
        tradeId: t.id,
        category,
        text,
        order: order[category]++,
        createdAt: t.createdAt,
      });
    };
    push("technical", t.ratings.technicalNote);
    push("risk", t.ratings.riskNote);
    push("psychology", t.ratings.psychologyNote);
  }
  return notes;
}
