"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Plus, Share2 } from "lucide-react";
import { useTradeStore, useHydrated, useActiveTrades, useActiveAccount } from "@/lib/store";
import { computeStats, sessionBreakdown, tradesBetween, tradesOn } from "@/lib/stats";
import { periodInsight } from "@/lib/insights";
import { cn, fmtMoney, pnlColor } from "@/lib/utils";
import { ThemeToggle } from "@/components/shell/page-header";
import { AccountSwitcher } from "@/components/shell/account-switcher";
import { Donut, PnlLineChart, SessionBarChart, Sparkline } from "@/components/ui/charts";
import { Button } from "@/components/ui/primitives";
import { ShareDialog } from "@/components/ui/share-dialog";

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function iso(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function fromIso(s: string) {
  return new Date(s + "T00:00:00");
}
function addDays(s: string, n: number) {
  const d = fromIso(s);
  d.setDate(d.getDate() + n);
  return iso(d);
}

/* Month + year jump picker */
function MonthPicker({ year, month, onPick }: { year: number; month: number; onPick: (y: number, m: number) => void }) {
  const [open, setOpen] = React.useState(false);
  const [viewYear, setViewYear] = React.useState(year);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);
  React.useEffect(() => setViewYear(year), [year]);

  return (
    <div className="relative" ref={ref}>
      <div className="flex h-10 items-center rounded-xl border border-border bg-surface">
        <button onClick={() => onPick(month === 0 ? year - 1 : year, (month + 11) % 12)} aria-label="Previous month" className="grid h-full w-9 cursor-pointer place-items-center rounded-l-xl text-muted-foreground transition-colors hover:text-primary">
          <ChevronLeft className="size-4" />
        </button>
        <button onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-expanded={open} className="flex h-full cursor-pointer items-center gap-2 border-x border-border px-3 text-sm font-semibold transition-colors hover:text-primary">
          <CalendarDays className="size-4 text-primary" />
          {MONTHS[month]} {year}
          <ChevronDown className="size-3.5 text-faint-foreground" />
        </button>
        <button onClick={() => onPick(month === 11 ? year + 1 : year, (month + 1) % 12)} aria-label="Next month" className="grid h-full w-9 cursor-pointer place-items-center rounded-r-xl text-muted-foreground transition-colors hover:text-primary">
          <ChevronRight className="size-4" />
        </button>
      </div>
      {open && (
        <div className="card absolute right-0 top-11 z-40 w-60 p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <button onClick={() => setViewYear((y) => y - 1)} aria-label="Previous year" className="grid size-7 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-surface-2">
              <ChevronLeft className="size-4" />
            </button>
            <span className="num text-sm font-semibold">{viewYear}</span>
            <button onClick={() => setViewYear((y) => y + 1)} aria-label="Next year" className="grid size-7 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-surface-2">
              <ChevronRight className="size-4" />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {MONTHS.map((m, i) => (
              <button
                key={m}
                onClick={() => { onPick(viewYear, i); setOpen(false); }}
                className={cn(
                  "cursor-pointer rounded-lg py-1.5 text-xs font-medium transition-colors hover:bg-surface-2",
                  viewYear === year && i === month ? "bg-primary text-on-primary hover:bg-primary" : "text-muted-foreground"
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CalendarPage() {
  const hydrated = useHydrated();
  const allTrades = useActiveTrades();
  useActiveAccount();
  const models = useTradeStore((s) => s.models);
  const now = new Date();
  const [year, setYear] = React.useState(now.getFullYear());
  const [month, setMonth] = React.useState(now.getMonth());
  const [selected, setSelected] = React.useState<string | null>(null);
  const [shareOpen, setShareOpen] = React.useState(false);

  const monthStart = iso(new Date(year, month, 1));
  const monthEnd = iso(new Date(year, month + 1, 0));
  const prevStart = iso(new Date(year, month - 1, 1));
  const prevEnd = iso(new Date(year, month, 0));

  const trades = React.useMemo(() => tradesBetween(allTrades, monthStart, monthEnd), [allTrades, monthStart, monthEnd]);
  const prevTrades = React.useMemo(() => tradesBetween(allTrades, prevStart, prevEnd), [allTrades, prevStart, prevEnd]);
  const st = computeStats(trades);
  const prev = computeStats(prevTrades);

  const dayMap = React.useMemo(() => {
    const m = new Map<string, { pnl: number; rr: number; trades: number }>();
    for (const t of trades) {
      const e = m.get(t.date) ?? { pnl: 0, rr: 0, trades: 0 };
      e.pnl += t.pnl;
      e.rr += t.rr;
      e.trades += 1;
      m.set(t.date, e);
    }
    return m;
  }, [trades]);

  // Weeks: rows of 7 days starting Sunday
  const weeks = React.useMemo(() => {
    const first = fromIso(monthStart);
    const gridStart = addDays(monthStart, -first.getDay());
    const out: string[][] = [];
    let cur = gridStart;
    do {
      out.push(Array.from({ length: 7 }, (_, i) => addDays(cur, i)));
      cur = addDays(cur, 7);
    } while (cur <= monthEnd);
    return out;
  }, [monthStart, monthEnd]);

  const pnlSeries = React.useMemo(() => {
    let acc = 0;
    const out: { label: string; value: number }[] = [];
    for (let d = monthStart; d <= monthEnd; d = addDays(d, 1)) {
      const e = dayMap.get(d);
      if (e) {
        acc += e.pnl;
        out.push({ label: String(fromIso(d).getDate()), value: acc });
      }
    }
    return out;
  }, [dayMap, monthStart, monthEnd]);

  const sessions = sessionBreakdown(trades).filter((s) => s.trades > 0);
  const dayVals = [...dayMap.values()];
  const winDays = dayVals.filter((v) => v.pnl > 0).length;
  const lossDays = dayVals.filter((v) => v.pnl < 0).length;
  const insight = periodInsight(trades, prevTrades, "month");

  const selDay = selected ? tradesOn(allTrades, selected) : [];
  const selSt = computeStats(selDay);

  if (!hydrated) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;

  const kpi = (label: string, value: React.ReactNode, delta?: string) => (
    <div className="card card-hover flex min-h-[64px] flex-col justify-center px-3.5 py-2 transition-transform duration-150 hover:-translate-y-0.5">
      <p className="label">{label}</p>
      <p className="num mt-0.5 text-lg font-semibold leading-none">{value}</p>
      {delta && <p className="mt-0.5 text-[10px] text-faint-foreground">{delta}</p>}
    </div>
  );

  return (
    <div className="flex min-h-0 flex-col gap-4 xl:h-[calc(100dvh-3rem)] xl:overflow-hidden">
      {/* Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Calendar</h1>
          <p className="text-xs text-muted-foreground">Your month at a glance — every day accounted for.</p>
        </div>
        <div className="flex items-center gap-2">
          <AccountSwitcher />
          <MonthPicker year={year} month={month} onPick={(y, m) => { setYear(y); setMonth(m); setSelected(null); }} />
          <Button variant="secondary" onClick={() => setShareOpen(true)}>
            <Share2 className="size-4" /> Share
          </Button>
          <ThemeToggle />
        </div>
      </header>

      {/* Top cards */}
      <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-3 xl:h-[72px] xl:grid-cols-6">
        {kpi("Total P&L", <span className={pnlColor(st.totalPnl)}>{fmtMoney(st.totalPnl, { sign: st.totalPnl > 0, decimals: 0 })}</span>, prev.totalPnl ? `prev ${fmtMoney(prev.totalPnl, { decimals: 0 })}` : undefined)}
        {kpi("Trades", st.totalTrades, `${winDays}W · ${lossDays}L days`)}
        {kpi("Win Rate", <span className="text-profit">{st.winRate.toFixed(1)}%</span>)}
        {kpi("Profit Factor", Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : "∞")}
        {kpi("Avg RR", st.avgRR.toFixed(2))}
        {kpi("Expectancy", <span className={pnlColor(st.expectancy)}>{fmtMoney(st.expectancy, { decimals: 0 })}</span>)}
      </div>

      {/* Mid: calendar + summary */}
      <div className="grid min-h-0 gap-3 xl:flex-1 xl:grid-cols-[1fr_280px]">
        {/* Calendar */}
        <div className="card flex min-h-0 flex-col p-3">
          <div className="mb-1.5 grid shrink-0 grid-cols-[repeat(7,1fr)_88px] gap-1.5 pr-0.5 text-center">
            {DOW.map((d) => (
              <span key={d} className="label">{d}</span>
            ))}
            <span className="label">Week</span>
          </div>
          <div className="grid min-h-0 flex-1 gap-1.5" style={{ gridTemplateRows: `repeat(${weeks.length}, 1fr)` }}>
            {weeks.map((week, wi) => {
              const weekDays = week.filter((d) => d >= monthStart && d <= monthEnd);
              const wTrades = weekDays.flatMap((d) => (dayMap.get(d) ? [dayMap.get(d)!] : []));
              const wPnl = wTrades.reduce((s, e) => s + e.pnl, 0);
              const wRR = wTrades.reduce((s, e) => s + e.rr, 0);
              return (
                <div key={wi} className="grid min-h-0 grid-cols-[repeat(7,1fr)_88px] gap-1.5">
                  {week.map((date) => {
                    const inMonth = date >= monthStart && date <= monthEnd;
                    const e = dayMap.get(date);
                    const sel = selected === date;
                    return (
                      <button
                        key={date}
                        onClick={() => inMonth && setSelected(sel ? null : date)}
                        disabled={!inMonth}
                        aria-label={`${date}${e ? `, P&L ${fmtMoney(e.pnl, { sign: true })}` : ", no trades"}`}
                        className={cn(
                          "flex min-h-0 select-none flex-col rounded-lg border p-1.5 text-left transition-all duration-150",
                          inMonth ? "cursor-pointer hover:-translate-y-px hover:border-border-strong" : "opacity-0",
                          e ? (e.pnl > 0 ? "border-profit/20 bg-profit-soft" : e.pnl < 0 ? "border-loss/20 bg-loss-soft" : "border-breakeven/25 bg-surface-2") : "border-border bg-surface-2",
                          sel && "border-primary ring-1 ring-primary"
                        )}
                      >
                        <span className={cn("num self-start text-[10.5px] font-semibold leading-none", e ? (e.pnl > 0 ? "text-profit" : e.pnl < 0 ? "text-loss" : "text-breakeven") : "text-faint-foreground")}>
                          {fromIso(date).getDate()}
                        </span>
                        {e ? (
                          <>
                            <span className="flex flex-1 flex-col items-center justify-center leading-tight">
                              <span className={cn("num truncate text-[14px] font-bold tracking-tight", pnlColor(e.pnl))}>{fmtMoney(e.pnl, { sign: true, decimals: 0 })}</span>
                              <span className={cn("num mt-0.5 truncate text-[10px]", pnlColor(e.rr))}>{e.rr >= 0 ? "+" : ""}{e.rr.toFixed(1)}R</span>
                            </span>
                            <span className="num self-center text-[9.5px] text-muted-foreground">{e.trades} trade{e.trades > 1 ? "s" : ""}</span>
                          </>
                        ) : (
                          inMonth && <span className="flex flex-1 items-center justify-center text-[10px] text-faint-foreground">—</span>
                        )}
                      </button>
                    );
                  })}
                  {/* Weekly summary */}
                  <div className={cn(
                    "flex min-h-0 select-none flex-col items-center justify-center rounded-lg border p-1.5 text-center leading-tight",
                    wTrades.length ? (wPnl >= 0 ? "border-profit/15 bg-profit-soft/60" : "border-loss/15 bg-loss-soft/60") : "border-border bg-surface-2"
                  )}>
                    <span className="label !text-[8.5px]">Week {wi + 1}</span>
                    <span className={cn("num mt-0.5 truncate text-[13px] font-bold tracking-tight", wTrades.length ? pnlColor(wPnl) : "text-faint-foreground")}>
                      {wTrades.length ? fmtMoney(wPnl, { sign: true, decimals: 0 }) : "—"}
                    </span>
                    <span className="num truncate text-[9.5px] text-muted-foreground">
                      {wTrades.length}d · {wRR >= 0 ? "+" : ""}{wRR.toFixed(1)}R
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Summary panel */}
        <div className="card flex min-h-0 flex-col overflow-y-auto p-3.5">
          {selected ? (
            <>
              <p className="label mb-2">
                {fromIso(selected).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} Summary
              </p>
              {selDay.length ? (
                <>
                  <div className="mb-2 grid grid-cols-2 gap-1.5 text-center">
                    {[
                      ["P&L", fmtMoney(selSt.totalPnl, { sign: true, decimals: 0 }), pnlColor(selSt.totalPnl)],
                      ["Trades", String(selSt.totalTrades), ""],
                      ["Win Rate", `${selSt.winRate.toFixed(0)}%`, "text-profit"],
                      ["RR", `${selDay.reduce((s, t) => s + t.rr, 0).toFixed(1)}`, ""],
                    ].map(([l, v, c]) => (
                      <div key={l as string} className="rounded-lg border border-border bg-surface-2 px-2 py-1.5">
                        <p className="label !text-[9px]">{l}</p>
                        <p className={cn("num text-[13px] font-bold", c)}>{v}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mb-2 rounded-lg border border-border bg-surface-2 px-2 pb-1 pt-2">
                    <p className="label mb-0.5 !text-[8.5px]">Day Progression</p>
                    <Sparkline
                      data={(() => { let a = 0; return [0, ...[...selDay].sort((x, y) => x.entryTime.localeCompare(y.entryTime)).map((t) => (a += t.pnl))]; })()}
                      color={selSt.totalPnl >= 0 ? "var(--profit)" : "var(--loss)"}
                      height={34}
                    />
                  </div>
                  <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto">
                    {selDay.map((t) => (
                      <li key={t.id}>
                        <Link href={`/trades/${t.id}`} className="flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-2 py-1.5 text-[11px] transition-colors hover:border-primary/40">
                          <span className="font-semibold">{t.pair}</span>
                          <span className="text-faint-foreground">{t.session}</span>
                          <span className={cn("num ml-auto font-bold", pnlColor(t.pnl))}>{fmtMoney(t.pnl, { sign: true, decimals: 0 })}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link href={`/add-trade?date=${selected}`} className="mt-2 block">
                    <Button variant="secondary" size="sm" className="w-full">
                      <Plus className="size-3.5" /> Add Trade to This Day
                    </Button>
                  </Link>
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
                  <span className="grid size-11 place-items-center rounded-full bg-surface-2">
                    <CalendarDays className="size-5 text-faint-foreground" />
                  </span>
                  <p className="text-xs font-medium text-muted-foreground">No trades on this day</p>
                  <p className="max-w-[180px] text-[10.5px] leading-snug text-faint-foreground">Missed logging one? Add it now and keep your journal complete.</p>
                  <Link href={`/add-trade?date=${selected}`}>
                    <Button variant="primary" size="sm" className="mt-1">
                      <Plus className="size-3.5" /> Add Trade
                    </Button>
                  </Link>
                </div>
              )}
            </>
          ) : (
            <>
              <p className="label mb-2">{MONTHS[month]} Summary</p>
              <ul className="space-y-1.5 text-[12px]">
                <li className="flex justify-between"><span className="text-muted-foreground">Net P&L</span><span className={cn("num font-semibold", pnlColor(st.totalPnl))}>{fmtMoney(st.totalPnl, { sign: true, decimals: 0 })}</span></li>
                <li className="flex justify-between"><span className="text-muted-foreground">Green days</span><span className="num font-semibold text-profit">{winDays}</span></li>
                <li className="flex justify-between"><span className="text-muted-foreground">Red days</span><span className="num font-semibold text-loss">{lossDays}</span></li>
                <li className="flex justify-between"><span className="text-muted-foreground">Best trade</span><span className="num font-semibold text-profit">{st.bestTrade ? fmtMoney(st.bestTrade.pnl, { sign: true, decimals: 0 }) : "—"}</span></li>
                <li className="flex justify-between"><span className="text-muted-foreground">Worst trade</span><span className="num font-semibold text-loss">{st.worstTrade ? fmtMoney(st.worstTrade.pnl, { decimals: 0 }) : "—"}</span></li>
              </ul>
              {sessions.length > 0 && (
                <>
                  <p className="label mb-1.5 mt-3">Sessions</p>
                  <ul className="space-y-1 text-[11px]">
                    {sessions.map((s) => (
                      <li key={s.session} className="flex items-center justify-between">
                        <span className="text-muted-foreground">{s.session}</span>
                        <span className={cn("num font-semibold", pnlColor(s.pnl))}>{fmtMoney(s.pnl, { sign: true, decimals: 0 })}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <p className="mt-auto pt-3 text-[10.5px] text-faint-foreground">Click any day for its breakdown.</p>
            </>
          )}
        </div>
      </div>

      {/* Bottom: analytics + discipline */}
      <div className="grid shrink-0 gap-3 xl:h-[172px] xl:grid-cols-[1fr_280px]">
        <div className="card grid grid-cols-3 gap-3 p-3">
          <div className="flex min-h-0 flex-col">
            <p className="label mb-1 shrink-0">Cumulative P&L</p>
            <div className="min-h-0 flex-1">
              <PnlLineChart
                data={pnlSeries.length > 1 ? pnlSeries : [{ label: "1", value: 0 }, { label: String(fromIso(monthEnd).getDate()), value: pnlSeries[0]?.value ?? 0 }]}
                height={116}
                color={st.totalPnl >= 0 ? "var(--primary)" : "var(--loss)"}
              />
            </div>
          </div>
          <div className="flex min-h-0 flex-col">
            <p className="label mb-1 shrink-0">Session P&L</p>
            <div className="min-h-0 flex-1">
              <SessionBarChart
                height={116}
                data={(sessions.length ? sessions : sessionBreakdown([])).map((s) => ({ name: s.session.replace("New York", "NY"), pnl: s.pnl, color: s.pnl >= 0 ? "var(--profit)" : "var(--loss)" }))}
              />
            </div>
          </div>
          <div className="flex min-h-0 items-center gap-3">
            <Donut
              size={96}
              data={[
                { name: "Green days", value: winDays, color: "var(--profit)" },
                { name: "Red days", value: lossDays, color: "var(--loss)" },
              ]}
              centerValue={`${winDays + lossDays ? ((winDays / (winDays + lossDays)) * 100).toFixed(0) : 0}%`}
              centerLabel="day win"
            />
            <ul className="space-y-1 text-[11px]">
              <li className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-profit" /><span className="text-muted-foreground">Green</span><span className="num ml-1 font-semibold">{winDays}</span></li>
              <li className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-loss" /><span className="text-muted-foreground">Red</span><span className="num ml-1 font-semibold">{lossDays}</span></li>
            </ul>
          </div>
        </div>
        <div className="card flex flex-col items-center justify-center p-3">
          <p className="label mb-1">Discipline Score</p>
          <p className={cn("num text-3xl font-bold leading-none", insight.discipline >= 8 ? "text-profit" : insight.discipline >= 6 ? "text-breakeven" : "text-loss")}>
            {insight.discipline.toFixed(1)}<span className="text-sm text-faint-foreground">/10</span>
          </p>
          <p className="mt-1.5 text-center text-[10.5px] leading-snug text-faint-foreground">Based on execution scores and mistake frequency this month.</p>
        </div>
      </div>
      {shareOpen && <ShareDialog trades={allTrades} initialMode="month" onClose={() => setShareOpen(false)} />}
    </div>
  );
}
