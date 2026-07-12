"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownRight,
  ArrowUpDown,
  ArrowUpRight,
  CircleDollarSign,
  ListChecks,
  Plus,
  Search,
  Target,
  TrendingUp,
} from "lucide-react";
import { useTradeStore, useHydrated, useActiveTrades, useActiveAccount } from "@/lib/store";
import { computeStats } from "@/lib/stats";
import { gradeFromScore, tradeScore, fmtTime12 } from "@/lib/types";
import { cn, fmtMoney, pnlColor } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Badge, Button, EmptyState, Input, Select } from "@/components/ui/primitives";

type SortKey = "date" | "pnl" | "rr" | "score";

export default function TradesPage() {
  const hydrated = useHydrated();
  const router = useRouter();
  const trades = useActiveTrades();
  useActiveAccount();
  const models = useTradeStore((s) => s.models);
  const [q, setQ] = React.useState("");
  const [session, setSession] = React.useState("all");
  const [result, setResult] = React.useState("all");
  const [modelId, setModelId] = React.useState("all");
  const [direction, setDirection] = React.useState("all");
  const [sortKey, setSortKey] = React.useState<SortKey>("date");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");
  const [page, setPage] = React.useState(0);
  const PAGE = 15;

  const filtered = React.useMemo(() => {
    let ts = trades.filter((t) => !t.isDraft);
    if (q) ts = ts.filter((t) => t.pair.toLowerCase().includes(q.toLowerCase()));
    if (session !== "all") ts = ts.filter((t) => t.session === session);
    if (result !== "all") ts = ts.filter((t) => (result === "win" ? t.pnl > 0 : result === "loss" ? t.pnl < 0 : t.pnl === 0));
    if (modelId !== "all") ts = ts.filter((t) => t.modelId === modelId);
    if (direction !== "all") ts = ts.filter((t) => t.direction === direction);
    const dir = sortDir === "asc" ? 1 : -1;
    return [...ts].sort((a, b) => {
      if (sortKey === "date") return dir * (a.date + a.entryTime).localeCompare(b.date + b.entryTime);
      if (sortKey === "pnl") return dir * (a.pnl - b.pnl);
      if (sortKey === "rr") return dir * (a.rr - b.rr);
      return dir * (tradeScore(a.ratings) - tradeScore(b.ratings));
    });
  }, [trades, q, session, result, modelId, direction, sortKey, sortDir]);

  const st = React.useMemo(() => computeStats(filtered), [filtered]);
  const drafts = trades.filter((t) => t.isDraft);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const rows = filtered.slice(page * PAGE, (page + 1) * PAGE);

  React.useEffect(() => setPage(0), [q, session, result, modelId, direction]);

  function sortBy(k: SortKey) {
    if (sortKey === k) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(k);
      setSortDir("desc");
    }
  }

  if (!hydrated) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;

  const th = "px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-faint-foreground";
  const sortBtn = (k: SortKey, label: string) => (
    <button onClick={() => sortBy(k)} className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground">
      {label} <ArrowUpDown className={cn("size-3", sortKey === k && "text-primary")} />
    </button>
  );

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title="All Trades"
        subtitle="Every trade you've logged, searchable and sortable"
        actions={
          <Link href="/add-trade">
            <Button variant="primary">
              <Plus className="size-4" /> Add Trade
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard icon={<CircleDollarSign />} label="Total P&L" accent="primary" value={<span className={pnlColor(st.totalPnl)}>{fmtMoney(st.totalPnl)}</span>} />
        <StatCard icon={<ListChecks />} label="Trades" accent="cyan" value={st.totalTrades} />
        <StatCard icon={<Target />} label="Win Rate" accent="profit" value={`${st.winRate.toFixed(2)}%`} />
        <StatCard icon={<TrendingUp />} label="Profit Factor" accent="blue" value={Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : "∞"} />
      </div>

      {/* Filters */}
      <div className="card mt-4 flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-44 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search pair…" className="pl-9" aria-label="Search pair" />
        </div>
        <Select value={direction} onChange={(e) => setDirection(e.target.value)} className="w-32" aria-label="Direction filter">
          <option value="all">Direction</option>
          <option>Buy</option>
          <option>Sell</option>
        </Select>
        <Select value={session} onChange={(e) => setSession(e.target.value)} className="w-36" aria-label="Session filter">
          <option value="all">All Sessions</option>
          <option>Asia</option>
          <option>London</option>
          <option>New York AM</option>
          <option>New York PM</option>
        </Select>
        <Select value={result} onChange={(e) => setResult(e.target.value)} className="w-36" aria-label="Result filter">
          <option value="all">All Results</option>
          <option value="win">Wins</option>
          <option value="loss">Losses</option>
          <option value="be">Breakeven</option>
        </Select>
        <Select value={modelId} onChange={(e) => setModelId(e.target.value)} className="w-44" aria-label="Model filter">
          <option value="all">All Models</option>
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </Select>
      </div>

      {drafts.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber/30 bg-amber/5 px-4 py-3 text-sm">
          <Badge color="amber">Drafts</Badge>
          <span className="text-muted-foreground">{drafts.length} unsaved draft{drafts.length > 1 ? "s" : ""}:</span>
          {drafts.map((d) => (
            <Link key={d.id} href={`/add-trade?edit=${d.id}`} className="font-medium text-amber hover:underline">
              {d.pair} · {d.date}
            </Link>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="card mt-4 overflow-x-auto">
        {rows.length ? (
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className={th}>{sortBtn("date", "Date")}</th>
                <th className={th}>Pair</th>
                <th className={th}>Direction</th>
                <th className={th}>Session</th>
                <th className={th}>Model</th>
                <th className={th}>Result</th>
                <th className={cn(th, "text-right")}>{sortBtn("rr", "RR")}</th>
                <th className={cn(th, "text-right")}>{sortBtn("pnl", "P&L")}</th>
                <th className={cn(th, "text-right")}>{sortBtn("score", "Grade")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => {
                const score = tradeScore(t.ratings);
                const { grade } = gradeFromScore(score);
                const model = models.find((m) => m.id === t.modelId);
                return (
                  <tr
                    key={t.id}
                    onClick={() => router.push(`/trades/${t.id}`)}
                    className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-surface-2"
                  >
                    <td className="px-4 py-3">
                      <p className="num font-medium">{new Date(t.date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
                      <p className="num text-xs text-faint-foreground">{fmtTime12(t.entryTime)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-2 font-semibold">
                        <span className={cn("grid size-7 place-items-center rounded-md", t.pnl >= 0 ? "bg-profit-soft text-profit" : "bg-loss-soft text-loss")}>
                          {t.pnl >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                        </span>
                        {t.pair}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge color={t.direction === "Buy" ? "profit" : "loss"}>{t.direction}</Badge>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{t.session}</td>
                    <td className="px-4 py-3 text-muted-foreground">{model?.name ?? "—"}</td>
                    <td className="px-4 py-3">
                      <Badge color={t.result === "Take Profit" ? "profit" : t.result === "Stop Loss" ? "loss" : "amber"}>{t.result}</Badge>
                    </td>
                    <td className={cn("num px-4 py-3 text-right font-semibold", pnlColor(t.rr))}>
                      {t.rr >= 0 ? "+" : ""}
                      {t.rr.toFixed(2)}
                    </td>
                    <td className={cn("num px-4 py-3 text-right font-bold", pnlColor(t.pnl))}>{fmtMoney(t.pnl, { sign: true })}</td>
                    <td className="px-4 py-3 text-right">
                      <span className={cn("num font-bold", score >= 75 ? "text-primary" : score >= 50 ? "text-amber" : "text-loss")}>{grade}</span>
                      <span className="num ml-1 text-xs text-faint-foreground">{score}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <EmptyState
            title="No trades match your filters"
            hint="Try clearing filters, or log your first trade."
            action={
              <Link href="/add-trade">
                <Button variant="primary" size="sm">
                  <Plus className="size-4" /> Add Trade
                </Button>
              </Link>
            }
          />
        )}
      </div>

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span className="num">
            {page * PAGE + 1}–{Math.min((page + 1) * PAGE, filtered.length)} of {filtered.length} trades
          </span>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
              Previous
            </Button>
            <Button size="sm" onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1}>
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
