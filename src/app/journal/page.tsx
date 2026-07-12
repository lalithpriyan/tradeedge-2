"use client";

import * as React from "react";
import Link from "next/link";
import { BrainCircuit, ChartCandlestick, Check, GripVertical, Pencil, Plus, ShieldCheck, Sparkles, Trash2, X } from "lucide-react";
import { useTradeStore, useHydrated, uid } from "@/lib/store";
import { JournalNote } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button, Textarea } from "@/components/ui/primitives";

type Category = JournalNote["category"];

const COLUMNS: { key: Category; label: string; icon: React.ElementType; hint: string }[] = [
  { key: "technical", label: "Technical Analysis", icon: ChartCandlestick, hint: "Setups, structure, entries" },
  { key: "risk", label: "Risk Management", icon: ShieldCheck, hint: "Sizing, stops, exposure" },
  { key: "psychology", label: "Psychology", icon: BrainCircuit, hint: "Emotions, discipline, tilt" },
];

/* ---------- similarity clustering for Auto Analysis ---------- */
const STOP = new Set("i am is was were the a an of to in on at my me we our and or but because it its this that not no so too very just have has had did do been being with for as by".split(" "));

function keywords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w))
      .map((w) => (w.endsWith("ing") ? w.slice(0, -3) : w.endsWith("ed") || w.endsWith("es") ? w.slice(0, -2) : w.endsWith("s") ? w.slice(0, -1) : w))
  );
}

function similarity(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / Math.min(a.size, b.size);
}

interface Cluster {
  label: string;
  count: number;
  notes: JournalNote[];
}

function clusterNotes(notes: JournalNote[]): Cluster[] {
  const clusters: { keys: Set<string>; notes: JournalNote[] }[] = [];
  for (const n of notes) {
    const k = keywords(n.text);
    let placed = false;
    for (const c of clusters) {
      if (similarity(k, c.keys) >= 0.5) {
        c.notes.push(n);
        for (const w of k) c.keys.add(w);
        placed = true;
        break;
      }
    }
    if (!placed) clusters.push({ keys: k, notes: [n] });
  }
  return clusters
    .map((c) => {
      const label = [...c.notes].sort((x, y) => x.text.length - y.text.length)[0].text;
      return { label: label.charAt(0).toUpperCase() + label.slice(1), count: c.notes.length, notes: c.notes };
    })
    .sort((a, b) => b.count - a.count);
}

