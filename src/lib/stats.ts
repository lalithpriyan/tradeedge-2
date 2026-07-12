import { Trade, Session, tradeScore } from "./types";

export interface StatBundle {
  totalPnl: number;
  totalTrades: number;
  winRate: number; // %
  profitFactor: number;
  avgRR: number;
  expectancy: number; // $ per trade
  wins: number;
  losses: number;
  breakevens: number;
  grossProfit: number;
  grossLoss: number;
  bestTrade: Trade | null;
  worstTrade: Trade | null;
  avgScore: number;
}

const real = (ts: Trade[]) => ts.filter((t) => !t.isDraft);

export function computeStats(trades: Trade[]): StatBundle {
  const ts = real(trades);
  const wins = ts.filter((t) => t.pnl > 0);
  const losses = ts.filter((t) => t.pnl < 0);
  const breakevens = ts.filter((t) => t.pnl === 0);
  const grossProfit = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));
  const totalPnl = grossProfit - grossLoss;
  const decisive = wins.length + losses.length;
  const sorted = [...ts].sort((a, b) => a.pnl - b.pnl);
  return {
    totalPnl,
    totalTrades: ts.length,
    winRate: decisive ? (wins.length / decisive) * 100 : 0,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0,
    avgRR: ts.length ? ts.reduce((s, t) => s + t.rr, 0) / ts.length : 0,
    expectancy: ts.length ? totalPnl / ts.length : 0,
    wins: wins.length,
    losses: losses.length,
    breakevens: breakevens.length,
    grossProfit,
    grossLoss,
    bestTrade: sorted.length ? sorted[sorted.length - 1] : null,
    worstTrade: sorted.length ? sorted[0] : null,
    avgScore: ts.length ? ts.reduce((s, t) => s + tradeScore(t.ratings), 0) / ts.length : 0,
  };
}

export function tradesOn(trades: Trade[], date: string) {
  return real(trades).filter((t) => t.date === date);
}

export function tradesBetween(trades: Trade[], from: string, to: string) {
  return real(trades).filter((t) => t.date >= from && t.date <= to);
}

/** Sorted unique dates with trades */
export function tradedDates(trades: Trade[]): string[] {
  return [...new Set(real(trades).map((t) => t.date))].sort();
}

export interface EquityPoint {
  date: string;
  pnl: number; // daily pnl
  equity: number; // cumulative
}

export function equityCurve(trades: Trade[]): EquityPoint[] {
  const byDate = new Map<string, number>();
  for (const t of real(trades)) byDate.set(t.date, (byDate.get(t.date) ?? 0) + t.pnl);
  const dates = [...byDate.keys()].sort();
  let acc = 0;
  return dates.map((date) => {
    const pnl = byDate.get(date)!;
    acc += pnl;
    return { date, pnl, equity: acc };
  });
}

export function sessionBreakdown(trades: Trade[]) {
  const sessions: Session[] = ["Asia", "London", "New York AM", "New York PM"];
  const total = real(trades).reduce((s, t) => s + Math.abs(t.pnl), 0) || 1;
  return sessions.map((session) => {
    const ts = real(trades).filter((t) => t.session === session);
    const pnl = ts.reduce((s, t) => s + t.pnl, 0);
    const st = computeStats(ts);
    return {
      session,
      pnl,
      trades: ts.length,
      winRate: st.winRate,
      profitFactor: st.profitFactor,
      share: (ts.reduce((s, t) => s + Math.abs(t.pnl), 0) / total) * 100,
    };
  });
}

export function modelBreakdown(trades: Trade[], modelId: string) {
  return computeStats(real(trades).filter((t) => t.modelId === modelId));
}

export function mistakeBreakdown(trades: Trade[]) {
  const map = new Map<string, { count: number; rr: number }>();
  for (const t of real(trades)) {
    for (const m of t.mistakes) {
      const e = map.get(m) ?? { count: 0, rr: 0 };
      e.count += 1;
      e.rr += Math.min(t.rr, 0);
      map.set(m, e);
    }
  }
  return [...map.entries()]
    .map(([tag, e]) => ({ tag, occurrences: e.count, costRR: e.rr }))
    .sort((a, b) => a.costRR - b.costRR);
}

/** % change helper; returns null when previous is 0 */
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}
