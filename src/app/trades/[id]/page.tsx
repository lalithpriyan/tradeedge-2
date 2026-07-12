"use client";

import * as React from "react";
import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Share2,
  BrainCircuit,
  ChartCandlestick,
  ChevronLeft,
  ChevronRight,
  Copy,
  ListChecks,
  Pencil,
  ShieldCheck,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useTradeStore, useHydrated, useActiveAccount } from "@/lib/store";
import { fmtDuration, fmtTime12, gradeFromScore, tradeDurationMin, tradeScore } from "@/lib/types";
import { cn, fmtMoney, pnlColor } from "@/lib/utils";
import { Button, ProgressRing, EmptyState } from "@/components/ui/primitives";
import { ChartGallery } from "@/components/ui/trade-widgets";
import { ShareDialog } from "@/components/ui/share-dialog";

const RATING_META = [
  { key: "technical" as const, noteKey: "technicalNote" as const, label: "Technical Analysis", icon: ChartCandlestick },
  { key: "risk" as const, noteKey: "riskNote" as const, label: "Risk Management", icon: ShieldCheck },
  { key: "psychology" as const, noteKey: "psychologyNote" as const, label: "Psychology", icon: BrainCircuit },
  { key: "rules" as const, noteKey: "rulesNote" as const, label: "Rule Followed", icon: ListChecks },
];

