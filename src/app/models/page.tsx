"use client";

import * as React from "react";
import {
  ArrowRight,
  Boxes,
  ChartColumn,
  Check,
  Clock,
  ListChecks,
  Pencil,
  Plus,
  Scale,
  Star,
  Target,
  Trash2,
  Trophy,
  TrendingUp,
  X,
} from "lucide-react";
import { useTradeStore, useHydrated, useActiveTrades, useActiveAccount, uid } from "@/lib/store";
import { computeStats, sessionBreakdown } from "@/lib/stats";
import { TradingModel } from "@/lib/types";
import { cn, fmtMoney, pnlColor } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Button, CardHeader, EmptyState, Field, Input } from "@/components/ui/primitives";
import { CandlePreview } from "@/components/ui/charts";
import { ChartGallery } from "@/components/ui/trade-widgets";
import { RichTextEditor, RichTextView } from "@/components/ui/rich-text";

function stripHtml(html: string) {
  const div = typeof document !== "undefined" ? document.createElement("div") : null;
  if (!div) return html;
  div.innerHTML = html;
  return div.textContent?.trim() ?? "";
}

function ModelDialog({ model, onClose, onSave }: { model: TradingModel | null; onClose: () => void; onSave: (m: TradingModel) => void }) {
  const [name, setName] = React.useState(model?.name ?? "");
  const [category, setCategory] = React.useState(model?.category ?? "");
  const [descHtml, setDescHtml] = React.useState(model?.descriptionHtml ?? (model?.description ? `<div>${model.description}</div>` : ""));
  const [checkHtml, setCheckHtml] = React.useState(
    model?.checklistHtml ?? (model?.checklist.length ? `<ol>${model.checklist.map((c) => `<li>${c}</li>`).join("")}</ol>` : "")
  );
  const [err, setErr] = React.useState("");

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={model ? "Edit model" : "Add model"}>
      <div className="card w-full max-w-xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">{model ? "Edit Model" : "Add New Model"}</h2>
          <button onClick={onClose} aria-label="Close" className="grid size-7 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-surface-2"><X className="size-4" /></button>
        </div>
        <div className="space-y-3.5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Model Name">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Liquidity Sweep" autoFocus />
            </Field>
            <Field label="Category">
              <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Trend Continuation" />
            </Field>
          </div>
          <Field label="Model Explanation">
            <RichTextEditor value={descHtml} onChange={setDescHtml} placeholder="What defines this setup? Use the toolbar for bold, lists…" minHeight={100} />
          </Field>
          <Field label="Model Checklist">
            <RichTextEditor value={checkHtml} onChange={setCheckHtml} placeholder="Entry conditions — bullets, numbers, or checklist items…" minHeight={100} />
          </Field>
          {err && <p role="alert" className="text-xs font-medium text-loss">{err}</p>}
          <div className="flex gap-2 pt-1">
            <Button variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button
              variant="primary"
              className="flex-1"
              onClick={() => {
                if (!name.trim()) return setErr("Model name is required.");
                onSave({
                  id: model?.id ?? uid("m-"),
                  name: name.trim(),
                  category: category.trim() || "General",
                  description: stripHtml(descHtml).slice(0, 220),
                  descriptionHtml: descHtml,
                  checklist: stripHtml(checkHtml) ? stripHtml(checkHtml).split("\n").filter(Boolean) : [],
                  checklistHtml: checkHtml,
                  starred: model?.starred ?? false,
                  createdAt: model?.createdAt ?? Date.now(),
                });
              }}
            >
              <Check className="size-4" /> Save Model
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ViewDialog({ model, onClose }: { model: TradingModel; onClose: () => void }) {
  const trades = useActiveTrades();
  const updateModel = useTradeStore((s) => s.updateModel);
  const live = useTradeStore((s) => s.models.find((x) => x.id === model.id)) ?? model;
  const mt = trades.filter((t) => t.modelId === model.id && !t.isDraft);
  const st = computeStats(mt);

  async function onFiles(files: FileList | File[]) {
    const imgs = live.images ?? [];
    const list = [...files].filter((f) => f.type.startsWith("image/")).slice(0, 20 - imgs.length);
    const urls = await Promise.all(
      list.map(
        (f) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const img = new Image();
              img.onload = () => {
                const scale = Math.min(1, 900 / img.width);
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
            reader.readAsDataURL(f);
          })
      )
    );
    updateModel(model.id, { images: [...imgs, ...urls].slice(0, 20) });
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`${model.name} details`}>
      <div className="card w-full max-w-xl p-5">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-base font-semibold">{model.name}</h2>
          <button onClick={onClose} aria-label="Close" className="grid size-7 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-surface-2"><X className="size-4" /></button>
        </div>
        <p className="mb-3 text-xs font-medium text-primary">{model.category}</p>
        <div className="mb-3 grid grid-cols-4 gap-2 text-center">
          {[
            ["Trades", String(st.totalTrades), ""],
            ["Win Rate", `${st.winRate.toFixed(0)}%`, "text-profit"],
            ["Avg RR", st.avgRR.toFixed(2), ""],
            ["Total PnL", fmtMoney(st.totalPnl, { sign: st.totalPnl > 0, decimals: 0 }), st.totalPnl >= 0 ? "text-profit" : "text-loss"],
          ].map(([l, v, c]) => (
            <div key={l as string} className="rounded-lg border border-border bg-surface-2 p-2">
              <p className="label !text-[9px]">{l}</p>
              <p className={cn("num text-sm font-bold", c)}>{v}</p>
            </div>
          ))}
        </div>
        {(model.descriptionHtml || model.description) && (
          <div className="mb-3">
            <p className="label mb-1">Explanation</p>
            {model.descriptionHtml ? <RichTextView html={model.descriptionHtml} /> : <p className="text-[13px] text-muted-foreground">{model.description}</p>}
          </div>
        )}
        <div className="mb-3">
          <p className="label mb-1.5">Chart Examples</p>
          <ChartGallery
            images={live.images ?? []}
            onAdd={onFiles}
            onRemove={(i) => updateModel(model.id, { images: (live.images ?? []).filter((_, j) => j !== i) })}
            height={200}
          />
        </div>
        {(model.checklistHtml || model.checklist.length > 0) && (
          <div className="rounded-xl border border-border bg-surface-2 p-3">
            <p className="label mb-1.5">Checklist</p>
            {model.checklistHtml ? (
              <RichTextView html={model.checklistHtml} />
            ) : (
              <ol className="list-decimal space-y-1 pl-5 text-[13px] text-muted-foreground">
                {model.checklist.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ModelsPage() {
  const hydrated = useHydrated();
  const trades = useActiveTrades();
  useActiveAccount();
  const { models, addModel, updateModel, deleteModel } = useTradeStore();
  const [editTarget, setEditTarget] = React.useState<TradingModel | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [viewTarget, setViewTarget] = React.useState<TradingModel | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState<string | null>(null);

  const rows = React.useMemo(
    () =>
      models
        .map((m) => ({ m, st: computeStats(trades.filter((t) => t.modelId === m.id && !t.isDraft)) }))
        .sort((a, b) => b.st.totalPnl - a.st.totalPnl),
    [models, trades]
  );
  const traded = rows.filter((r) => r.st.totalTrades > 0);
  const totalModelTrades = traded.reduce((s, r) => s + r.st.totalTrades, 0);
  const avgWin = traded.length ? traded.reduce((s, r) => s + r.st.winRate, 0) / traded.length : 0;
  const avgRR = traded.length ? traded.reduce((s, r) => s + r.st.avgRR, 0) / traded.length : 0;
  const bestModel = traded[0];
  const bestWr = [...traded].sort((a, b) => b.st.winRate - a.st.winRate)[0];
  const bestSession = [...sessionBreakdown(trades.filter((t) => t.modelId))].filter((s) => s.trades > 0).sort((a, b) => b.winRate - a.winRate)[0];

  const maxWr = Math.max(...traded.map((r) => r.st.winRate), 1);
  const maxRR = Math.max(...traded.map((r) => r.st.avgRR), 0.1);
  const maxPnl = Math.max(...traded.map((r) => Math.abs(r.st.totalPnl)), 1);

  if (!hydrated) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;

  const bar = (pct: number, color: string) => (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(3, pct)}%`, background: color }} />
    </div>
  );

  return (
    <div className="mx-auto max-w-[1360px]">
      <PageHeader
        title="Trading Models"
        subtitle="Define your setups, then let the data rank them."
        actions={
          <Button variant="primary" onClick={() => { setEditTarget(null); setDialogOpen(true); }}>
            <Plus className="size-4" /> Add New Model
          </Button>
        }
      />

      {/* Top stats */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={<Boxes />} label="Total Models" value={models.length} />
        <StatCard icon={<Trophy />} label="Best Model (PnL)" value={<span className="text-base">{bestModel?.m.name ?? "—"}</span>} />
        <StatCard icon={<Target />} label="Best Win Rate" value={<span className="text-base">{bestWr ? `${bestWr.m.name} · ${bestWr.st.winRate.toFixed(0)}%` : "—"}</span>} />
        <StatCard icon={<Scale />} label="Average RR" value={avgRR.toFixed(2)} />
        <StatCard icon={<ChartColumn />} label="Trades Using Models" value={totalModelTrades} />
        <StatCard icon={<Clock />} label="Best Session" value={<span className="text-base">{bestSession?.session ?? "—"}</span>} />
      </div>

      {/* Model cards */}
      {models.length ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {rows.map(({ m, st }, i) => (
            <div key={m.id} className="card card-hover flex flex-col p-4 transition-transform duration-150 hover:-translate-y-0.5">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="num grid size-6 shrink-0 place-items-center rounded-md bg-primary-soft text-xs font-bold text-primary">{i + 1}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{m.name}</p>
                    <p className="truncate text-[11px] text-faint-foreground">{m.category}</p>
                  </div>
                </div>
                <button onClick={() => updateModel(m.id, { starred: !m.starred })} aria-label={m.starred ? "Unstar model" : "Star model"} className="cursor-pointer text-faint-foreground transition-colors hover:text-primary">
                  <Star className={cn("size-4", m.starred && "fill-primary text-primary")} />
                </button>
              </div>

              <div className="mb-3 overflow-hidden rounded-xl border border-border bg-surface-2 p-2">
                {m.images?.length ? (
                  <img src={m.images[0]} alt={`${m.name} chart example`} className="h-[72px] w-full rounded-lg object-cover" />
                ) : (
                  <CandlePreview seed={m.id.split("").reduce((s, c) => s + c.charCodeAt(0), 0)} height={72} annotation={m.name} />
                )}
              </div>

              <ul className="mb-3 space-y-1.5 text-xs">
                <li className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-muted-foreground"><ListChecks className="size-3.5" /> Trades</span><span className="num font-bold">{st.totalTrades}</span></li>
                <li className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-muted-foreground"><Target className="size-3.5" /> Win Rate</span><span className={cn("num font-bold", st.winRate >= 55 ? "text-profit" : st.winRate >= 45 ? "text-breakeven" : "text-loss")}>{st.winRate.toFixed(0)}%</span></li>
                <li className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-muted-foreground"><Scale className="size-3.5" /> Average RR</span><span className="num font-bold">{st.avgRR.toFixed(1)}</span></li>
                <li className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-muted-foreground"><TrendingUp className="size-3.5" /> Total PnL</span><span className={cn("num font-bold", pnlColor(st.totalPnl))}>{fmtMoney(st.totalPnl, { sign: st.totalPnl > 0, decimals: 0 })}</span></li>
              </ul>

              <div className="mt-auto flex gap-1.5">
                <Button size="sm" variant="secondary" className="flex-1" onClick={() => setViewTarget(m)}>
                  View <ArrowRight className="size-3.5" />
                </Button>
                <Button size="sm" onClick={() => { setEditTarget(m); setDialogOpen(true); }} aria-label={`Edit ${m.name}`}><Pencil className="size-3.5" /></Button>
                {confirmDelete === m.id ? (
                  <Button size="sm" variant="danger" onClick={() => { deleteModel(m.id); setConfirmDelete(null); }}>Sure?</Button>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(m.id)} aria-label={`Delete ${m.name}`}><Trash2 className="size-3.5" /></Button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card mt-3">
          <EmptyState
            icon={<Boxes />}
            title="No models yet"
            hint="Define your trading setups to start tracking which ones actually make money."
            action={<Button variant="primary" size="sm" onClick={() => { setEditTarget(null); setDialogOpen(true); }}><Plus className="size-4" /> Add New Model</Button>}
          />
        </div>
      )}

      {/* Comparison table — one row per model */}
      {traded.length > 0 && (
        <div className="card mt-3 p-5">
          <CardHeader title="Model Performance Comparison" />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="label pb-2 pr-4 !text-[10px]">Model</th>
                  <th className="label w-[22%] pb-2 pr-4 !text-[10px]">Win Rate</th>
                  <th className="label w-[22%] pb-2 pr-4 !text-[10px]">Average RR</th>
                  <th className="label w-[26%] pb-2 !text-[10px]">Total PnL</th>
                </tr>
              </thead>
              <tbody>
                {traded.map(({ m, st }) => (
                  <tr key={m.id} className="border-b border-border transition-colors last:border-0 hover:bg-surface-2/50">
                    <td className="py-2.5 pr-4">
                      <p className="text-[13px] font-semibold">{m.name}</p>
                      <p className="num text-[10.5px] text-faint-foreground">{st.totalTrades} trades</p>
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-2.5">
                        {bar((st.winRate / maxWr) * 100, "var(--profit)")}
                        <span className="num w-10 shrink-0 text-right text-xs font-semibold">{st.winRate.toFixed(0)}%</span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-2.5">
                        {bar((st.avgRR / maxRR) * 100, "var(--primary)")}
                        <span className="num w-10 shrink-0 text-right text-xs font-semibold">{st.avgRR.toFixed(1)}</span>
                      </div>
                    </td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-2.5">
                        {bar((Math.abs(st.totalPnl) / maxPnl) * 100, st.totalPnl >= 0 ? "var(--profit)" : "var(--loss)")}
                        <span className={cn("num w-20 shrink-0 text-right text-xs font-semibold", pnlColor(st.totalPnl))}>
                          {fmtMoney(st.totalPnl, { sign: st.totalPnl > 0, decimals: 0 })}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {dialogOpen && (
        <ModelDialog
          model={editTarget}
          onClose={() => setDialogOpen(false)}
          onSave={(m) => {
            if (editTarget) updateModel(m.id, m);
            else addModel(m);
            setDialogOpen(false);
          }}
        />
      )}
      {viewTarget && <ViewDialog model={viewTarget} onClose={() => setViewTarget(null)} />}
    </div>
  );
}
