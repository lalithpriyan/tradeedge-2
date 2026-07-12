import { Trade, TradingModel, RatingBlock } from "./types";
import { computeStats, sessionBreakdown, mistakeBreakdown } from "./stats";

export interface InsightLine {
  tone: "good" | "warn" | "bad" | "info";
  text: string;
}

/** Headline insight for the dashboard */
export function dashboardInsight(trades: Trade[], models: TradingModel[]) {
  const sessions = sessionBreakdown(trades).filter((s) => s.trades > 0);
  const bestSession = [...sessions].sort((a, b) => b.pnl - a.pnl)[0];
  const byModel = models
    .map((m) => ({ m, st: computeStats(trades.filter((t) => t.modelId === m.id)) }))
    .filter((x) => x.st.totalTrades > 0)
    .sort((a, b) => b.st.totalPnl - a.st.totalPnl)[0];
  if (!bestSession || !byModel) {
    return { session: null as string | null, setup: null as string | null };
  }
  return { session: bestSession.session, setup: byModel.m.name };
}

/** Per-trade insight lines shown on Add Trade / Trade Detail */
export function tradeInsight(r: RatingBlock, rr: number): { lines: InsightLine[]; suggestion: string } {
  const lines: InsightLine[] = [];
  const score = ((r.technical + r.risk + r.psychology + r.rules) / 20) * 100;
  if (score >= 75) lines.push({ tone: "good", text: "Strong trade overall with solid execution." });
  else if (score >= 50) lines.push({ tone: "info", text: "Decent trade with room to tighten execution." });
  else lines.push({ tone: "bad", text: "Weak execution — review this trade carefully." });

  const dims: [keyof RatingBlock, string][] = [
    ["risk", "Risk management"],
    ["technical", "Technical setup"],
    ["psychology", "Psychology"],
    ["rules", "Rule adherence"],
  ];
  const rated = dims.map(([k, label]) => ({ label, v: r[k] as number }));
  const best = [...rated].sort((a, b) => b.v - a.v)[0];
  const worst = [...rated].sort((a, b) => a.v - b.v)[0];
  if (best.v >= 4) lines.push({ tone: "good", text: `${best.label} was excellent.` });
  if (worst.v <= 3) lines.push({ tone: "warn", text: `${worst.label} could be improved.` });
  if (rr < 0 && r.rules >= 4)
    lines.push({ tone: "info", text: "Loss taken within your rules — that's a good loss." });

  const suggestion =
    worst.label === "Psychology"
      ? "Wait for full confirmation before entry."
      : worst.label === "Rule adherence"
      ? "Re-read your rule sheet before the next session."
      : worst.label === "Technical setup"
      ? "Only take setups that match a saved model checklist."
      : "Keep position sizing fixed at 1% risk.";
  return { lines, suggestion };
}

/** Daily insight for the calendar day view */
export function dailyInsight(trades: Trade[]): { headline: string; lines: InsightLine[]; discipline: number } {
  const st = computeStats(trades);
  const lines: InsightLine[] = [];
  const mistakes = mistakeBreakdown(trades);
  if (st.totalTrades === 0) return { headline: "No trades today.", lines, discipline: 0 };

  lines.push({
    tone: st.winRate >= 60 ? "good" : st.winRate >= 40 ? "info" : "warn",
    text: `${st.winRate.toFixed(2)}% win rate.`,
  });
  const sessions = sessionBreakdown(trades).filter((s) => s.trades > 0).sort((a, b) => b.pnl - a.pnl);
  if (sessions[0] && sessions[0].pnl > 0)
    lines.push({ tone: "good", text: `Most profits came from ${sessions[0].session} session trades.` });
  if (mistakes.length === 0) lines.push({ tone: "good", text: "No rule violations detected." });
  else lines.push({ tone: "warn", text: `Watch out for ${mistakes[0].tag.toLowerCase()} (${mistakes[0].occurrences}x).` });

  const avgScore = st.avgScore;
  const discipline = Math.round(Math.min(10, avgScore / 10 + (mistakes.length === 0 ? 1 : 0)) * 10) / 10;
  const headline =
    st.totalPnl > 0 && avgScore >= 70
      ? "Excellent execution today."
      : st.totalPnl > 0
      ? "Profitable day — keep refining execution."
      : avgScore >= 70
      ? "Red day but disciplined execution. Process over outcome."
      : "Tough day. Review each trade before the next session.";
  return { headline, lines, discipline };
}