export default function TradeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const hydrated = useHydrated();
  const router = useRouter();
  const { trades, models, accounts, deleteTrade } = useTradeStore();
  useActiveAccount();
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [shareOpen, setShareOpen] = React.useState(false);

  const sorted = React.useMemo(
    () => [...trades].filter((t) => !t.isDraft).sort((a, b) => (a.date + a.entryTime).localeCompare(b.date + b.entryTime)),
    [trades]
  );
  const trade = trades.find((t) => t.id === id);
  const idx = sorted.findIndex((t) => t.id === id);
  const prev = idx > 0 ? sorted[idx - 1] : null;
  const next = idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : null;

  if (!hydrated) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;
  if (!trade)
    return (
      <div className="mx-auto max-w-xl pt-20">
        <EmptyState title="Trade not found" hint="It may have been deleted." action={<Link href="/trades"><Button variant="primary" size="sm">Back to All Trades</Button></Link>} />
      </div>
    );

  const model = models.find((m) => m.id === trade.modelId);
  const account = accounts.find((a) => a.id === trade.accountId);
  const score = tradeScore(trade.ratings);
  const { grade, label: gradeLabel } = gradeFromScore(score);

  const dayTrades = trades
    .filter((x) => !x.isDraft && x.date === trade.date && x.accountId === trade.accountId)
    .sort((a, b) => a.entryTime.localeCompare(b.entryTime));
  const dayPnl = dayTrades.reduce((s, x) => s + x.pnl, 0);
  const dayIndex = dayTrades.findIndex((x) => x.id === trade.id) + 1;
  const pctOfAccount = account ? (trade.pnl / account.size) * 100 : null;
  const rMin = -2, rMax = 4;
  const rPos = (v: number) => ((Math.max(rMin, Math.min(rMax, v)) - rMin) / (rMax - rMin)) * 100;

  const stat = (label: string, value: React.ReactNode, cls = "") => (
    <div className="rounded-lg border border-border bg-surface-2 px-2.5 py-1.5">
      <p className="label !text-[9px]">{label}</p>
      <p className={cn("num truncate text-[12.5px] font-semibold", cls)}>{value}</p>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-col gap-3 xl:h-[calc(100dvh-3rem)] xl:overflow-hidden">
      {/* Header */}
      <header className="flex shrink-0 flex-wrap items-center gap-3">
        <Link href="/trades" aria-label="Back to all trades" className="grid size-9 place-items-center rounded-xl border border-border text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary">
          <ArrowLeft className="size-4" />
        </Link>
        <div className="flex items-baseline gap-2">
          <h1 className="text-xl font-bold tracking-tight">{trade.pair}</h1>
          <span className="text-xs text-muted-foreground">{trade.pairName}</span>
        </div>
        <span className={cn("flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold", trade.direction === "Buy" ? "border-profit/40 bg-profit-soft text-profit" : "border-loss/40 bg-loss-soft text-loss")}>
          {trade.direction === "Buy" ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
          {trade.direction}
        </span>
        <span className={cn("rounded-lg border px-2 py-1 text-xs font-semibold", trade.result === "Take Profit" ? "border-profit/40 bg-profit-soft text-profit" : trade.result === "Stop Loss" ? "border-loss/40 bg-loss-soft text-loss" : "border-breakeven/40 bg-breakeven/10 text-breakeven")}>
          {trade.result}
        </span>
        <span className={cn("num text-lg font-bold", pnlColor(trade.pnl))}>{fmtMoney(trade.pnl, { sign: true })}</span>
        <span className={cn("num text-sm font-semibold", pnlColor(trade.rr))}>{trade.rr >= 0 ? "+" : ""}{trade.rr.toFixed(2)} R</span>

        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setShareOpen(true)}><Share2 className="size-3.5" /> Share</Button>
          <Link href={`/add-trade?edit=${trade.id}`}><Button size="sm" variant="outline"><Pencil className="size-3.5" /> Edit</Button></Link>
          <Button size="sm" onClick={() => router.push(`/add-trade?from=${trade.id}`)}><Copy className="size-3.5" /> Duplicate</Button>
          {confirmDelete ? (
            <>
              <Button size="sm" variant="danger" onClick={() => { deleteTrade(trade.id); router.push("/trades"); }}>Confirm</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            </>
          ) : (
            <Button size="sm" variant="danger" onClick={() => setConfirmDelete(true)}><Trash2 className="size-3.5" /> Delete</Button>
          )}
          <Button size="sm" disabled={!prev} onClick={() => prev && router.push(`/trades/${prev.id}`)} aria-label="Previous trade" className="size-9 p-0"><ChevronLeft className="size-4" /></Button>
          <Button size="sm" disabled={!next} onClick={() => next && router.push(`/trades/${next.id}`)} aria-label="Next trade" className="size-9 p-0"><ChevronRight className="size-4" /></Button>
        </div>
      </header>

      <div className="grid min-h-0 gap-3 xl:flex-1 xl:grid-cols-[1fr_440px]">
        {/* Left column */}
        <div className="flex min-h-0 flex-col gap-3">
          {/* Info grid */}
          <section className="card card-hover shrink-0 p-4">
            <h2 className="label mb-2.5">Trade Information</h2>
            <div className="grid grid-cols-3 gap-2 md:grid-cols-5">
              {stat("Date", new Date(trade.date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }))}
              {stat("Session", trade.session)}
              {stat("Account", account?.name ?? "—")}
              {stat("Model", model?.name ?? "—")}
              {stat("Duration", fmtDuration(tradeDurationMin(trade)))}
              {stat("Entry Time", fmtTime12(trade.entryTime))}
              {stat("Exit Time", fmtTime12(trade.exitTime))}
              {stat("Risk", fmtMoney(trade.risk, { decimals: 0 }), "text-loss")}
              {stat("Entry Price", trade.entryPrice || "—")}
              {stat("Exit Price", trade.exitPrice || "—")}
            </div>
          </section>

          {/* Ratings with notes */}
          <section className="card card-hover shrink-0 p-4">
            <h2 className="label mb-2.5">Execution Review</h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {RATING_META.map(({ key, noteKey, label, icon: Icon }) => {
                const v = trade.ratings[key];
                const note = trade.ratings[noteKey];
                return (
                  <div key={key} className="rounded-xl border border-border bg-surface-2 px-3.5 py-3">
                    <div className="mb-1.5 flex items-center gap-2">
                      <Icon className="size-4 text-primary" />
                      <span className="text-xs font-semibold">{label}</span>
                      <span className="ml-auto flex gap-0.5" aria-label={`${v} of 5`}>
                        {[1, 2, 3, 4, 5].map((i) => (
                          <svg key={i} width={12} height={12} viewBox="0 0 24 24" fill={i <= v ? "#d9a514" : "none"} stroke={i <= v ? "#d9a514" : "var(--faint-foreground)"} strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.5c.16-.4.88-.4 1.04 0l2.12 5.11 5.52.44c.44.04.61.58.28.86l-4.2 3.6 1.28 5.38c.1.43-.36.76-.74.53L12 16.53l-4.78 2.9c-.38.22-.84-.11-.74-.54l1.28-5.39-4.2-3.6c-.33-.28-.15-.81.28-.85l5.51-.44 2.13-5.12Z" />
                          </svg>
                        ))}
                      </span>
                      <span className={cn("num text-xs font-bold", v >= 4 ? "text-profit" : v >= 3 ? "text-breakeven" : "text-loss")}>{v}/5</span>
                    </div>
                    <p className="text-[12px] leading-relaxed text-muted-foreground">
                      {note || <span className="text-faint-foreground">No notes.</span>}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Trade Context — fills the remaining space with useful depth */}
          <section className="card card-hover flex min-h-0 flex-1 flex-col p-4">
            <h2 className="label mb-3">Trade Context</h2>
            <div className="mb-4">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="label !text-[9px]">R-Multiple</span>
                <span className={cn("num text-xs font-bold", pnlColor(trade.rr))}>{trade.rr >= 0 ? "+" : ""}{trade.rr.toFixed(2)}R</span>
              </div>
              <div className="relative h-3 rounded-full bg-surface-2">
                <span className="absolute inset-y-0 w-px bg-border-strong" style={{ left: `${rPos(0)}%` }} aria-hidden />
                <span
                  className={cn("absolute inset-y-[3px] rounded-full", trade.rr >= 0 ? "bg-profit" : "bg-loss")}
                  style={{
                    left: `${Math.min(rPos(0), rPos(trade.rr))}%`,
                    width: `${Math.max(0.8, Math.abs(rPos(trade.rr) - rPos(0)))}%`,
                  }}
                  aria-hidden
                />
                <span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground" style={{ left: `${rPos(trade.rr)}%` }} aria-hidden />
              </div>
              <div className="num mt-1 flex justify-between text-[10px] text-faint-foreground">
                <span>-2R</span><span>0</span><span>+2R</span><span>+4R</span>
              </div>
            </div>
            <div className="grid flex-1 grid-cols-2 gap-2 lg:grid-cols-4">
              {[
                ["Day P&L · " + new Date(trade.date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }), fmtMoney(dayPnl, { sign: true, decimals: 0 }), pnlColor(dayPnl)],
                ["Trade of the Day", `${dayIndex} of ${dayTrades.length}`, ""],
                ["Account Impact", pctOfAccount != null ? `${pctOfAccount >= 0 ? "+" : ""}${pctOfAccount.toFixed(2)}%` : "—", pctOfAccount != null ? pnlColor(pctOfAccount) : ""],
                ["Reward : Risk Taken", trade.risk > 0 ? `${Math.abs(trade.pnl / trade.risk).toFixed(2)} : 1` : "—", ""],
              ].map(([l, v, c]) => (
                <div key={l as string} className="flex flex-col justify-center rounded-xl border border-border bg-surface-2 px-3 py-2.5">
                  <p className="label !text-[9px]">{l}</p>
                  <p className={cn("num mt-0.5 text-base font-bold", c)}>{v}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right: chart gallery + model + score */}
        <div className="flex min-h-0 flex-col gap-3">
        <section className="card card-hover flex min-h-0 flex-1 flex-col p-4">
          <h2 className="label mb-2.5 shrink-0">Trade Chart</h2>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <ChartGallery images={trade.screenshots} editable={false} height={300} />
            {trade.screenshots.length === 0 && (
              <p className="mt-2 text-center text-[11px] text-faint-foreground">Add screenshots by editing this trade.</p>
            )}
          </div>
        </section>

        {model && (
          <section className="card card-hover shrink-0 p-4">
            <p className="label mb-1">Model · {model.name}</p>
            <p className="text-[12px] leading-relaxed text-muted-foreground">{model.description}</p>
            <Link href="/models" className="mt-1.5 inline-block text-[11px] font-medium text-primary hover:underline">View model performance →</Link>
          </section>
        )}

        {/* Score — same layout as Add Trade's Live Score */}
        <section className="card card-hover flex shrink-0 items-center justify-between gap-4 p-4">
          <div className="min-w-0 flex-1">
            <h2 className="label mb-2">Score</h2>
            <ul className="space-y-1 text-[11.5px]">
              {RATING_META.map(({ key, label }) => (
                <li key={key} className="flex items-center justify-between">
                  <span className="truncate text-muted-foreground">{label}</span>
                  <span className={cn("num font-bold", trade.ratings[key] >= 4 ? "text-profit" : trade.ratings[key] >= 3 ? "text-breakeven" : "text-loss")}>
                    {trade.ratings[key]}/5
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <ProgressRing value={score} size={88} stroke={7} color={score >= 75 ? "var(--primary)" : score >= 50 ? "var(--breakeven)" : "var(--loss)"}>
            <span className="num text-xl font-bold">{score}</span>
          </ProgressRing>
          <div className="text-center">
            <p className="label">Grade</p>
            <p className="num text-2xl font-bold text-primary">{grade}</p>
            <p className="text-[10px] text-muted-foreground">{gradeLabel}</p>
          </div>
        </section>
        </div>
      </div>
      {shareOpen && (
        <ShareDialog trades={trades} trade={trade} modelName={model?.name} fixedTrade onClose={() => setShareOpen(false)} />
      )}
    </div>
  );
}