export default function JournalPage() {
  const hydrated = useHydrated();
  const { journalNotes, trades, addNote, updateNote, deleteNote, reorderNotes } = useTradeStore();
  const [auto, setAuto] = React.useState(false);
  const [dragId, setDragId] = React.useState<string | null>(null);
  const [editTarget, setEditTarget] = React.useState<JournalNote | null>(null);
  const [addTarget, setAddTarget] = React.useState<Category | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);

  const byCat = React.useMemo(() => {
    const m: Record<Category, JournalNote[]> = { technical: [], risk: [], psychology: [] };
    for (const n of journalNotes) m[n.category].push(n);
    for (const k of Object.keys(m) as Category[]) m[k].sort((a, b) => a.order - b.order || b.createdAt - a.createdAt);
    return m;
  }, [journalNotes]);

  function handleDrop(targetCat: Category, targetId: string | null) {
    if (!dragId) return;
    const note = journalNotes.find((n) => n.id === dragId);
    if (!note) return;
    const list = byCat[targetCat].filter((n) => n.id !== dragId).map((n) => n.id);
    const insertAt = targetId ? list.indexOf(targetId) : list.length;
    list.splice(insertAt < 0 ? list.length : insertAt, 0, dragId);
    if (note.category !== targetCat) updateNote(dragId, { category: targetCat });
    reorderNotes(targetCat, list);
    setDragId(null);
  }

  if (!hydrated) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;

  return (
    <div className="mx-auto flex h-[calc(100dvh-3rem)] max-w-[1360px] flex-col">
      <PageHeader
        title="Journal"
        subtitle="Every note you log with a trade lands here — your patterns, in plain sight."
        actions={
          <button
            onClick={() => setAuto((a) => !a)}
            aria-pressed={auto}
            className={cn(
              "flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-all",
              auto ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-muted-foreground hover:border-border-strong"
            )}
          >
            <Sparkles className="size-4" />
            Auto Analysis
            <span className={cn("relative h-4 w-7 rounded-full transition-colors", auto ? "bg-primary" : "bg-border-strong")}>
              <span className={cn("absolute top-0.5 size-3 rounded-full bg-white transition-transform", auto ? "translate-x-3.5" : "translate-x-0.5")} />
            </span>
          </button>
        }
      />

      <div className="grid min-h-0 flex-1 gap-3 pb-2 lg:grid-cols-3">
        {COLUMNS.map(({ key, label, icon: Icon, hint }) => {
          const notes = byCat[key];
          const clusters = auto ? clusterNotes(notes) : null;
          return (
            <section
              key={key}
              className="card flex min-h-0 flex-col"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); handleDrop(key, null); }}
            >
              <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-3">
                <Icon className="size-4 text-primary" />
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-semibold leading-tight">{label}</h2>
                  <p className="text-[10.5px] text-faint-foreground">{hint}</p>
                </div>
                <span className="num rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">{notes.length}</span>
                <button
                  onClick={() => setAddTarget(key)}
                  aria-label={`Add note to ${label}`}
                  className="grid size-7 cursor-pointer place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
                >
                  <Plus className="size-3.5" />
                </button>
              </div>

              <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2.5">
                {auto && clusters ? (
                  clusters.length ? (
                    clusters.map((c, i) => (
                      <div key={i} className="rounded-lg border border-border bg-surface-2 px-3 py-2">
                        <div className="flex items-start gap-2">
                          <span
                            className={cn(
                              "num mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold",
                              c.count >= 5 ? "bg-loss-soft text-loss" : c.count >= 2 ? "bg-breakeven/15 text-breakeven" : "bg-surface text-faint-foreground"
                            )}
                          >
                            {c.count}×
                          </span>
                          <p className="min-w-0 flex-1 text-[12.5px] font-medium leading-snug">{c.label}</p>
                        </div>
                        {c.count > 1 && (
                          <p className="mt-1 pl-8 text-[10px] text-faint-foreground">combined from {c.count} similar notes</p>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="px-2 py-6 text-center text-xs text-faint-foreground">Nothing to analyze yet.</p>
                  )
                ) : notes.length ? (
                  notes.map((n) => {
                    const trade = n.tradeId ? trades.find((t) => t.id === n.tradeId) : null;
                    const sel = selected === n.id;
                    return (
                      <div
                        key={n.id}
                        draggable
                        onDragStart={() => setDragId(n.id)}
                        onDragEnd={() => setDragId(null)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => { e.preventDefault(); e.stopPropagation(); handleDrop(key, n.id); }}
                        onClick={() => setSelected(sel ? null : n.id)}
                        className={cn(
                          "group cursor-grab rounded-lg border bg-surface-2 px-3 py-2 transition-all active:cursor-grabbing",
                          dragId === n.id ? "opacity-40" : "hover:-translate-y-px hover:border-border-strong",
                          sel ? "border-primary/60 ring-1 ring-primary/40" : "border-border"
                        )}
                      >
                        <div className="flex items-start gap-2">
                          <GripVertical className="mt-0.5 size-3.5 shrink-0 text-faint-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                          <p className="min-w-0 flex-1 text-[12.5px] leading-snug">{n.text}</p>
                        </div>
                        <div className="mt-1 flex items-center gap-2 pl-5">
                          {trade && (
                            <Link
                              href={`/trades/${trade.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className={cn("num text-[10px] font-medium hover:underline", trade.pnl >= 0 ? "text-profit" : "text-loss")}
                            >
                              {trade.pair} · {trade.date}
                            </Link>
                          )}
                          {sel && (
                            <span className="ml-auto flex gap-1">
                              <button
                                onClick={(e) => { e.stopPropagation(); setEditTarget(n); }}
                                aria-label="Edit note"
                                className="grid size-6 cursor-pointer place-items-center rounded-md border border-border text-muted-foreground hover:border-primary/50 hover:text-primary"
                              >
                                <Pencil className="size-3" />
                              </button>
                              <button
                                onClick={(e) => { e.stopPropagation(); deleteNote(n.id); }}
                                aria-label="Remove note"
                                className="grid size-6 cursor-pointer place-items-center rounded-md border border-border text-muted-foreground hover:border-loss/50 hover:text-loss"
                              >
                                <Trash2 className="size-3" />
                              </button>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="px-2 py-6 text-center text-xs text-faint-foreground">
                    Notes you write under “{label}” when adding a trade appear here.
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {(editTarget || addTarget) && (
        <NoteDialog
          note={editTarget}
          onClose={() => { setEditTarget(null); setAddTarget(null); }}
          onSave={(text) => {
            if (editTarget) updateNote(editTarget.id, { text });
            else if (addTarget)
              addNote({ id: uid("n"), tradeId: null, category: addTarget, text, order: -1, createdAt: Date.now() });
            setEditTarget(null);
            setAddTarget(null);
          }}
        />
      )}
    </div>
  );
}

function NoteDialog({ note, onClose, onSave }: { note: JournalNote | null; onClose: () => void; onSave: (text: string) => void }) {
  const [text, setText] = React.useState(note?.text ?? "");
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={note ? "Edit note" : "Add note"}>
      <div className="card w-full max-w-sm p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">{note ? "Edit Note" : "Add Note"}</h3>
          <button onClick={onClose} aria-label="Close" className="grid size-7 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-surface-2">
            <X className="size-4" />
          </button>
        </div>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} className="min-h-24 text-sm" autoFocus />
        <div className="mt-3 flex gap-2">
          <Button variant="secondary" size="sm" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button variant="primary" size="sm" className="flex-1" disabled={!text.trim()} onClick={() => onSave(text.trim())}>
            <Check className="size-3.5" /> Save
          </Button>
        </div>
      </div>
    </div>
  );
}
