"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight, BrainCircuit, Database, FlaskConical, GraduationCap, LineChart,
  Newspaper, NotebookPen, Plus, Sparkles, Star, Target, Trash2,
} from "lucide-react";
import { useTradeStore, useHydrated, useActiveAccount } from "@/lib/store";
import { computeHubStats, detectSemantics, dimBreakdown, hubInsights } from "@/lib/datahub";
import { cn, fmtMoney, pnlColor } from "@/lib/utils";
import { ThemeToggle } from "@/components/shell/page-header";
import { Button, EmptyState, ProgressRing } from "@/components/ui/primitives";
import { SessionBarChart, Donut, PnlLineChart, Sparkline } from "@/components/ui/charts";

const DB_ICON_MAP: Record<string, React.ElementType> = {
  Database, NotebookPen, FlaskConical, BrainCircuit, LineChart, Newspaper, GraduationCap, Target,
};

export default function DataHubPage() {
  const hydrated = useHydrated();
  useActiveAccount();
  const router = useRouter();
  const { databases, updateDatabase, deleteDatabase } = useTradeStore();
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState<string | null>(null);

  const sorted = [...databases].sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.createdAt - a.createdAt);
  const selected = sorted.find((d) => d.id === selectedId) ?? sorted[0];

  if (!hydrated) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;

  const st = selected ? computeHubStats(selected.records, selected.fields) : null;
  const sem = selected ? detectSemantics(selected.fields) : null;
  const insights = selected ? hubInsights(selected.records, selected.fields) : [];
  const firstDim = sem?.dims.find((d) => dimBreakdown(selected!.records, selected!.fields, d).length >= 2);
  const dimRows = selected && firstDim ? dimBreakdown(selected.records, selected.fields, firstDim).slice(0, 6) : [];

  const totalRecords = databases.reduce((s, d) => s + d.records.length, 0);

  // cumulative P&L for selected db (needs pnl + date fields)
  const equity: { label: string; value: number }[] = [];
  if (selected && sem?.pnl && sem?.date) {
    const byDay = new Map<string, number>();
    for (const r of selected.records) {
      const d = String(r.values[sem.date.id] ?? "");
      if (d) byDay.set(d, (byDay.get(d) ?? 0) + (Number(r.values[sem.pnl.id]) || 0));
    }
    let acc = 0;
    for (const d of [...byDay.keys()].sort()) { acc += byDay.get(d)!; equity.push({ label: d.slice(5), value: acc }); }
  }

  return (
    <div className="mx-auto max-w-[1360px]">
      {/* ===== Hero band ===== */}
      <header className="card relative mb-4 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/[0.12] via-transparent to-transparent" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-6 p-6">
          <div className="min-w-0 flex-1">
            <p className="label mb-1">TradeEdge · Data Hub</p>
            <h1 className="text-[26px] font-bold leading-tight tracking-tight">
              Your trading, <span className="text-primary">structured.</span>
            </h1>
            <p className="mt-1 max-w-md text-[13px] text-muted-foreground">
              Build any database — journals, backtests, psychology logs. Click any cell to edit. Analytics and insights generate themselves.
            </p>
          </div>
          <div className="flex items-center gap-6">
            {[
              ["Databases", String(databases.length)],
              ["Total Records", String(totalRecords)],
              ["Favorites", String(databases.filter((d) => d.favorite).length)],
            ].map(([l, v]) => (
              <div key={l} className="text-center">
                <p className="num text-2xl font-bold leading-none">{v}</p>
                <p className="label mt-1.5">{l}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Link href="/data/new">
              <Button variant="primary" size="lg"><Plus className="size-4" /> Create Database</Button>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {sorted.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Database />}
            title="No databases yet"
            hint="Create your first database from a template or from scratch — journal, backtests, psychology, anything."
            action={<Link href="/data/new"><Button variant="primary" size="sm"><Plus className="size-4" /> Create Database</Button></Link>}
          />
        </div>
      ) : (
        <>
          {/* ===== Selected database overview ===== */}
          {selected && st && (
            <section className="card relative mb-4 overflow-hidden border-l-2 border-l-primary">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-2/50 px-5 py-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  {React.createElement(DB_ICON_MAP[selected.icon] ?? Database, { className: "size-4 text-primary" })}
                  {selected.name}
                  <span className="label !text-[9px]">Overview</span>
                </h2>
                <Link href={`/data/${selected.id}`} className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                  Open database <ArrowRight className="size-3.5" />
                </Link>
              </div>

              <div className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_320px]">
                {/* left: KPIs + equity */}
                <div className="min-w-0">
                  <div className="mb-3 grid grid-cols-3 gap-2">
                    {[
                      ["Records", String(st.total), ""],
                      ["Net P&L", st.netPnl != null ? fmtMoney(st.netPnl, { sign: st.netPnl > 0, decimals: 0 }) : "—", st.netPnl != null ? pnlColor(st.netPnl) : ""],
                      ["Avg RR", st.avgRR != null ? st.avgRR.toFixed(2) : "—", ""],
                      ["Best Day", st.bestDay ? fmtMoney(st.bestDay.pnl, { sign: true, decimals: 0 }) : "—", "text-profit"],
                      ["Worst Day", st.worstDay ? fmtMoney(st.worstDay.pnl, { decimals: 0 }) : "—", "text-loss"],
                      ["Streaks", `${st.streakW}W · ${st.streakL}L`, ""],
                    ].map(([l, v, c]) => (
                      <div key={l as string} className="rounded-xl border border-border bg-surface-2 px-3 py-2.5">
                        <p className="label !text-[9px]">{l}</p>
                        <p className={cn("num mt-0.5 truncate text-[15px] font-bold leading-none", c)}>{v}</p>
                      </div>
                    ))}
                  </div>
                  {equity.length > 1 ? (
                    <div className="rounded-xl border border-border bg-surface-2 p-3">
                      <p className="label mb-1">Cumulative P&L</p>
                      <PnlLineChart data={equity} height={130} color={(st.netPnl ?? 0) >= 0 ? "var(--primary)" : "var(--loss)"} />
                    </div>
                  ) : dimRows.length ? (
                    <div className="rounded-xl border border-border bg-surface-2 p-3">
                      <p className="label mb-1">{firstDim!.name} breakdown</p>
                      <SessionBarChart height={130} data={dimRows.map((r) => ({ name: r.option.slice(0, 8), pnl: sem?.pnl ? r.pnl : r.count, color: sem?.pnl ? (r.pnl >= 0 ? "var(--profit)" : "var(--loss)") : "var(--primary)" }))} />
                    </div>
                  ) : null}
                </div>

                {/* middle: win rate ring + dim chart */}
                <div className="flex min-w-0 flex-col gap-3">
                  <div className="flex flex-1 items-center justify-center gap-5 rounded-xl border border-border bg-surface-2 p-3">
                    {st.winRate != null ? (
                      <>
                        <ProgressRing value={st.winRate} size={110} stroke={9} color={st.winRate >= 50 ? "var(--profit)" : "var(--loss)"}>
                          <span className="num text-xl font-bold">{st.winRate.toFixed(0)}%</span>
                          <span className="text-[9px] text-faint-foreground">win rate</span>
                        </ProgressRing>
                        <ul className="space-y-1.5 text-xs">
                          <li className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-profit" /><span className="text-muted-foreground">Wins</span><span className="num ml-2 font-semibold">{st.wins}</span></li>
                          <li className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-loss" /><span className="text-muted-foreground">Losses</span><span className="num ml-2 font-semibold">{st.losses}</span></li>
                        </ul>
                      </>
                    ) : (
                      <p className="p-4 text-center text-xs text-faint-foreground">Add a Result-style field to unlock win-rate analytics.</p>
                    )}
                  </div>
                  {dimRows.length > 0 && equity.length > 1 && (
                    <div className="rounded-xl border border-border bg-surface-2 p-3">
                      <p className="label mb-1">{firstDim!.name}</p>
                      <SessionBarChart height={104} data={dimRows.slice(0, 5).map((r) => ({ name: r.option.slice(0, 8), pnl: sem?.pnl ? r.pnl : r.count, color: sem?.pnl ? (r.pnl >= 0 ? "var(--profit)" : "var(--loss)") : "var(--primary)" }))} />
                    </div>
                  )}
                </div>

                {/* right: AI insights */}
                <div className="rounded-xl border border-primary/25 bg-primary-soft/40 p-4">
                  <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold"><Sparkles className="size-3.5 text-primary" /> AI Insights</p>
                  {insights.length ? (
                    <ul className="space-y-2.5">
                      {insights.slice(0, 4).map((t, i) => (
                        <li key={i} className="border-l-2 border-primary/40 pl-2.5 text-[12px] leading-snug text-muted-foreground">{t}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[12px] text-faint-foreground">Log at least 5 records and patterns will surface here automatically.</p>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* ===== Database cards ===== */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {sorted.map((db) => {
              const Icon = DB_ICON_MAP[db.icon] ?? Database;
              const dst = computeHubStats(db.records, db.fields);
              const active = selected?.id === db.id;
              // record activity sparkline (records per week bucket)
              const spark = (() => {
                if (db.records.length < 2) return [0, 0];
                const times = db.records.map((r) => r.createdAt).sort((a, b) => a - b);
                const min = times[0], max = times[times.length - 1] || min + 1;
                const buckets = new Array(10).fill(0);
                for (const t of times) buckets[Math.min(9, Math.floor(((t - min) / Math.max(1, max - min)) * 10))]++;
                return buckets;
              })();
              return (
                <div
                  key={db.id}
                  onClick={() => setSelectedId(db.id)}
                  className={cn(
                    "card card-hover group relative cursor-pointer overflow-hidden transition-transform duration-150 hover:-translate-y-0.5",
                    active && "border-primary/50 ring-1 ring-primary/30"
                  )}
                >
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-primary/[0.07] to-transparent" aria-hidden />
                  <div className="relative p-4">
                    <div className="mb-2.5 flex items-start gap-2.5">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary/25 to-primary/5 text-primary ring-1 ring-primary/25">
                        <Icon className="size-4.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">{db.name}</p>
                        <p className="num text-[11px] text-faint-foreground">{db.records.length} records · {db.fields.length} fields</p>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); updateDatabase(db.id, { favorite: !db.favorite }); }}
                        aria-label={db.favorite ? "Unfavorite" : "Favorite"}
                        className="cursor-pointer text-faint-foreground transition-colors hover:text-primary"
                      >
                        <Star className={cn("size-4", db.favorite && "fill-primary text-primary")} />
                      </button>
                    </div>

                    <div className="mb-2 flex items-center gap-3">
                      {dst.winRate != null && (
                        <ProgressRing value={dst.winRate} size={44} stroke={4.5} color={dst.winRate >= 50 ? "var(--profit)" : "var(--loss)"}>
                          <span className="num text-[10px] font-bold">{dst.winRate.toFixed(0)}</span>
                        </ProgressRing>
                      )}
                      <div className="min-w-0 flex-1">
                        <Sparkline data={spark} color="var(--primary)" height={30} />
                      </div>
                      {dst.netPnl != null && (
                        <span className={cn("num text-sm font-bold", pnlColor(dst.netPnl))}>{fmtMoney(dst.netPnl, { sign: true, decimals: 0 })}</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <p className="line-clamp-1 pr-2 text-[11.5px] text-faint-foreground">{db.description || "Custom database"}</p>
                      <span className="flex shrink-0 gap-1.5 opacity-0 transition-opacity group-hover:opacity-100">
                        {confirmDelete === db.id ? (
                          <button onClick={(e) => { e.stopPropagation(); deleteDatabase(db.id); setConfirmDelete(null); }} className="cursor-pointer rounded bg-loss-soft px-1.5 py-0.5 text-[10px] font-semibold text-loss">Sure?</button>
                        ) : (
                          <button onClick={(e) => { e.stopPropagation(); setConfirmDelete(db.id); }} aria-label={`Delete ${db.name}`} className="cursor-pointer text-faint-foreground hover:text-loss"><Trash2 className="size-3.5" /></button>
                        )}
                        <button onClick={(e) => { e.stopPropagation(); router.push(`/data/${db.id}`); }} aria-label={`Open ${db.name}`} className="cursor-pointer text-faint-foreground hover:text-primary"><ArrowRight className="size-4" /></button>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            <Link
              href="/data/new"
              className="grid min-h-[150px] cursor-pointer place-items-center rounded-xl border-2 border-dashed border-border text-muted-foreground transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:text-primary"
            >
              <span className="flex flex-col items-center gap-1.5 text-sm font-medium">
                <Plus className="size-6" /> Create Database
              </span>
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
