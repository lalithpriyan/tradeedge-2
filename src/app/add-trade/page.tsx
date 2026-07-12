"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, BrainCircuit, ChartCandlestick, Check, CircleCheck, FileText, ListChecks, Pencil, ShieldCheck, TrendingDown, TrendingUp, X } from "lucide-react";
import { useTradeStore, useHydrated, useActiveTrades, useActiveAccount, uid } from "@/lib/store";
import {
  Direction,
  RESULTS,
  SESSIONS,
  Session,
  Trade,
  TradeResult,
  fmtDuration,
  gradeFromScore,
  tradeDurationMin,
  tradeScore,
} from "@/lib/types";
import { cn, fmtMoney } from "@/lib/utils";
import { Button, Field, Input, ProgressRing, StarRating, Textarea } from "@/components/ui/primitives";
import { PairPicker, TimeField, ChartGallery } from "@/components/ui/trade-widgets";

function downscale(file: File, maxW = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const RATING_META = [
  { key: "technical" as const, noteKey: "technicalNote" as const, label: "Technical Analysis", icon: ChartCandlestick },
  { key: "risk" as const, noteKey: "riskNote" as const, label: "Risk Management", icon: ShieldCheck },
  { key: "psychology" as const, noteKey: "psychologyNote" as const, label: "Psychology", icon: BrainCircuit },
  { key: "rules" as const, noteKey: "rulesNote" as const, label: "Rule Followed", icon: ListChecks },
];

const RESULT_STYLE: Record<TradeResult, string> = {
  "Take Profit": "border-profit/50 bg-profit-soft text-profit",
  "Stop Loss": "border-loss/50 bg-loss-soft text-loss",
  "Break Even": "border-breakeven/50 bg-breakeven/10 text-breakeven",
  "Manual Close": "border-border-strong bg-surface-2 text-foreground",
};

function RatingDialog({
  label,
  value,
  note,
  onClose,
  onSave,
}: {
  label: string;
  value: number;
  note: string;
  onClose: () => void;
  onSave: (v: number, note: string) => void;
}) {
  const [v, setV] = React.useState(value);
  const [n, setN] = React.useState(note);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Rate ${label}`}>
      <div className="card w-full max-w-sm p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">{label}</h3>
          <button onClick={onClose} aria-label="Close" className="grid size-7 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-surface-2">
            <X className="size-4" />
          </button>
        </div>
        <div className="mb-3 flex flex-col items-center gap-1.5">
          <StarRating value={v} onChange={setV} size={26} />
          <span className="num text-xs font-semibold text-muted-foreground">{v}/5</span>
        </div>
        <Textarea value={n} onChange={(e) => setN(e.target.value)} placeholder="Note — what did you observe? (goes to your Journal)" className="min-h-24 text-xs" />
        <div className="mt-3 flex gap-2">
          <Button variant="secondary" size="sm" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button variant="primary" size="sm" className="flex-1" onClick={() => onSave(v, n)}>
            <Check className="size-3.5" /> Save
          </Button>
        </div>
      </div>
    </div>
  );
}

function AddTradeInner() {
  const router = useRouter();
  const params = useSearchParams();
  const hydrated = useHydrated();
  const store = useTradeStore();
  const activeTrades = useActiveTrades();
  const account = useActiveAccount();
  const accounts = store.accounts;
  const models = store.models;

  const editId = params.get("edit");
  const fromId = params.get("from");
  const editing = editId ? store.trades.find((t) => t.id === editId) : null;
  const template = fromId ? store.trades.find((t) => t.id === fromId) : null;
  const source = editing ?? template;

  const today = new Date().toISOString().slice(0, 10);
  const [direction, setDirection] = React.useState<Direction>(source?.direction ?? "Buy");
  const [pair, setPair] = React.useState(source?.pair ?? "XAUUSD");
  const [date, setDate] = React.useState(editing?.date ?? params.get("date") ?? today);
  const [session, setSession] = React.useState<Session>(source?.session ?? "London");
  const [result, setResult] = React.useState<TradeResult>(source?.result ?? "Take Profit");
  const [risk, setRisk] = React.useState(source ? String(source.risk) : "100");
  const [profit, setProfit] = React.useState(source ? String(Math.abs(source.pnl)) : "250");
  const [entryPrice, setEntryPrice] = React.useState(source ? String(source.entryPrice) : "");
  const [exitPrice, setExitPrice] = React.useState(source ? String(source.exitPrice) : "");
  const [entryTime, setEntryTime] = React.useState(editing?.entryTime ?? "08:30");
  const [exitTime, setExitTime] = React.useState(editing?.exitTime ?? "09:45");
  const [modelId, setModelId] = React.useState<string>(source?.modelId ?? "");
  const [accountId, setAccountId] = React.useState<string>(editing?.accountId ?? account?.id ?? accounts[0]?.id ?? "");
  const [screenshots, setScreenshots] = React.useState<string[]>(editing?.screenshots ?? []);
  const [ratings, setRatings] = React.useState(
    editing?.ratings ?? { technical: 4, risk: 5, psychology: 3, rules: 4, technicalNote: "", riskNote: "", psychologyNote: "", rulesNote: "" }
  );
  const [ratingDialog, setRatingDialog] = React.useState<number | null>(null);
  const [error, setError] = React.useState("");

  const riskN = parseFloat(risk) || 0;
  const profitN = parseFloat(profit) || 0;
  const pnl = result === "Stop Loss" ? -Math.min(profitN || riskN, riskN * 2) : result === "Break Even" ? 0 : profitN;
  const rr = riskN > 0 ? pnl / riskN : 0;
  const score = tradeScore(ratings);
  const { grade, label: gradeLabel } = gradeFromScore(score);

  async function onFiles(files: FileList | File[]) {
    const list = [...files].filter((f) => f.type.startsWith("image/")).slice(0, 10 - screenshots.length);
    const urls = await Promise.all(list.map((f) => downscale(f)));
    setScreenshots((s) => [...s, ...urls].slice(0, 10));
  }

  function syncJournalNotes(tradeId: string) {
    const map = [
      ["technical", ratings.technicalNote],
      ["risk", ratings.riskNote],
      ["psychology", ratings.psychologyNote],
    ] as const;
    for (const [category, text] of map) {
      const existing = store.journalNotes.find((n) => n.tradeId === tradeId && n.category === category);
      if (text?.trim()) {
        if (existing) store.updateNote(existing.id, { text: text.trim() });
        else
          store.addNote({
            id: uid("n"),
            tradeId,
            category,
            text: text.trim(),
            order: store.journalNotes.filter((n) => n.category === category).length,
            createdAt: Date.now(),
          });
      } else if (existing) {
        store.deleteNote(existing.id);
      }
    }
  }

  function save(draft: boolean) {
    setError("");
    if (!riskN || riskN <= 0) return setError("Risk must be a positive amount.");
    if (!accountId) return setError("Pick an account.");
    const trade: Trade = {
      id: editing?.id ?? uid("t"),
      accountId,
      pair,
      pairName: store.pairs.find((p) => p.symbol === pair)?.name ?? pair,
      direction,
      date,
      session,
      result,
      rr: +rr.toFixed(2),
      risk: riskN,
      pnl: +pnl.toFixed(2),
      entryPrice: parseFloat(entryPrice) || 0,
      exitPrice: parseFloat(exitPrice) || 0,
      entryTime,
      exitTime,
      modelId: modelId || null,
      ratings,
      screenshots,
      mistakes: editing?.mistakes ?? [],
      isDraft: draft,
      createdAt: editing?.createdAt ?? Date.now(),
    };
    if (editing) store.updateTrade(editing.id, trade);
    else store.addTrade(trade);
    syncJournalNotes(trade.id);
    router.push(draft ? "/trades" : `/trades/${trade.id}`);
  }

  if (!hydrated) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;

  const chip = (active: boolean, cls: string) =>
    cn(
      "flex h-9 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border text-xs font-semibold transition-all",
      active ? cls : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
    );

  return (
    <div className="flex min-h-0 flex-col gap-3 xl:h-[calc(100dvh-3rem)] xl:overflow-hidden">
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/trades" aria-label="Back" className="grid size-9 place-items-center rounded-xl border border-border text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary">
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold tracking-tight">{editing ? "Edit Trade" : "Add Trade"}</h1>
            <p className="text-xs text-muted-foreground">{editing ? "Update the details of your trade" : "Log it while it's fresh"}</p>
          </div>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => save(true)}>
            <FileText className="size-4" /> Save as Draft
          </Button>
          <Button variant="primary" onClick={() => save(false)} className="min-w-36">
            <CircleCheck className="size-4" /> {editing ? "Update Trade" : "Save Trade"}
          </Button>
        </div>
      </header>

      <div className="grid min-h-0 gap-3 xl:flex-1 xl:grid-cols-[1fr_400px]">
        {/* Left: trade info + journal */}
        <div className="flex min-h-0 flex-col gap-3">
          <section className="card card-hover min-h-0 flex-1 overflow-y-auto p-4">
            <h2 className="label mb-3">Trade Information</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Direction">
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => setDirection("Buy")} className={chip(direction === "Buy", "border-profit/50 bg-profit-soft text-profit")}>
                    <TrendingUp className="size-3.5" /> Buy
                  </button>
                  <button type="button" onClick={() => setDirection("Sell")} className={chip(direction === "Sell", "border-loss/50 bg-loss-soft text-loss")}>
                    <TrendingDown className="size-3.5" /> Sell
                  </button>
                </div>
              </Field>

              <Field label="Pair">
                <PairPicker value={pair} onChange={setPair} />
              </Field>

              <Field label="Date">
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} max={today} />
              </Field>

              <Field label="Session" className="sm:col-span-2 lg:col-span-2">
                <div className="flex gap-1.5">
                  {SESSIONS.map((s) => (
                    <button key={s} type="button" onClick={() => setSession(s)} className={chip(session === s, "border-primary/50 bg-primary-soft text-primary")}>
                      {s.replace("New York", "NY")}
                    </button>
                  ))}
                </div>
              </Field>

              <Field label="Account">
                <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={cn("num h-10 w-full cursor-pointer appearance-none rounded-xl border border-border bg-surface-2 px-3 text-sm font-medium")} aria-label="Account">
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({a.currency}{a.size >= 1000 ? `${Math.round(a.size / 1000)}K` : a.size})</option>
                  ))}
                </select>
              </Field>

              <Field label="Result" className="sm:col-span-2 lg:col-span-2">
                <div className="flex gap-1.5">
                  {RESULTS.map((r) => (
                    <button key={r} type="button" onClick={() => setResult(r)} className={chip(result === r, RESULT_STYLE[r])}>
                      {r}
                    </button>
                  ))}
                </div>
              </Field>

              <Field label="Model">
                <select value={modelId} onChange={(e) => setModelId(e.target.value)} className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-border bg-surface-2 px-3 text-sm font-medium" aria-label="Model">
                  <option value="">No model</option>
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </Field>

              <Field label="Risk">
                <Input type="number" min="0" step="10" value={risk} onChange={(e) => setRisk(e.target.value)} />
              </Field>
              <Field label={result === "Stop Loss" ? "Loss Amount" : "Profit"}>
                <Input type="number" min="0" step="10" value={profit} onChange={(e) => setProfit(e.target.value)} disabled={result === "Break Even"} />
              </Field>
              <Field label="P&L / RR (Auto)">
                <div className={cn("num flex h-10 items-center justify-between rounded-xl border px-3 text-sm font-bold", pnl > 0 ? "border-profit/30 bg-profit-soft text-profit" : pnl < 0 ? "border-loss/30 bg-loss-soft text-loss" : "border-border bg-surface-2 text-muted-foreground")}>
                  {fmtMoney(pnl, { sign: true })}
                  <span className="text-xs font-semibold">{rr.toFixed(2)} R</span>
                </div>
              </Field>

              <Field label="Entry Price">
                <Input type="number" step="any" value={entryPrice} onChange={(e) => setEntryPrice(e.target.value)} placeholder="2335.50" />
              </Field>
              <Field label="Exit Price">
                <Input type="number" step="any" value={exitPrice} onChange={(e) => setExitPrice(e.target.value)} placeholder="2340.20" />
              </Field>
              <Field label={`Duration (Auto) — ${fmtDuration(tradeDurationMin({ entryTime, exitTime }))}`}>
                <div className="grid grid-cols-2 gap-2">
                  <TimeField value={entryTime} onChange={setEntryTime} label="Entry time" />
                  <TimeField value={exitTime} onChange={setExitTime} label="Exit time" />
                </div>
              </Field>
            </div>
          </section>

          {/* Journal & Review — compact rows */}
          <section className="card card-hover shrink-0 p-4">
            <h2 className="label mb-2.5">Journal & Review <span className="normal-case text-faint-foreground">— click a row to score & note</span></h2>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {RATING_META.map(({ key, noteKey, label, icon: Icon }, i) => {
                const v = ratings[key];
                const hasNote = !!ratings[noteKey]?.trim();
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRatingDialog(i)}
                    className="group flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-left transition-all hover:-translate-y-px hover:border-border-strong"
                  >
                    <Icon className="size-4 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium">{label}</span>
                      <span className="text-[10px] text-faint-foreground">{hasNote ? "note added" : "no note"}</span>
                    </span>
                    <span className={cn("num text-sm font-bold", v >= 4 ? "text-profit" : v >= 3 ? "text-breakeven" : "text-loss")}>{v}/5</span>
                    <Pencil className="size-3 text-faint-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: chart + live score */}
        <div className="flex min-h-0 flex-col gap-3">
          <section className="card card-hover min-h-0 flex-1 overflow-y-auto p-4">
            <h2 className="label mb-2.5">Trade Chart / Screenshots</h2>
            <ChartGallery images={screenshots} onAdd={onFiles} onRemove={(i) => setScreenshots((arr) => arr.filter((_, j) => j !== i))} height={228} />
          </section>

          <section className="card card-hover flex shrink-0 items-center justify-between gap-4 p-4">
            <div className="min-w-0 flex-1">
              <h2 className="label mb-2">Live Score</h2>
              <ul className="space-y-1 text-[11.5px]">
                {RATING_META.map(({ key, label }) => (
                  <li key={key} className="flex items-center justify-between">
                    <span className="truncate text-muted-foreground">{label}</span>
                    <span className={cn("num font-bold", ratings[key] >= 4 ? "text-profit" : ratings[key] >= 3 ? "text-breakeven" : "text-loss")}>{ratings[key]}/5</span>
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

          {/* Model checklist — pre-entry discipline reminder */}
          {modelId && (
            <section className="card card-hover shrink-0 p-4">
              <h2 className="label mb-2">{models.find((m) => m.id === modelId)?.name} — Entry Checklist</h2>
              {(() => {
                const m = models.find((x) => x.id === modelId);
                if (!m) return null;
                return m.checklist.length ? (
                  <ol className="space-y-1">
                    {m.checklist.slice(0, 6).map((c, i) => (
                      <li key={i} className="flex items-start gap-2 text-[12px] text-muted-foreground">
                        <span className="num mt-px grid size-4 shrink-0 place-items-center rounded bg-primary-soft text-[9px] font-bold text-primary">{i + 1}</span>
                        {c}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-[11.5px] text-faint-foreground">No checklist defined for this model yet.</p>
                );
              })()}
            </section>
          )}
        </div>
      </div>

      {ratingDialog !== null && (
        <RatingDialog
          label={RATING_META[ratingDialog].label}
          value={ratings[RATING_META[ratingDialog].key]}
          note={ratings[RATING_META[ratingDialog].noteKey] ?? ""}
          onClose={() => setRatingDialog(null)}
          onSave={(v, note) => {
            const { key, noteKey } = RATING_META[ratingDialog];
            setRatings((r) => ({ ...r, [key]: v, [noteKey]: note }));
            setRatingDialog(null);
          }}
        />
      )}
    </div>
  );
}

export default function AddTradePage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading…</div>}>
      <AddTradeInner />
    </React.Suspense>
  );
}
