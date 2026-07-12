"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useTradeStore, useHydrated, useActiveTrades, useActiveAccount } from "@/lib/store";
import { computeStats, equityCurve, mistakeBreakdown, pctChange, tradesBetween } from "@/lib/stats";
import { fmtMoney, fmtCompact, pnlColor, cn } from "@/lib/utils";
import { fmtTime12 } from "@/lib/types";
import { ThemeToggle } from "@/components/shell/page-header";
import { AccountSwitcher } from "@/components/shell/account-switcher";
import { DateRangePicker, DateRange, presetRange } from "@/components/ui/date-range";
import { EquityChart, Donut, SemiGauge, DivergingBar } from "@/components/ui/charts";
import { EmptyState } from "@/components/ui/primitives";

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

export default function DashboardPage() {
  const hydrated = useHydrated();
  const allTrades = useActiveTrades();
  const account = useActiveAccount();
  const accounts = useTradeStore((s) => s.accounts);
  const models = useTradeStore((s) => s.models);
  const [range, setRange] = React.useState<DateRange>(() => presetRange(90, "Last 90 Days"));

  const trades = React.useMemo(() => tradesBetween(allTrades, range.from, range.to), [allTrades, range]);
  const prevTrades = React.useMemo(() => {
    const len = Math.max(1, Math.round((+new Date(range.to) - +new Date(range.from)) / 864e5));
    const prevTo = iso(new Date(+new Date(range.from) - 864e5));
    const prevFrom = iso(new Date(+new Date(range.from) - (len + 1) * 864e5));
    return tradesBetween(allTrades, prevFrom, prevTo);
  }, [allTrades, range]);

  const st = React.useMemo(() => computeStats(trades), [trades]);
  const prev = React.useMemo(() => computeStats(prevTrades), [prevTrades]);
  const allSt = React.useMemo(() => computeStats(allTrades), [allTrades]);
  const baseSize = account ? account.size : accounts.reduce((s, a) => s + a.size, 0);
  const balance = baseSize + allSt.totalPnl;

  const curve = React.useMemo(
    () =>
      equityCurve(trades).map((p) => ({
        label: new Date(p.date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        equity: p.equity,
      })),
    [trades]
  );

  const dayWin = React.useMemo(() => {
    const byDay = new Map<string, number>();
    for (const t of trades) byDay.set(t.date, (byDay.get(t.date) ?? 0) + t.pnl);
    const days = [...byDay.values()];
    const g = days.filter((v) => v > 0).length;
    const r = days.filter((v) => v < 0).length;
    return g + r ? (g / (g + r)) * 100 : 0;
  }, [trades]);

  const avgWin = st.wins ? st.grossProfit / st.wins : 0;
  const avgLoss = st.losses ? st.grossLoss / st.losses : 0;

  const setups = React.useMemo(
    () =>
      models
        .map((m) => {
          const mt = trades.filter((t) => t.modelId === m.id);
          return { model: m, trades: mt.length, pnl: mt.reduce((s, t) => s + t.pnl, 0) };
        })
        .filter((x) => x.trades > 0)
        .sort((a, b) => b.pnl - a.pnl)
        .slice(0, 4),
    [models, trades]
  );
  const mistakes = React.useMemo(() => mistakeBreakdown(trades).slice(0, 4), [trades]);
  const recent = React.useMemo(
    () => [...trades].sort((a, b) => (b.date + b.entryTime).localeCompare(a.date + a.entryTime)).slice(0, 4),
    [trades]
  );

  if (!hydrated) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;

  const pf = Number.isFinite(st.profitFactor) ? st.profitFactor : st.grossProfit > 0 ? 99 : 0;
  const pfPct = Math.min(100, (pf / 4) * 100); // 4+ = full ring

  const cardCls = "card card-hover flex min-h-[136px] flex-col overflow-hidden p-3.5 transition-transform duration-150 hover:-translate-y-0.5 xl:min-h-0";

  return (
    <div className="flex min-h-0 flex-col gap-3 xl:h-[calc(100dvh-3rem)] xl:overflow-hidden">
      {/* Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Overview</h1>
          <p className="text-xs text-muted-foreground">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AccountSwitcher />
          <DateRangePicker value={range} onChange={setRange} />
          <ThemeToggle />
        </div>
      </header>

      {/* Top row — key metric cards */}
      <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-3 xl:h-[158px] xl:grid-cols-5">
        {/* Net P&L — metric only */}
        <div className={cardCls}>
          <p className="label">Net P&L</p>
          <div className="flex flex-1 flex-col justify-center">
            <p className={cn("num text-[26px] font-semibold leading-none", pnlColor(st.totalPnl))}>
              {fmtMoney(st.totalPnl, { sign: st.totalPnl > 0, decimals: 0 })}
            </p>
            {prev.totalPnl !== 0 && (
              <p className="num mt-2 text-[11px] text-faint-foreground">
                <span className={cn((pctChange(st.totalPnl, prev.totalPnl) ?? 0) >= 0 ? "text-profit" : "text-loss")}>
                  {(pctChange(st.totalPnl, prev.totalPnl) ?? 0) >= 0 ? "▲" : "▼"} {Math.abs(pctChange(st.totalPnl, prev.totalPnl) ?? 0).toFixed(1)}%
                </span>{" "}
                vs prev period
              </p>
            )}
          </div>
          <p className="num text-[11px] text-faint-foreground">Expectancy {fmtMoney(st.expectancy, { decimals: 0 })} / trade</p>
        </div>

        {/* Trade Win % — semi gauge */}
        <div className={cn(cardCls, "items-center")}>
          <p className="label self-start">Trade Win %</p>
          <div className="flex flex-1 items-center">
            <SemiGauge value={st.winRate} size={128} stroke={11} color="var(--profit)" label={`${st.wins}W · ${st.losses}L`} />
          </div>
          <p className="num text-[10.5px] text-faint-foreground">Day win {dayWin.toFixed(0)}% of trading days</p>
        </div>

        {/* Profit Factor — donut */}
        <div className={cn(cardCls, "items-center")}>
          <p className="label self-start">Profit Factor</p>
          <div className="flex flex-1 items-center gap-3">
            <div className="relative">
              <Donut
                size={96}
                inner={0.72}
                data={[
                  { name: "Gross Profit", value: Math.round(st.grossProfit), color: "var(--profit)" },
                  { name: "Gross Loss", value: Math.round(st.grossLoss), color: "var(--loss)" },
                ]}
                centerValue={Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : "∞"}
              />
            </div>
            <div className="space-y-1 text-[10px] text-faint-foreground">
              <p><span className="num text-profit">{fmtCompact(st.grossProfit)}</span> won</p>
              <p><span className="num text-loss">{fmtCompact(st.grossLoss)}</span> lost</p>
            </div>
          </div>
        </div>

        {/* Avg Win / Loss — diverging bar */}
        <div className={cardCls}>
          <p className="label">Avg Win / Loss</p>
          <div className="flex flex-1 flex-col justify-center">
            <DivergingBar win={avgWin} loss={avgLoss} fmt={(v) => fmtMoney(v, { decimals: 0 }).replace("+", "")} />
            <p className="num mt-2 text-center text-[11px] text-faint-foreground">
              ratio {avgLoss > 0 ? (avgWin / avgLoss).toFixed(2) : "—"}
            </p>
          </div>
        </div>

        {/* Win/Loss + trades */}
        <div className={cardCls}>
          <p className="label">Win / Loss · {st.totalTrades} Trades</p>
          <div className="flex min-h-0 flex-1 items-center justify-center gap-3">
            <Donut
              size={82}
              inner={0.66}
              data={[
                { name: "Wins", value: st.wins, color: "var(--profit)" },
                { name: "Losses", value: st.losses, color: "var(--loss)" },
                { name: "BE", value: st.breakevens, color: "var(--border-strong)" },
              ]}
            />
            <ul className="space-y-1 text-[10.5px]">
              <li className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-profit" /> <span className="text-muted-foreground">Win</span> <span className="num ml-auto pl-2 font-semibold">{st.wins}</span></li>
              <li className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-loss" /> <span className="text-muted-foreground">Loss</span> <span className="num ml-auto pl-2 font-semibold">{st.losses}</span></li>
              <li className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-border-strong" /> <span className="text-muted-foreground">BE</span> <span className="num ml-auto pl-2 font-semibold">{st.breakevens}</span></li>
            </ul>
          </div>
        </div>
      </div>

      {/* Mid — account balance + equity */}
      <div className="card card-hover flex min-h-[320px] flex-col p-4 xl:min-h-0 xl:flex-1">
        <div className="mb-2 flex shrink-0 flex-wrap items-end justify-between gap-3">
          <div className="flex items-end gap-8">
            <div>
              <p className="label mb-1">Account Balance{account ? ` · ${account.name}` : " · All Accounts"}</p>
              <p className="num text-[26px] font-semibold leading-none">{fmtMoney(balance, { decimals: 0 })}</p>
            </div>
            <div>
              <p className="label mb-1">Period P&L</p>
              <p className={cn("num text-lg font-semibold leading-none", pnlColor(st.totalPnl))}>{fmtMoney(st.totalPnl, { sign: true, decimals: 0 })}</p>
            </div>
            <div>
              <p className="label mb-1">Avg RR</p>
              <p className="num text-lg font-semibold leading-none text-muted-foreground">{st.avgRR.toFixed(2)}</p>
            </div>
          </div>
          <p className="text-[11px] text-faint-foreground">{range.label}</p>
        </div>
        <div className="min-h-0 flex-1">
          {curve.length > 1 ? (
            <ResponsiveEquity data={curve} />
          ) : (
            <EmptyState title="No trades in this range" hint="Pick another range or log a trade." />
          )}
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:h-[172px] xl:grid-cols-4">
        <div className={cardCls}>
          <p className="label mb-1">Expectancy & Risk</p>
          <ul className="flex-1 space-y-1.5 text-[12px]">
            <li className="flex justify-between"><span className="text-muted-foreground">Expectancy / trade</span><span className={cn("num font-semibold", pnlColor(st.expectancy))}>{fmtMoney(st.expectancy, { decimals: 0 })}</span></li>
            <li className="flex justify-between"><span className="text-muted-foreground">Best trade</span><span className="num font-semibold text-profit">{st.bestTrade ? fmtMoney(st.bestTrade.pnl, { sign: true, decimals: 0 }) : "—"}</span></li>
            <li className="flex justify-between"><span className="text-muted-foreground">Worst trade</span><span className="num font-semibold text-loss">{st.worstTrade ? fmtMoney(st.worstTrade.pnl, { decimals: 0 }) : "—"}</span></li>
            <li className="flex justify-between"><span className="text-muted-foreground">Avg execution score</span><span className="num font-semibold">{st.avgScore.toFixed(0)}/100</span></li>
            <li className="flex justify-between"><span className="text-muted-foreground">Avg RR</span><span className="num font-semibold">{st.avgRR.toFixed(2)}</span></li>
          </ul>
        </div>

        <div className={cardCls}>
          <div className="mb-1 flex items-center justify-between">
            <p className="label">Top Setups</p>
            <Link href="/models" className="text-[11px] font-medium text-primary hover:underline">All</Link>
          </div>
          {setups.length ? (
            <ul className="flex-1 space-y-1 overflow-hidden">
              {setups.map((s, i) => (
                <li key={s.model.id} className="flex items-center gap-2 text-[12px]">
                  <span className="num w-3 text-faint-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{s.model.name}</span>
                  <span className="num text-[10.5px] text-faint-foreground">{s.trades}t</span>
                  <span className={cn("num font-semibold", pnlColor(s.pnl))}>{fmtMoney(s.pnl, { sign: true, decimals: 0 })}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex-1 text-[11px] text-faint-foreground">No setups traded in range.</p>
          )}
        </div>

        <div className={cardCls}>
          <div className="mb-1 flex items-center justify-between">
            <p className="label">Costliest Mistakes</p>
            <Link href="/analytics" className="text-[11px] font-medium text-primary hover:underline">Details</Link>
          </div>
          {mistakes.length ? (
            <ul className="flex-1 space-y-1 overflow-hidden">
              {mistakes.map((m, i) => (
                <li key={m.tag} className="flex items-center gap-2 text-[12px]">
                  <span className="num w-3 text-faint-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{m.tag}</span>
                  <span className="num text-[10.5px] text-faint-foreground">{m.occurrences}×</span>
                  <span className="num font-semibold text-loss">{m.costRR.toFixed(1)} R</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex-1 text-[11px] text-faint-foreground">No mistakes tagged — clean sheet.</p>
          )}
        </div>

        <div className={cardCls}>
          <div className="mb-1 flex items-center justify-between">
            <p className="label">Recent Trades</p>
            <Link href="/trades" className="text-[11px] font-medium text-primary hover:underline">All</Link>
          </div>
          {recent.length ? (
            <ul className="flex-1 space-y-1 overflow-hidden">
              {recent.map((t) => (
                <li key={t.id}>
                  <Link href={`/trades/${t.id}`} className="flex items-center gap-2 text-[12px] transition-colors hover:text-primary">
                    <span className={t.pnl >= 0 ? "text-profit" : "text-loss"}>
                      {t.pnl >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">{t.pair}</span>
                    <span className="num text-[10.5px] text-faint-foreground">
                      {new Date(t.date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })} {fmtTime12(t.entryTime)}
                    </span>
                    <span className={cn("num font-semibold", pnlColor(t.pnl))}>{fmtMoney(t.pnl, { sign: true, decimals: 0 })}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex-1 text-[11px] text-faint-foreground">No trades in range.</p>
          )}
        </div>
      </div>
    </div>
  );
}

/** Equity chart that fills its parent height. */
function ResponsiveEquity({ data }: { data: { label: string; equity: number }[] }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [h, setH] = React.useState(220);
  React.useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver((es) => setH(Math.max(140, es[0].contentRect.height)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="h-full w-full">
      <EquityChart data={data} height={h} />
    </div>
  );
}
