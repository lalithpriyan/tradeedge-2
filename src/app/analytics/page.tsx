"use client";

import * as React from "react";
import {
  BrainCircuit,
  CalendarDays,
  ChartColumn,
  CircleDollarSign,
  Clock,
  Globe,
  OctagonAlert,
  Target,
  TrendingUp,
} from "lucide-react";
import { useTradeStore, useHydrated, useActiveTrades, useActiveAccount } from "@/lib/store";
import { computeStats, equityCurve, mistakeBreakdown, sessionBreakdown } from "@/lib/stats";
import { tradeScore } from "@/lib/types";
import { cn, fmtMoney, pnlColor } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { CardHeader, EmptyState } from "@/components/ui/primitives";
import { SessionBarChart, HBar, EquityChart, PnlLineChart } from "@/components/ui/charts";
import { MISTAKE_TAGS } from "@/lib/types";
import { AiCard } from "@/components/ui/ai-card";

export default function AnalyticsPage() {
  const hydrated = useHydrated();
  const trades = useActiveTrades();
  useActiveAccount();
  const models = useTradeStore((s) => s.models);
  const real = React.useMemo(() => trades.filter((t) => !t.isDraft), [trades]);
  const st = computeStats(real);

  const sessions = sessionBreakdown(real).filter((s) => s.trades > 0);

  const byPair = React.useMemo(() => {
    const pairs = [...new Set(real.map((t) => t.pair))];
    return pairs
      .map((p) => ({ pair: p, st: computeStats(real.filter((t) => t.pair === p)) }))
      .sort((a, b) => b.st.totalPnl - a.st.totalPnl);
  }, [real]);

  const byDow = React.useMemo(() => {
    const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return names
      .map((name, i) => {
        const ts = real.filter((t) => new Date(t.date + "T00:00:00").getDay() === i);
        return { name, pnl: ts.reduce((s, t) => s + t.pnl, 0), trades: ts.length };
      })
      .filter((d) => d.trades > 0);
  }, [real]);

  const byHour = React.useMemo(() => {
    const map = new Map<number, number>();
    for (const t of real) {
      const h = parseInt(t.entryTime.split(":")[0], 10);
      map.set(h, (map.get(h) ?? 0) + t.pnl);
    }
    return [...map.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([h, pnl]) => ({ name: `${h}:00`, pnl }));
  }, [real]);

  const scoreSplit = React.useMemo(() => {
    const wins = real.filter((t) => t.pnl > 0);
    const losses = real.filter((t) => t.pnl < 0);
    const avg = (ts: typeof real) => (ts.length ? ts.reduce((s, t) => s + tradeScore(t.ratings), 0) / ts.length : 0);
    return { win: avg(wins), loss: avg(losses) };
  }, [real]);

  const mistakes = mistakeBreakdown(real);
  const maxMistakeCost = Math.max(...mistakes.map((m) => Math.abs(m.costRR)), 1);

  /* Drawdown (underwater) series */
  const underwater = React.useMemo(() => {
    const curve = equityCurve(real);
    let peak = 0;
    return curve.map((p) => {
      peak = Math.max(peak, p.equity);
      return { label: new Date(p.date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }), value: +(p.equity - peak).toFixed(0) };
    });
  }, [real]);
  const maxDD = Math.min(...underwater.map((u) => u.value), 0);

  /* Streaks */
  const streaks = React.useMemo(() => {
    const seq = [...real].sort((a, b) => (a.date + a.entryTime).localeCompare(b.date + b.entryTime));
    let curW = 0, curL = 0, maxW = 0, maxL = 0;
    let afterLossPnl = 0, afterLossN = 0, prevLoss = false;
    for (const t of seq) {
      if (prevLoss) { afterLossPnl += t.pnl; afterLossN++; }
      if (t.pnl > 0) { curW++; curL = 0; } else if (t.pnl < 0) { curL++; curW = 0; }
      maxW = Math.max(maxW, curW);
      maxL = Math.max(maxL, curL);
      prevLoss = t.pnl < 0;
    }
    return { maxW, maxL, curW, curL, afterLossAvg: afterLossN ? afterLossPnl / afterLossN : 0 };
  }, [real]);

  /* What-if simulator */
  const [excluded, setExcluded] = React.useState<string[]>([]);
  const whatIf = React.useMemo(() => {
    const kept = real.filter((t) => !t.mistakes.some((m) => excluded.includes(m)));
    const curve = equityCurve(kept).map((p) => ({ label: new Date(p.date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }), equity: p.equity }));
    return { st: computeStats(kept), curve, removed: real.length - kept.length };
  }, [real, excluded]);
  const usedTags = MISTAKE_TAGS.filter((m) => real.some((t) => t.mistakes.includes(m)));

  const rrBuckets = React.useMemo(() => {
    const buckets = [
      { label: "< -1R", min: -Infinity, max: -1 },
      { label: "-1R to 0", min: -1, max: 0 },
      { label: "0 to 1R", min: 0, max: 1 },
      { label: "1R to 2R", min: 1, max: 2 },
      { label: "2R to 3R", min: 2, max: 3 },
      { label: "> 3R", min: 3, max: Infinity },
    ];
    return buckets.map((b) => ({
      name: b.label,
      pnl: real.filter((t) => t.rr > b.min && t.rr <= b.max).length,
      color: b.max <= 0 ? "var(--loss)" : "var(--profit)",
    }));
  }, [real]);

  if (!hydrated) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;

  if (real.length === 0)
    return (
      <div className="mx-auto max-w-[1300px]">
        <PageHeader title="Analytics" subtitle="The full picture of your trading edge." />
        <div className="card">
          <EmptyState icon={<ChartColumn />} title="No data to analyze yet" hint="Log some trades and this page will light up." />
        </div>
      </div>
    );

  const th = "px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-faint-foreground";
  const td = "px-4 py-2.5";

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader title="Analytics" subtitle="The full picture of your trading edge." />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard icon={<CircleDollarSign />} label="All-Time P&L" accent="primary" value={<span className={pnlColor(st.totalPnl)}>{fmtMoney(st.totalPnl)}</span>} />
        <StatCard icon={<Target />} label="Win Rate" accent="profit" value={`${st.winRate.toFixed(2)}%`} />
        <StatCard icon={<TrendingUp />} label="Profit Factor" accent="blue" value={Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : "∞"} />
        <StatCard icon={<BrainCircuit />} label="Avg Execution Score" accent="pink" value={st.avgScore.toFixed(0)} />
      </div>

      {/* Drawdown + streaks */}
      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_320px]">
        <div className="card p-5">
          <CardHeader
            title="Drawdown (Underwater Curve)"
            action={<span className="num text-sm font-semibold text-loss">{fmtMoney(maxDD, { decimals: 0 })} max</span>}
          />
          {underwater.length > 1 ? (
            <PnlLineChart data={underwater} height={200} color="var(--loss)" />
          ) : (
            <EmptyState title="Not enough data" />
          )}
          <p className="mt-2 text-xs text-faint-foreground">Distance below your equity peak over time — the honest picture of pain endured.</p>
        </div>
        <div className="card p-5">
          <CardHeader title="Streaks & Tilt" />
          <ul className="space-y-3 text-[13px]">
            <li className="flex items-center justify-between">
              <span className="text-muted-foreground">Longest win streak</span>
              <span className="num font-semibold text-profit">{streaks.maxW}</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-muted-foreground">Longest losing streak</span>
              <span className="num font-semibold text-loss">{streaks.maxL}</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-muted-foreground">Current streak</span>
              <span className={cn("num font-semibold", streaks.curW > 0 ? "text-profit" : streaks.curL > 0 ? "text-loss" : "")}>
                {streaks.curW > 0 ? `${streaks.curW} wins` : streaks.curL > 0 ? `${streaks.curL} losses` : "—"}
              </span>
            </li>
            <li className="flex items-center justify-between border-t border-border pt-3">
              <span className="text-muted-foreground">Avg P&L on trade after a loss</span>
              <span className={cn("num font-semibold", pnlColor(streaks.afterLossAvg))}>{fmtMoney(streaks.afterLossAvg, { sign: true, decimals: 0 })}</span>
            </li>
          </ul>
          <p className="mt-3 text-xs text-faint-foreground">
            {streaks.afterLossAvg < 0
              ? "You trade worse right after a loss — a tilt signature. Consider a mandatory pause rule."
              : "You stay composed after losses. That's rare — protect it."}
          </p>
        </div>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        {/* Session table */}
        <div className="card p-5">
          <CardHeader title={<span className="flex items-center gap-2"><Globe className="size-4 text-cyan" /> Performance by Session</span>} />
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className={th}>Session</th>
                <th className={cn(th, "text-right")}>Trades</th>
                <th className={cn(th, "text-right")}>Win Rate</th>
                <th className={cn(th, "text-right")}>PF</th>
                <th className={cn(th, "text-right")}>P&L</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.session} className="border-b border-border last:border-0">
                  <td className={cn(td, "font-semibold")}>{s.session}</td>
                  <td className={cn(td, "num text-right text-muted-foreground")}>{s.trades}</td>
                  <td className={cn(td, "num text-right text-profit")}>{s.winRate.toFixed(1)}%</td>
                  <td className={cn(td, "num text-right text-blue")}>{Number.isFinite(s.profitFactor) ? s.profitFactor.toFixed(2) : "∞"}</td>
                  <td className={cn(td, "num text-right font-bold", pnlColor(s.pnl))}>{fmtMoney(s.pnl, { sign: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pair table */}
        <div className="card p-5">
          <CardHeader title={<span className="flex items-center gap-2"><ChartColumn className="size-4 text-primary" /> Performance by Pair</span>} />
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className={th}>Pair</th>
                <th className={cn(th, "text-right")}>Trades</th>
                <th className={cn(th, "text-right")}>Win Rate</th>
                <th className={cn(th, "text-right")}>Avg RR</th>
                <th className={cn(th, "text-right")}>P&L</th>
              </tr>
            </thead>
            <tbody>
              {byPair.map((p) => (
                <tr key={p.pair} className="border-b border-border last:border-0">
                  <td className={cn(td, "font-semibold")}>{p.pair}</td>
                  <td className={cn(td, "num text-right text-muted-foreground")}>{p.st.totalTrades}</td>
                  <td className={cn(td, "num text-right text-profit")}>{p.st.winRate.toFixed(1)}%</td>
                  <td className={cn(td, "num text-right text-amber")}>{p.st.avgRR.toFixed(2)}</td>
                  <td className={cn(td, "num text-right font-bold", pnlColor(p.st.totalPnl))}>{fmtMoney(p.st.totalPnl, { sign: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Day of week */}
        <div className="card p-5">
          <CardHeader title={<span className="flex items-center gap-2"><CalendarDays className="size-4 text-blue" /> P&L by Day of Week</span>} />
          <SessionBarChart height={210} data={byDow.map((d) => ({ name: d.name, pnl: d.pnl, color: d.pnl >= 0 ? "var(--profit)" : "var(--loss)" }))} />
        </div>

        {/* Hour of day */}
        <div className="card p-5">
          <CardHeader title={<span className="flex items-center gap-2"><Clock className="size-4 text-amber" /> P&L by Entry Hour</span>} />
          <SessionBarChart height={210} data={byHour.map((d) => ({ name: d.name, pnl: d.pnl, color: d.pnl >= 0 ? "var(--profit)" : "var(--loss)" }))} />
        </div>

        {/* RR distribution */}
        <div className="card p-5">
          <CardHeader title="RR Distribution" action={<span className="text-[11px] text-faint-foreground">trade count per bucket</span>} />
          <SessionBarChart height={210} data={rrBuckets} />
        </div>

        {/* Mistakes */}
        <div className="card p-5">
          <CardHeader title={<span className="flex items-center gap-2"><OctagonAlert className="size-4 text-loss" /> Mistake Cost (RR)</span>} />
          {mistakes.length ? (
            <div className="space-y-3">
              {mistakes.map((m) => (
                <div key={m.tag}>
                  <p className="mb-1 flex justify-between text-[11px]">
                    <span className="font-medium">{m.tag}</span>
                    <span className="text-faint-foreground">{m.occurrences} occurrences</span>
                  </p>
                  <HBar value={m.costRR} max={maxMistakeCost} color="var(--loss)" label={`${m.costRR.toFixed(2)} RR`} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="No mistakes tagged" hint="Tag mistakes on trades to see what they cost you." />
          )}
        </div>
      </div>

      {/* What-if simulator */}
      {usedTags.length > 0 && (
        <div className="card mt-3 p-5">
          <CardHeader
            title="What-If Simulator"
            action={<span className="text-[11px] text-faint-foreground">remove a habit, see the equity you left on the table</span>}
          />
          <div className="mb-4 flex flex-wrap gap-2">
            {usedTags.map((tag) => {
              const on = excluded.includes(tag);
              return (
                <button
                  key={tag}
                  onClick={() => setExcluded((s) => (on ? s.filter((x) => x !== tag) : [...s, tag]))}
                  aria-pressed={on}
                  className={cn(
                    "cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                    on ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {on ? "− " : "+ "}{tag}
                </button>
              );
            })}
          </div>
          <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
            <div className="space-y-3">
              {[
                ["Simulated P&L", fmtMoney(whatIf.st.totalPnl, { sign: whatIf.st.totalPnl > 0 }), pnlColor(whatIf.st.totalPnl)],
                ["Δ vs reality", fmtMoney(whatIf.st.totalPnl - st.totalPnl, { sign: true }), pnlColor(whatIf.st.totalPnl - st.totalPnl)],
                ["Win rate", `${whatIf.st.winRate.toFixed(1)}%`, ""],
                ["Trades removed", String(whatIf.removed), "text-muted-foreground"],
              ].map(([l, v, c]) => (
                <div key={l as string} className="flex items-center justify-between rounded-lg border border-border bg-surface-2 px-3 py-2.5 text-[13px]">
                  <span className="text-muted-foreground">{l}</span>
                  <span className={cn("num font-semibold", c)}>{v}</span>
                </div>
              ))}
            </div>
            {whatIf.curve.length > 1 ? <EquityChart data={whatIf.curve} height={220} /> : <EmptyState title="Not enough data" />}
          </div>
        </div>
      )}

      {/* Score insight */}
      <div className="mt-3">
        <AiCard title="AI Deep Insight">
          <div className="grid gap-4 text-sm text-muted-foreground md:grid-cols-3">
            <div className="rounded-xl border border-border bg-surface-2 p-4">
              <p className="mb-1 text-xs font-semibold text-foreground">Execution → Outcome</p>
              <p className="text-[13px] leading-relaxed">
                Your winning trades average an execution score of{" "}
                <span className="num font-bold text-profit">{scoreSplit.win.toFixed(0)}</span> vs{" "}
                <span className="num font-bold text-loss">{scoreSplit.loss.toFixed(0)}</span> on losers.{" "}
                {scoreSplit.win - scoreSplit.loss > 5 ? "Process quality clearly drives your results — protect it." : "Scores are similar across outcomes; your edge is more about setup selection than execution."}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface-2 p-4">
              <p className="mb-1 text-xs font-semibold text-foreground">Best Conditions</p>
              <p className="text-[13px] leading-relaxed">
                {sessions[0] && (
                  <>
                    <span className="font-semibold text-primary">{[...sessions].sort((a, b) => b.pnl - a.pnl)[0].session}</span> session
                    {byDow.length > 0 && (
                      <> on <span className="font-semibold text-primary">{[...byDow].sort((a, b) => b.pnl - a.pnl)[0].name}s</span></>
                    )}{" "}
                    has produced your biggest edge. Consider concentrating risk there.
                  </>
                )}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface-2 p-4">
              <p className="mb-1 text-xs font-semibold text-foreground">Leak to Plug</p>
              <p className="text-[13px] leading-relaxed">
                {mistakes[0] ? (
                  <>
                    <span className="font-semibold text-loss">{mistakes[0].tag}</span> is your most expensive habit at{" "}
                    <span className="num font-bold text-loss">{mistakes[0].costRR.toFixed(2)} RR</span>. Eliminating it alone would meaningfully lift your equity curve.
                  </>
                ) : (
                  "No recurring mistakes tagged — your discipline is holding."
                )}
              </p>
            </div>
          </div>
        </AiCard>
      </div>
    </div>
  );
}