/** Period insight for month/week calendar views */
export function periodInsight(
  current: Trade[],
  previous: Trade[],
  label: string
): { lines: string[]; discipline: number } {
  const cur = computeStats(current);
  const prev = computeStats(previous);
  const lines: string[] = [];
  if (cur.totalTrades === 0) return { lines: ["No trades in this period yet."], discipline: 0 };

  const wrDelta = cur.winRate - prev.winRate;
  if (prev.totalTrades > 0 && Math.abs(wrDelta) >= 1) {
    lines.push(
      wrDelta > 0
        ? `Strong ${label}! Your win rate improved by ${wrDelta.toFixed(2)}% compared to the previous ${label}.`
        : `Win rate dropped ${Math.abs(wrDelta).toFixed(2)}% vs the previous ${label}. Review your losing setups.`
    );
  } else {
    lines.push(cur.totalPnl >= 0 ? `Solid ${label} with consistent execution.` : `Challenging ${label} — focus on A+ setups only.`);
  }
  const sessions = sessionBreakdown(current).filter((s) => s.trades > 0).sort((a, b) => b.pnl - a.pnl);
  if (sessions[0]) lines.push(`Most profits came from ${sessions[0].session} session setups.`);
  const mist = mistakeBreakdown(current);
  if (mist[0]) lines.push(`Focus on eliminating ${mist[0].tag.toLowerCase()} — it cost ${Math.abs(mist[0].costRR).toFixed(2)} RR.`);
  else lines.push("Discipline was excellent — no recurring mistakes detected.");

  const discipline = Math.round(Math.min(10, cur.avgScore / 10 + (mist.length === 0 ? 1 : 0.3)) * 10) / 10;
  return { lines, discipline };
}

/** Model comparison insights */
export function modelInsights(trades: Trade[], models: TradingModel[]) {
  const rows = models
    .map((m) => ({ m, st: computeStats(trades.filter((t) => t.modelId === m.id)) }))
    .filter((x) => x.st.totalTrades > 0);
  if (rows.length === 0) return [];
  const byPnl = [...rows].sort((a, b) => b.st.totalPnl - a.st.totalPnl);
  const byWr = [...rows].sort((a, b) => b.st.winRate - a.st.winRate);
  const byRR = [...rows].sort((a, b) => b.st.avgRR - a.st.avgRR);
  const weakest = byPnl[byPnl.length - 1];
  const out = [
    { icon: "trophy", label: "Best Performing Model", name: byPnl[0].m.name, note: "Highest total PnL and strong consistency." },
    { icon: "target", label: "Highest Win Rate", name: byWr[0].m.name, note: `Excellent win rate of ${byWr[0].st.winRate.toFixed(0)}%.` },
    { icon: "trend", label: "Highest Average RR", name: byRR[0].m.name, note: `Average RR of ${byRR[0].st.avgRR.toFixed(1)}.` },
  ];
  if (rows.length > 1)
    out.push({ icon: "alert", label: "Weakest Model", name: weakest.m.name, note: "Lower win rate and RR compared to others." });
  out.push({
    icon: "bulb",
    label: "Recommendation",
    name: "",
    note: `Focus more on ${byPnl[0].m.name}${byWr[0].m.name !== byPnl[0].m.name ? ` and ${byWr[0].m.name}` : ""} setups.`,
  });
  return out;
}
