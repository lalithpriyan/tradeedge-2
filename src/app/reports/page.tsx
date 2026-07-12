"use client";

import * as React from "react";
import { Download, FileText, TrendingDown, TrendingUp } from "lucide-react";
import { useTradeStore, useHydrated, useActiveTrades, useActiveAccount } from "@/lib/store";
import { computeStats, sessionBreakdown } from "@/lib/stats";
import { cn, fmtMoney, pnlColor } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button, CardHeader, EmptyState } from "@/components/ui/primitives";
import { Sparkline } from "@/components/ui/charts";

export default function ReportsPage() {
  const hydrated = useHydrated();
  const trades = useActiveTrades();
  useActiveAccount();
  const models = useTradeStore((s) => s.models);
  const real = React.useMemo(() => trades.filter((t) => !t.isDraft), [trades]);

  const months = React.useMemo(() => {
    const keys = [...new Set(real.map((t) => t.date.slice(0, 7)))].sort().reverse();
    return keys.map((key) => {
      const ts = real.filter((t) => t.date.startsWith(key));
      const st = computeStats(ts);
      const sessions = sessionBreakdown(ts).filter((s) => s.trades > 0).sort((a, b) => b.pnl - a.pnl);
      const modelRows = models
        .map((m) => ({ name: m.name, pnl: ts.filter((t) => t.modelId === m.id).reduce((s, t) => s + t.pnl, 0), count: ts.filter((t) => t.modelId === m.id).length }))
        .filter((m) => m.count > 0)
        .sort((a, b) => b.pnl - a.pnl);
      const daily = (() => {
        const map = new Map<string, number>();
        for (const t of ts) map.set(t.date, (map.get(t.date) ?? 0) + t.pnl);
        let acc = 0;
        return [...map.keys()].sort().map((d) => (acc += map.get(d)!));
      })();
      return { key, ts, st, bestSession: sessions[0], bestModel: modelRows[0], daily };
    });
  }, [real, models]);

  function exportCsv(monthKey?: string) {
    const rows = monthKey ? real.filter((t) => t.date.startsWith(monthKey)) : real;
    const header = "Date,Pair,Direction,Session,Result,Model,Risk,PnL,RR,EntryPrice,ExitPrice,EntryTime,ExitTime,Score";
    const lines = rows.map((t) =>
      [
        t.date,
        t.pair,
        t.direction,
        t.session,
        t.result,
        models.find((m) => m.id === t.modelId)?.name ?? "",
        t.risk,
        t.pnl,
        t.rr,
        t.entryPrice,
        t.exitPrice,
        t.entryTime,
        t.exitTime,
        Math.round(((t.ratings.technical + t.ratings.risk + t.ratings.psychology + t.ratings.rules) / 20) * 100),
      ]
        .map((v) => `"${String(v).replaceAll('"', '""')}"`)
        .join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tradeedge-${monthKey ?? "all"}-trades.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!hydrated) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader
        title="Reports"
        subtitle="Month-by-month performance summaries, exportable anytime."
        actions={
          <Button variant="primary" onClick={() => exportCsv()} disabled={!real.length}>
            <Download className="size-4" /> Export All (CSV)
          </Button>
        }
      />

      {months.length ? (
        <div className="space-y-4">
          {months.map(({ key, st, bestSession, bestModel, daily }) => {
            const label = new Date(key + "-01T00:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" });
            return (
              <section key={key} className="card card-hover p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-base font-semibold">
                    <span className={cn("grid size-9 place-items-center rounded-lg", st.totalPnl >= 0 ? "bg-profit-soft text-profit" : "bg-loss-soft text-loss")}>
                      {st.totalPnl >= 0 ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
                    </span>
                    {label}
                  </h2>
                  <div className="flex items-center gap-3">
                    <div className="w-36">
                      <Sparkline data={daily.length > 1 ? daily : [0, 0]} color={st.totalPnl >= 0 ? "var(--profit)" : "var(--loss)"} height={30} />
                    </div>
                    <Button size="sm" onClick={() => exportCsv(key)}>
                      <Download className="size-3.5" /> CSV
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    ["Net P&L", fmtMoney(st.totalPnl, { sign: st.totalPnl > 0 }), pnlColor(st.totalPnl)],
                    ["Trades", String(st.totalTrades), ""],
                    ["Win Rate", `${st.winRate.toFixed(1)}%`, "text-profit"],
                    ["Profit Factor", Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : "∞", "text-blue"],
                    ["Best Session", bestSession?.session ?? "—", "text-cyan"],
                    ["Best Model", bestModel?.name ?? "—", "text-primary"],
                  ].map(([l, v, c]) => (
                    <div key={l as string} className="rounded-xl border border-border bg-surface-2 p-3">
                      <p className="text-[10px] text-faint-foreground">{l}</p>
                      <p className={cn("num truncate text-sm font-bold", c)}>{v}</p>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <EmptyState icon={<FileText />} title="No months to report yet" hint="Reports are generated automatically as you log trades." />
        </div>
      )}
    </div>
  );
}
