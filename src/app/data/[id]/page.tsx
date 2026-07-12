"use client";

import * as React from "react";
import { use } from "react";
import Link from "next/link";
import {
  ArrowLeft, BrainCircuit, Calendar as CalIcon, Check, ChartColumn, ChevronDown, ChevronLeft,
  ChevronRight, ChevronUp, Copy, Database, Download, Eye, FlaskConical, Filter as FilterIcon,
  GalleryVertical, GraduationCap, Kanban, LineChart, List as ListIcon, Newspaper, NotebookPen,
  MoreVertical, MoveLeft, MoveRight, Palette, Plus, SquareArrowOutUpRight, Sparkles, Star, Table as TableIcon, Target, Trash2, Upload, X,
} from "lucide-react";
import { useTradeStore, useHydrated, useActiveAccount, uid } from "@/lib/store";
import {
  DbField, DbFilter, DbRecord, DbView, FieldType, FilterOp, TradingDatabase, ViewKind,
  applyView, cellValue, computeHubStats, defaultView, detectSemantics, dimBreakdown, fid,
  hubInsights, parseCsv, toCsv,
} from "@/lib/datahub";
import { cn, fmtMoney, pnlColor } from "@/lib/utils";
import { Button, EmptyState, Field, Input, ProgressRing, Select } from "@/components/ui/primitives";
import { Cell, FieldInput, Tag, TAG_PALETTE } from "@/components/datahub/field-io";
import { SessionBarChart, Donut, PnlLineChart } from "@/components/ui/charts";

const ICON_MAP: Record<string, React.ElementType> = {
  Database, NotebookPen, FlaskConical, BrainCircuit, LineChart, Newspaper, GraduationCap, Target,
};
const VIEW_KINDS: { kind: ViewKind; label: string; icon: React.ElementType }[] = [
  { kind: "table", label: "Table", icon: TableIcon },
  { kind: "gallery", label: "Gallery", icon: GalleryVertical },
  { kind: "kanban", label: "Kanban", icon: Kanban },
  { kind: "list", label: "List", icon: ListIcon },
  { kind: "calendar", label: "Calendar", icon: CalIcon },
];
const OPS: FilterOp[] = ["is", "is not", "contains", ">", "<", "=", "is set", "is empty"];
const NEW_TYPES: { value: FieldType; label: string }[] = [
  { value: "text", label: "Text" }, { value: "longtext", label: "Long Text" }, { value: "number", label: "Number" },
  { value: "currency", label: "Currency" }, { value: "percent", label: "Percent" }, { value: "checkbox", label: "Checkbox" },
  { value: "select", label: "Select" }, { value: "multiselect", label: "Multi-select" }, { value: "rating", label: "Rating" },
  { value: "date", label: "Date" }, { value: "time", label: "Time" }, { value: "url", label: "URL" },
  { value: "images", label: "Images" }, { value: "formula", label: "Formula" },
];
const INLINE_TYPES: FieldType[] = ["text", "number", "currency", "percent", "date", "time", "url", "select", "multiselect", "rating", "checkbox"];

function recordTitle(r: DbRecord, db: TradingDatabase): string {
  const t = db.fields.find((f) => f.type === "text") ?? db.fields.find((f) => f.type === "select") ?? db.fields.find((f) => f.type === "date");
  const v = t ? cellValue(r, t, db.fields) : null;
  return v ? String(v) : "Record";
}

export default function DatabasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const hydrated = useHydrated();
  useActiveAccount();
  const store = useTradeStore();
  const db = store.databases.find((d) => d.id === id);

  const [tab, setTab] = React.useState<"data" | "analytics">("data");
  const [search, setSearch] = React.useState("");
  const [selected, setSelected] = React.useState<string[]>([]);
  const [openRec, setOpenRec] = React.useState<string | null>(null);
  const [newRec, setNewRec] = React.useState(false);
  const [panel, setPanel] = React.useState<"" | "filter" | "hide" | "field">("");
  const [editCell, setEditCell] = React.useState<{ rec: string; field: string } | null>(null);
  const [fieldMenu, setFieldMenu] = React.useState<{ id: string; x: number; y: number } | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  if (!hydrated) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;
  if (!db)
    return (
      <div className="mx-auto max-w-xl pt-20">
        <EmptyState title="Database not found" action={<Link href="/data"><Button variant="primary" size="sm">Back to Data Hub</Button></Link>} />
      </div>
    );

  const view = db.views[0] ?? defaultView();
  const patchView = (p: Partial<DbView>) => store.saveDbView(db.id, { ...view, ...p });
  const visibleFields = db.fields.filter((f) => !view.hidden.includes(f.id));
  const records = applyView(db.records, view, db.fields, search);
  const sem = detectSemantics(db.fields);
  const st = computeHubStats(db.records, db.fields);
  const Icon = ICON_MAP[db.icon] ?? Database;

  const groupField =
    db.fields.find((f) => f.id === view.groupField && f.type === "select") ??
    (sem.outcome && view.kind === "kanban" ? sem.outcome : sem.dims[0]);
  const dateField = db.fields.find((f) => f.id === view.groupField && f.type === "date") ?? sem.date;

  /* row accent: green/red rail per outcome or P&L */
  const rowAccent = (r: DbRecord): string => {
    if (sem.outcome) {
      const v = String(r.values[sem.outcome.id] ?? "").toLowerCase();
      if (v === sem.winValue?.toLowerCase()) return "var(--profit)";
      if (v === sem.lossValue?.toLowerCase()) return "var(--loss)";
      if (v) return "var(--breakeven)";
    }
    if (sem.pnl) {
      const n = Number(r.values[sem.pnl.id]);
      if (Number.isFinite(n) && n !== 0) return n > 0 ? "var(--profit)" : "var(--loss)";
    }
    return "transparent";
  };

  function moveField(fieldId: string, dir: -1 | 1) {
    const idx = db!.fields.findIndex((f) => f.id === fieldId);
    const j = idx + dir;
    if (idx < 0 || j < 0 || j >= db!.fields.length) return;
    const next = [...db!.fields];
    [next[idx], next[j]] = [next[j], next[idx]];
    store.updateDatabase(db!.id, { fields: next });
  }

  function headerSort(f: DbField) {
    if (view.sortField !== f.id) patchView({ sortField: f.id, sortDir: "asc" });
    else if (view.sortDir === "asc") patchView({ sortDir: "desc" });
    else patchView({ sortField: null });
  }

  function importCsv(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const rows = parseCsv(String(reader.result));
      if (rows.length < 2) return;
      const map = rows[0].map((h) => {
        let f = db!.fields.find((x) => x.name.toLowerCase() === h.trim().toLowerCase());
        if (!f) { f = { id: fid(), name: h.trim() || "Column", type: "text" }; store.addDbField(db!.id, f); }
        return f;
      });
      for (const row of rows.slice(1)) {
        const values: Record<string, unknown> = {};
        row.forEach((cell, i) => {
          const f = map[i];
          if (!f || cell === "") return;
          if (["number", "currency", "percent", "rating"].includes(f.type)) values[f.id] = Number(cell);
          else if (f.type === "checkbox") values[f.id] = /^(true|yes|1)$/i.test(cell);
          else if (f.type === "multiselect") values[f.id] = cell.split(";").map((s) => s.trim()).filter(Boolean);
          else values[f.id] = cell;
        });
        store.addDbRecord(db!.id, { id: uid("r"), values, createdAt: Date.now(), updatedAt: Date.now() });
      }
    };
    reader.readAsText(file);
  }

  function exportCsv() {
    const blob = new Blob([toCsv(db!)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${db!.name.replaceAll(" ", "-")}.csv`;
    a.click();
  }

  const summary = (f: DbField) => {
    const nums = records.map((r) => Number(cellValue(r, f, db.fields))).filter(Number.isFinite);
    if (["number", "currency", "percent", "formula", "rating"].includes(f.type) && nums.length) {
      const sum = nums.reduce((s, v) => s + v, 0);
      return f.type === "currency" ? `Σ ${fmtMoney(sum, { decimals: 0 })}` : `Σ ${Math.round(sum * 100) / 100} · x̄ ${(sum / nums.length).toFixed(2)}`;
    }
    const filled = records.filter((r) => { const v = cellValue(r, f, db.fields); return v != null && v !== "" && !(Array.isArray(v) && !v.length); }).length;
    return `${filled}/${records.length}`;
  };

  const editingRec = openRec ? db.records.find((r) => r.id === openRec) : null;
  const recIdx = editingRec ? records.findIndex((r) => r.id === editingRec.id) : -1;

  return (
    <div className="mx-auto max-w-[1440px]">
      {/* ===== Hero header ===== */}
      <header className="card relative mb-4 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-primary/[0.09] via-transparent to-transparent" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-4 p-5">
          <Link href="/data" aria-label="Back" className="grid size-9 shrink-0 place-items-center rounded-xl border border-border bg-surface text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary">
            <ArrowLeft className="size-4" />
          </Link>
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary/25 to-primary/5 text-primary ring-1 ring-primary/30">
            <Icon className="size-5" />
          </span>
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-[22px] font-bold tracking-tight">
              {db.name}
              <button onClick={() => store.updateDatabase(db.id, { favorite: !db.favorite })} aria-label="Favorite" className="cursor-pointer text-faint-foreground transition-colors hover:text-primary">
                <Star className={cn("size-4", db.favorite && "fill-primary text-primary")} />
              </button>
            </h1>
            <p className="text-xs text-muted-foreground">{db.description || "Custom database"}</p>
          </div>

          {/* live KPI chips */}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {[
              ["Records", String(st.total), ""],
              st.winRate != null ? ["Win Rate", `${st.winRate.toFixed(0)}%`, st.winRate >= 50 ? "text-profit" : "text-loss"] : null,
              st.netPnl != null ? ["Net P&L", fmtMoney(st.netPnl, { sign: st.netPnl > 0, decimals: 0 }), pnlColor(st.netPnl)] : null,
              st.avgRR != null ? ["Avg RR", st.avgRR.toFixed(2), ""] : null,
            ].filter(Boolean).map((x) => {
              const [l, v, c] = x as string[];
              return (
                <span key={l} className="rounded-xl border border-border bg-surface/70 px-3 py-1.5 backdrop-blur">
                  <span className="label mr-2 !text-[9px]">{l}</span>
                  <span className={cn("num text-sm font-bold", c)}>{v}</span>
                </span>
              );
            })}
          </div>
        </div>

        {/* tab row inside hero */}
        <div className="relative flex flex-wrap items-center gap-2 border-t border-border bg-surface/60 px-5 py-2.5 backdrop-blur">
          <div role="tablist" className="flex rounded-lg border border-border bg-surface-2 p-0.5">
            {VIEW_KINDS.map(({ kind, label, icon: I }) => (
              <button key={kind} role="tab" aria-selected={tab === "data" && view.kind === kind} title={label}
                onClick={() => { setTab("data"); patchView({ kind }); }}
                className={cn("flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all",
                  tab === "data" && view.kind === kind ? "bg-primary text-on-primary shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                <I className="size-4" />
              </button>
            ))}
            <span className="mx-0.5 h-5 w-px self-center bg-border" aria-hidden />
            <button role="tab" aria-selected={tab === "analytics"} title="Analytics" onClick={() => setTab("analytics")}
              className={cn("flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all",
                tab === "analytics" ? "bg-primary text-on-primary shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              <ChartColumn className="size-4" /> Analytics
            </button>
          </div>

          {tab === "data" && (
            <>
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search records…" className="h-8 w-44 text-xs" aria-label="Search records" />
              <button onClick={() => setPanel(panel === "filter" ? "" : "filter")}
                className={cn("flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors",
                  view.filters.length ? "border-primary/50 bg-primary-soft text-primary" : "border-border bg-surface-2 text-muted-foreground hover:text-foreground")}>
                <FilterIcon className="size-3.5" /> Filter{view.filters.length ? ` ${view.filters.length}` : ""}
              </button>
              <button onClick={() => setPanel(panel === "hide" ? "" : "hide")}
                className={cn("flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors",
                  view.hidden.length ? "border-primary/50 bg-primary-soft text-primary" : "border-border bg-surface-2 text-muted-foreground hover:text-foreground")}>
                <Eye className="size-3.5" /> Columns
              </button>
              <button onClick={() => setPanel(panel === "field" ? "" : "field")}
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
                <Plus className="size-3.5" /> Field
              </button>
              {(view.kind === "kanban" || view.kind === "calendar") && (
                <Select value={view.groupField ?? ""} onChange={(e) => patchView({ groupField: e.target.value || null })} className="h-8 w-36 text-xs" aria-label="Group by">
                  <option value="">{view.kind === "kanban" ? "Group: auto" : "Date: auto"}</option>
                  {db.fields.filter((f) => (view.kind === "kanban" ? f.type === "select" : f.type === "date")).map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </Select>
              )}
              <span className="num text-[11px] text-faint-foreground">{records.length} shown</span>
              <span className="ml-auto flex items-center gap-2">
                <Button size="sm" onClick={exportCsv}><Download className="size-3.5" /> CSV</Button>
                <Button size="sm" onClick={() => fileRef.current?.click()}><Upload className="size-3.5" /> Import</Button>
                <input ref={fileRef} type="file" accept=".csv" hidden onChange={(e) => e.target.files?.[0] && importCsv(e.target.files[0])} />
                <Button variant="primary" size="sm" onClick={() => setNewRec(true)}><Plus className="size-3.5" /> New Record</Button>
              </span>
            </>
          )}
        </div>
      </header>

      {tab === "analytics" ? (
        <AnalyticsTab db={db} />
      ) : (
        <>
          {panel === "filter" && <FilterPanel db={db} view={view} patchView={patchView} />}
          {panel === "hide" && (
            <div className="card mb-3 flex flex-wrap items-center gap-1.5 p-3">
              {db.fields.map((f) => {
                const hiddenF = view.hidden.includes(f.id);
                return (
                  <button key={f.id} onClick={() => patchView({ hidden: hiddenF ? view.hidden.filter((x) => x !== f.id) : [...view.hidden, f.id] })}
                    className={cn("cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition-all", hiddenF ? "border-border bg-surface text-faint-foreground line-through" : "border-primary/40 bg-primary-soft text-primary")}>
                    {f.name}
                  </button>
                );
              })}
            </div>
          )}
          {panel === "field" && <AddFieldPanel db={db} onDone={() => setPanel("")} />}

          {selected.length > 0 && (
            <div className="card mb-3 flex items-center gap-2 border-primary/40 p-2.5">
              <span className="num px-1 text-xs font-semibold">{selected.length} selected</span>
              <Button size="sm" onClick={() => { store.duplicateDbRecords(db.id, selected); setSelected([]); }}><Copy className="size-3.5" /> Duplicate</Button>
              <Button size="sm" variant="danger" onClick={() => { store.deleteDbRecords(db.id, selected); setSelected([]); }}><Trash2 className="size-3.5" /> Delete</Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Clear</Button>
            </div>
          )}

          {records.length === 0 ? (
            <div className="card">
              <EmptyState icon={<Database />} title={db.records.length ? "No records match" : "No records yet"}
                hint={db.records.length ? "Adjust filters or search." : "Log your first record — click any cell to edit inline afterwards."}
                action={<Button variant="primary" size="sm" onClick={() => setNewRec(true)}><Plus className="size-4" /> New Record</Button>} />
            </div>
          ) : view.kind === "table" ? (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm">
                <thead>
                  <tr>
                    <th className="label sticky top-0 w-12 border-b border-border bg-surface px-2 py-3 !text-[9px]">Open</th>
                    <th className="sticky top-0 w-9 border-b border-border bg-surface px-2 py-3">
                      <input type="checkbox" aria-label="Select all" checked={selected.length === records.length && records.length > 0}
                        onChange={(e) => setSelected(e.target.checked ? records.map((r) => r.id) : [])} className="size-3.5 cursor-pointer accent-[var(--primary)]" />
                    </th>
                    {visibleFields.map((f) => (
                      <th key={f.id} className="group/th sticky top-0 border-b border-border bg-surface px-3 py-3 text-left">
                        <span className="flex items-center gap-0.5">
                          <button onClick={() => headerSort(f)} className="label flex cursor-pointer items-center gap-1 !text-[10px] transition-colors hover:!text-foreground">
                            {f.name}
                            {view.sortField === f.id && (view.sortDir === "asc" ? <ChevronUp className="size-3 text-primary" /> : <ChevronDown className="size-3 text-primary" />)}
                          </button>
                          <button
                            onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setFieldMenu({ id: f.id, x: Math.min(r.left, window.innerWidth - 280), y: r.bottom + 6 }); }}
                            aria-label={`${f.name} column settings`}
                            className="cursor-pointer rounded p-0.5 text-faint-foreground opacity-0 transition-opacity hover:text-primary group-hover/th:opacity-100">
                            <MoreVertical className="size-3" />
                          </button>
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <tr key={r.id} className="group transition-colors hover:bg-surface-2/70"
                      style={{ boxShadow: `inset 3px 0 0 ${rowAccent(r)}` }}>
                      <td className="border-b border-border px-2 py-2.5 text-center">
                        <button onClick={() => setOpenRec(r.id)} aria-label="Open record"
                          className="grid size-7 cursor-pointer place-items-center rounded-lg border border-border bg-surface-2 text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary">
                          <SquareArrowOutUpRight className="size-3.5" />
                        </button>
                      </td>
                      <td className="border-b border-border px-2 py-2.5">
                        <input type="checkbox" aria-label="Select row" checked={selected.includes(r.id)}
                          onChange={(e) => setSelected((s) => (e.target.checked ? [...s, r.id] : s.filter((x) => x !== r.id)))} className="size-3.5 cursor-pointer accent-[var(--primary)]" />
                      </td>
                      {visibleFields.map((f) => {
                        const editing = editCell?.rec === r.id && editCell?.field === f.id;
                        return (
                          <td key={f.id}
                            onClick={() => {
                              if (f.type === "checkbox") { store.updateDbRecord(db.id, r.id, { [f.id]: !r.values[f.id] }); return; }
                              if (INLINE_TYPES.includes(f.type)) setEditCell({ rec: r.id, field: f.id });
                              else setOpenRec(r.id);
                            }}
                            className={cn("max-w-[300px] cursor-pointer border-b border-border px-3 py-2.5 text-[12.5px] transition-colors",
                              editing && "bg-primary-soft/60 ring-1 ring-inset ring-primary/40")}>
                            {editing ? (
                              <InlineEditor
                                field={f}
                                value={r.values[f.id]}
                                onCommit={(v) => { store.updateDbRecord(db.id, r.id, { [f.id]: v }); setEditCell(null); }}
                                onCancel={() => setEditCell(null)}
                              />
                            ) : (
                              <Cell rec={r} field={f} fields={db.fields} />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  {/* quick add row */}
                  <tr>
                    <td colSpan={visibleFields.length + 2} className="px-3 py-1.5">
                      <button onClick={() => setNewRec(true)} className="flex w-full cursor-pointer items-center gap-1.5 rounded-lg px-1 py-1.5 text-xs font-medium text-faint-foreground transition-colors hover:text-primary">
                        <Plus className="size-3.5" /> New record
                      </button>
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="bg-surface-2/60">
                    <td className="px-2 py-2" colSpan={2} />
                    {visibleFields.map((f) => (
                      <td key={f.id} className="num whitespace-nowrap px-3 py-2 text-[10.5px] text-faint-foreground">{summary(f)}</td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : view.kind === "gallery" ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {records.map((r) => {
                const imgF = db.fields.find((f) => f.type === "images");
                const imgs = imgF ? ((r.values[imgF.id] as string[]) ?? []) : [];
                return (
                  <button key={r.id} onClick={() => setOpenRec(r.id)} className="card card-hover cursor-pointer overflow-hidden text-left transition-transform duration-150 hover:-translate-y-0.5"
                    style={{ boxShadow: `inset 0 3px 0 ${rowAccent(r)}` }}>
                    {imgs[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={imgs[0]} alt="" className="h-28 w-full border-b border-border object-cover" />
                    ) : (
                      <div className="grid h-28 w-full place-items-center border-b border-border bg-surface-2 text-faint-foreground"><Icon className="size-6 opacity-50" /></div>
                    )}
                    <div className="space-y-1.5 p-3">
                      <p className="truncate text-[13px] font-semibold">{recordTitle(r, db)}</p>
                      <div className="flex flex-wrap gap-1">
                        {visibleFields.filter((f) => f.type === "select").slice(0, 3).map((f) => {
                          const v = r.values[f.id];
                          return v ? <Tag key={f.id} value={String(v)} field={f} /> : null;
                        })}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : view.kind === "kanban" ? (
            groupField ? (
              <div className="flex gap-3 overflow-x-auto pb-2">
                {(groupField.options ?? []).map((opt) => {
                  const col = records.filter((r) => String(r.values[groupField.id] ?? "") === opt);
                  return (
                    <div key={opt} className="w-64 shrink-0 rounded-xl border border-border bg-surface-2/50 p-2">
                      <div className="mb-2 flex items-center justify-between px-1"><Tag value={opt} field={groupField} /><span className="num text-[11px] text-faint-foreground">{col.length}</span></div>
                      <div className="space-y-2">
                        {col.map((r) => (
                          <button key={r.id} onClick={() => setOpenRec(r.id)} className="card card-hover w-full cursor-pointer p-2.5 text-left" style={{ boxShadow: `inset 3px 0 0 ${rowAccent(r)}` }}>
                            <p className="truncate text-[12.5px] font-semibold">{recordTitle(r, db)}</p>
                            <div className="mt-1 flex flex-wrap gap-1 text-[11px]">
                              {visibleFields.filter((f) => f.id !== groupField.id && ["currency", "number", "formula", "date"].includes(f.type)).slice(0, 2).map((f) => (
                                <span key={f.id}><Cell rec={r} field={f} fields={db.fields} /></span>
                              ))}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="card"><EmptyState title="Kanban needs a Select field" hint="Add a select field (e.g. Result) to group by." /></div>
            )
          ) : view.kind === "calendar" ? (
            dateField ? <MiniCalendar records={records} db={db} dateField={dateField} onOpen={setOpenRec} rowAccent={rowAccent} />
              : <div className="card"><EmptyState title="Calendar needs a Date field" /></div>
          ) : (
            <div className="card divide-y divide-border">
              {records.map((r) => (
                <button key={r.id} onClick={() => setOpenRec(r.id)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-2/60" style={{ boxShadow: `inset 3px 0 0 ${rowAccent(r)}` }}>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{recordTitle(r, db)}</span>
                  {visibleFields.slice(1, 5).map((f) => (
                    <span key={f.id} className="hidden text-[12px] md:block"><Cell rec={r} field={f} fields={db.fields} /></span>
                  ))}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {fieldMenu && (
        <FieldSettingsMenu
          db={db}
          fieldId={fieldMenu.id}
          pos={fieldMenu}
          view={view}
          patchView={patchView}
          onMove={(dir) => moveField(fieldMenu.id, dir)}
          onClose={() => setFieldMenu(null)}
        />
      )}

      {(newRec || editingRec) && (
        <RecordDrawer
          db={db}
          rec={editingRec ?? null}
          accent={editingRec ? rowAccent(editingRec) : "transparent"}
          onPrev={recIdx > 0 ? () => setOpenRec(records[recIdx - 1].id) : undefined}
          onNext={recIdx >= 0 && recIdx < records.length - 1 ? () => setOpenRec(records[recIdx + 1].id) : undefined}
          onClose={() => { setNewRec(false); setOpenRec(null); }}
          onDelete={editingRec ? () => { store.deleteDbRecords(db.id, [editingRec.id]); setOpenRec(null); } : undefined}
          onSave={(values) => {
            if (editingRec) store.updateDbRecord(db.id, editingRec.id, values);
            else store.addDbRecord(db.id, { id: uid("r"), values, createdAt: Date.now(), updatedAt: Date.now() });
            setNewRec(false); setOpenRec(null);
          }}
        />
      )}
    </div>
  );
}

/* ---------------- Inline cell editor ---------------- */
function InlineEditor({ field, value, onCommit, onCancel }: { field: DbField; value: unknown; onCommit: (v: unknown) => void; onCancel: () => void }) {
  const [v, setV] = React.useState<unknown>(value);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onCommit(v);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [v, onCommit]);

  if (field.type === "select") {
    return (
      <div ref={ref} className="flex flex-wrap gap-1" onClick={(e) => e.stopPropagation()}>
        {(field.options ?? []).map((o) => (
          <button key={o} onClick={() => onCommit(o === value ? null : o)}
            className={cn("cursor-pointer rounded-md border px-1.5 py-0.5 text-[11px] font-medium transition-all",
              o === value ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-muted-foreground hover:text-foreground")}>
            {o}
          </button>
        ))}
      </div>
    );
  }
  if (field.type === "multiselect") {
    const arr = Array.isArray(v) ? (v as string[]) : [];
    return (
      <div ref={ref} className="flex flex-wrap items-center gap-1" onClick={(e) => e.stopPropagation()}>
        {(field.options ?? []).map((o) => {
          const on = arr.includes(o);
          return (
            <button key={o} onClick={() => setV(on ? arr.filter((x) => x !== o) : [...arr, o])}
              className={cn("cursor-pointer rounded-md border px-1.5 py-0.5 text-[11px] font-medium transition-all",
                on ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-muted-foreground hover:text-foreground")}>
              {o}
            </button>
          );
        })}
        <button onClick={() => onCommit(v)} aria-label="Done" className="grid size-5 cursor-pointer place-items-center rounded bg-primary text-on-primary"><Check className="size-3" /></button>
      </div>
    );
  }
  if (field.type === "rating") {
    return (
      <div ref={ref} className="flex gap-0.5" onClick={(e) => e.stopPropagation()}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} onClick={() => onCommit(i === value ? 0 : i)} aria-label={`${i} stars`} className="cursor-pointer text-base leading-none">
            <span className={i <= Number(value ?? 0) ? "text-breakeven" : "text-faint-foreground"}>★</span>
          </button>
        ))}
      </div>
    );
  }
  const inputType = field.type === "date" ? "date" : field.type === "time" ? "time" : ["number", "currency", "percent"].includes(field.type) ? "number" : field.type === "url" ? "url" : "text";
  return (
    <div ref={ref} onClick={(e) => e.stopPropagation()}>
      <input
        autoFocus
        type={inputType}
        step="any"
        defaultValue={value == null ? "" : String(value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            const raw = (e.target as HTMLInputElement).value;
            onCommit(raw === "" ? null : inputType === "number" ? Number(raw) : raw);
          }
          if (e.key === "Escape") onCancel();
        }}
        onBlur={(e) => {
          const raw = e.target.value;
          onCommit(raw === "" ? null : inputType === "number" ? Number(raw) : raw);
        }}
        className="num w-full min-w-24 rounded-md border border-primary/50 bg-surface px-2 py-1 text-[12.5px] outline-none"
        aria-label={field.name}
      />
    </div>
  );
}

/* ---------------- Column settings menu (sort / move / hide / colors) ---------------- */
function FieldSettingsMenu({ db, fieldId, pos, view, patchView, onMove, onClose }: {
  db: TradingDatabase; fieldId: string; pos: { x: number; y: number };
  view: DbView; patchView: (p: Partial<DbView>) => void; onMove: (dir: -1 | 1) => void; onClose: () => void;
}) {
  const updateDbField = useTradeStore((s) => s.updateDbField);
  const field = db.fields.find((f) => f.id === fieldId);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    function onDoc(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [onClose]);
  if (!field) return null;
  const item = "flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground";
  return (
    <div ref={ref} className="card fade-up fixed z-[90] w-64 p-1.5 shadow-2xl" style={{ left: pos.x, top: pos.y }} role="menu" aria-label={`${field.name} settings`}>
      <p className="label px-2.5 pb-1 pt-1.5">{field.name}</p>
      <button className={item} onClick={() => { patchView({ sortField: field.id, sortDir: "asc" }); onClose(); }}><ChevronUp className="size-3.5" /> Sort ascending</button>
      <button className={item} onClick={() => { patchView({ sortField: field.id, sortDir: "desc" }); onClose(); }}><ChevronDown className="size-3.5" /> Sort descending</button>
      <button className={item} onClick={() => onMove(-1)}><MoveLeft className="size-3.5" /> Move left</button>
      <button className={item} onClick={() => onMove(1)}><MoveRight className="size-3.5" /> Move right</button>
      <button className={item} onClick={() => { patchView({ hidden: [...view.hidden, field.id] }); onClose(); }}><Eye className="size-3.5" /> Hide column</button>
      {(field.type === "select" || field.type === "multiselect") && (field.options ?? []).length > 0 && (
        <div className="mt-1 border-t border-border px-2.5 pb-1.5 pt-2">
          <p className="label mb-1.5 flex items-center gap-1.5 !text-[9px]"><Palette className="size-3" /> Option colors</p>
          <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
            {(field.options ?? []).map((opt) => (
              <div key={opt} className="flex items-center gap-1.5">
                <span className="min-w-0 flex-1"><Tag value={opt} field={field} /></span>
                <span className="flex gap-1">
                  {TAG_PALETTE.map((p) => (
                    <button key={p.key} aria-label={`${opt}: ${p.label}`}
                      onClick={() => updateDbField(db.id, field.id, { optionColors: { ...(field.optionColors ?? {}), [opt]: p.key } })}
                      className={cn("size-3.5 cursor-pointer rounded-full border transition-transform hover:scale-125",
                        field.optionColors?.[opt] === p.key ? "border-foreground" : "border-transparent")}
                      style={{ background: p.dot }} />
                  ))}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Filter panel ---------------- */
function FilterPanel({ db, view, patchView }: { db: TradingDatabase; view: DbView; patchView: (p: Partial<DbView>) => void }) {
  const setF = (i: number, p: Partial<DbFilter>) => patchView({ filters: view.filters.map((f, j) => (j === i ? { ...f, ...p } : f)) });
  return (
    <div className="card mb-3 space-y-2 p-3">
      <div className="flex items-center gap-2">
        <span className="label">Match</span>
        {(["and", "or"] as const).map((l) => (
          <button key={l} onClick={() => patchView({ filterLogic: l })}
            className={cn("cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase transition-colors", view.filterLogic === l ? "border-primary bg-primary-soft text-primary" : "border-border text-faint-foreground")}>
            {l}
          </button>
        ))}
      </div>
      {view.filters.map((f, i) => {
        const field = db.fields.find((x) => x.id === f.fieldId);
        return (
          <div key={i} className="flex flex-wrap items-center gap-1.5">
            <Select value={f.fieldId} onChange={(e) => setF(i, { fieldId: e.target.value, value: "" })} className="h-8 w-36 text-xs">
              {db.fields.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </Select>
            <Select value={f.op} onChange={(e) => setF(i, { op: e.target.value as FilterOp })} className="h-8 w-28 text-xs">
              {OPS.map((o) => <option key={o}>{o}</option>)}
            </Select>
            {!["is set", "is empty"].includes(f.op) &&
              (field?.type === "select" || field?.type === "multiselect" ? (
                <Select value={f.value} onChange={(e) => setF(i, { value: e.target.value })} className="h-8 w-36 text-xs">
                  <option value="">Pick…</option>
                  {(field.options ?? []).map((o) => <option key={o}>{o}</option>)}
                </Select>
              ) : (
                <Input value={f.value} onChange={(e) => setF(i, { value: e.target.value })} className="h-8 w-36 text-xs" placeholder="Value" />
              ))}
            <button onClick={() => patchView({ filters: view.filters.filter((_, j) => j !== i) })} aria-label="Remove filter" className="cursor-pointer text-faint-foreground hover:text-loss"><X className="size-3.5" /></button>
          </div>
        );
      })}
      <button onClick={() => patchView({ filters: [...view.filters, { fieldId: db.fields[0]?.id ?? "", op: "is", value: "" }] })}
        className="flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:underline">
        <Plus className="size-3.5" /> Add filter
      </button>
    </div>
  );
}

/* ---------------- Add field panel ---------------- */
function AddFieldPanel({ db, onDone }: { db: TradingDatabase; onDone: () => void }) {
  const addDbField = useTradeStore((s) => s.addDbField);
  const [name, setName] = React.useState("");
  const [type, setType] = React.useState<FieldType>("text");
  const [options, setOptions] = React.useState("");
  const [formula, setFormula] = React.useState("");
  return (
    <div className="card mb-3 flex flex-wrap items-end gap-2 p-3">
      <Field label="Field Name"><Input value={name} onChange={(e) => setName(e.target.value)} className="h-9 w-44 text-xs" autoFocus /></Field>
      <Field label="Type">
        <Select value={type} onChange={(e) => setType(e.target.value as FieldType)} className="h-9 w-36 text-xs">
          {NEW_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </Select>
      </Field>
      {(type === "select" || type === "multiselect") && (
        <Field label="Options (comma separated)"><Input value={options} onChange={(e) => setOptions(e.target.value)} className="h-9 w-56 text-xs" /></Field>
      )}
      {type === "formula" && (
        <Field label="Formula — {Field} refs"><Input value={formula} onChange={(e) => setFormula(e.target.value)} className="h-9 w-56 text-xs" placeholder="{Reward} / {Risk}" /></Field>
      )}
      <Button size="sm" variant="primary" disabled={!name.trim()}
        onClick={() => {
          addDbField(db.id, { id: fid(), name: name.trim(), type, options: type === "select" || type === "multiselect" ? options.split(",").map((s) => s.trim()).filter(Boolean) : undefined, formula: type === "formula" ? formula.trim() : undefined });
          onDone();
        }}>
        <Check className="size-3.5" /> Add
      </Button>
    </div>
  );
}

/* ---------------- Calendar view ---------------- */
function MiniCalendar({ records, db, dateField, onOpen, rowAccent }: { records: DbRecord[]; db: TradingDatabase; dateField: DbField; onOpen: (id: string) => void; rowAccent: (r: DbRecord) => string }) {
  const now = new Date();
  const [ym, setYm] = React.useState<[number, number]>([now.getFullYear(), now.getMonth()]);
  const [y, m] = ym;
  const days = new Date(y, m + 1, 0).getDate();
  const startDow = new Date(y, m, 1).getDay();
  const byDate = new Map<string, DbRecord[]>();
  for (const r of records) {
    const d = String(r.values[dateField.id] ?? "");
    if (d) byDate.set(d, [...(byDate.get(d) ?? []), r]);
  }
  return (
    <div className="card p-3">
      <div className="mb-2 flex items-center justify-between">
        <button onClick={() => setYm(m === 0 ? [y - 1, 11] : [y, m - 1])} aria-label="Previous month" className="grid size-8 cursor-pointer place-items-center rounded-lg border border-border text-muted-foreground hover:text-primary"><ChevronLeft className="size-4" /></button>
        <span className="num text-sm font-semibold">{new Date(y, m, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" })}</span>
        <button onClick={() => setYm(m === 11 ? [y + 1, 0] : [y, m + 1])} aria-label="Next month" className="grid size-8 cursor-pointer place-items-center rounded-lg border border-border text-muted-foreground hover:text-primary"><ChevronRight className="size-4" /></button>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <span key={d} className="label text-center !text-[9px]">{d}</span>)}
        {Array.from({ length: startDow }).map((_, i) => <span key={`e${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const date = `${y}-${String(m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
          const recs = byDate.get(date) ?? [];
          return (
            <div key={date} className={cn("min-h-[80px] rounded-lg border p-1.5", recs.length ? "border-primary/25 bg-primary-soft/30" : "border-border bg-surface-2")}>
              <span className="num text-[10px] font-semibold text-faint-foreground">{i + 1}</span>
              {recs.slice(0, 2).map((r) => (
                <button key={r.id} onClick={() => onOpen(r.id)} className="mt-0.5 block w-full cursor-pointer truncate rounded bg-surface px-1.5 py-0.5 text-left text-[10px] font-medium hover:text-primary" style={{ boxShadow: `inset 2px 0 0 ${rowAccent(r)}` }}>
                  {recordTitle(r, db)}
                </button>
              ))}
              {recs.length > 2 && <span className="num text-[9px] text-faint-foreground">+{recs.length - 2} more</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Record drawer (slide-in) ---------------- */
function RecordDrawer({ db, rec, accent, onClose, onSave, onDelete, onPrev, onNext }: {
  db: TradingDatabase; rec: DbRecord | null; accent: string;
  onClose: () => void; onSave: (values: Record<string, unknown>) => void; onDelete?: () => void;
  onPrev?: () => void; onNext?: () => void;
}) {
  const [values, setValues] = React.useState<Record<string, unknown>>(() => ({ ...(rec?.values ?? {}) }));
  React.useEffect(() => setValues({ ...(rec?.values ?? {}) }), [rec?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const imgFields = db.fields.filter((f) => f.type === "images");
  const longFields = db.fields.filter((f) => f.type === "longtext");
  const otherFields = db.fields.filter((f) => f.type !== "images" && f.type !== "longtext");

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-black/50 backdrop-blur-[2px]" onClick={onClose} role="dialog" aria-modal="true" aria-label={rec ? "Edit record" : "New record"}>
      <div onClick={(e) => e.stopPropagation()} className="slide-in-right flex h-full w-full max-w-[540px] flex-col border-l border-border bg-surface shadow-2xl">
        {/* drawer header */}
        <div className="shrink-0 border-b border-border px-5 py-4" style={{ boxShadow: `inset 0 3px 0 ${accent}` }}>
          <div className="flex items-center gap-2">
            <h2 className="min-w-0 flex-1 truncate text-base font-bold">{rec ? recordTitle(rec, db) : "New Record"}</h2>
            {rec && (
              <>
                <button onClick={onPrev} disabled={!onPrev} aria-label="Previous record" className="grid size-8 cursor-pointer place-items-center rounded-lg border border-border text-muted-foreground hover:text-primary disabled:cursor-default disabled:opacity-30"><ChevronLeft className="size-4" /></button>
                <button onClick={onNext} disabled={!onNext} aria-label="Next record" className="grid size-8 cursor-pointer place-items-center rounded-lg border border-border text-muted-foreground hover:text-primary disabled:cursor-default disabled:opacity-30"><ChevronRight className="size-4" /></button>
              </>
            )}
            {onDelete && (
              <button onClick={onDelete} aria-label="Delete record" className="grid size-8 cursor-pointer place-items-center rounded-lg border border-loss/40 text-loss hover:bg-loss-soft"><Trash2 className="size-4" /></button>
            )}
            <button onClick={onClose} aria-label="Close" className="grid size-8 cursor-pointer place-items-center rounded-lg border border-border text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
          </div>
          {rec && <p className="num mt-1 text-[10.5px] text-faint-foreground">Created {new Date(rec.createdAt).toLocaleDateString()} · Updated {new Date(rec.updatedAt).toLocaleDateString()}</p>}
        </div>

        {/* fields */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {otherFields.map((f) => (
              <Field key={f.id} label={f.name} className={f.type === "select" || f.type === "multiselect" ? "sm:col-span-2" : ""}>
                <FieldInput field={f} value={f.type === "formula" ? undefined : values[f.id]} onChange={(v) => setValues((s) => ({ ...s, [f.id]: v }))} />
              </Field>
            ))}
          </div>
          {longFields.map((f) => (
            <Field key={f.id} label={f.name} className="mt-4">
              <FieldInput field={f} value={values[f.id]} onChange={(v) => setValues((s) => ({ ...s, [f.id]: v }))} />
            </Field>
          ))}
          {imgFields.map((f) => (
            <Field key={f.id} label={f.name} className="mt-4">
              <FieldInput field={f} value={values[f.id]} onChange={(v) => setValues((s) => ({ ...s, [f.id]: v }))} />
            </Field>
          ))}
        </div>

        <div className="flex shrink-0 gap-2 border-t border-border p-4">
          <Button variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button variant="primary" className="flex-1" onClick={() => onSave(values)}><Check className="size-4" /> Save Record</Button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Analytics tab ---------------- */
function AnalyticsTab({ db }: { db: TradingDatabase }) {
  const st = computeHubStats(db.records, db.fields);
  const sem = detectSemantics(db.fields);
  const insights = hubInsights(db.records, db.fields);
  const dims = sem.dims.filter((d) => dimBreakdown(db.records, db.fields, d).length >= 2).slice(0, 4);

  const equity = React.useMemo(() => {
    if (!sem.pnl || !sem.date) return [];
    const byDay = new Map<string, number>();
    for (const r of db.records) {
      const d = String(r.values[sem.date!.id] ?? "");
      if (d) byDay.set(d, (byDay.get(d) ?? 0) + (Number(r.values[sem.pnl!.id]) || 0));
    }
    let acc = 0;
    return [...byDay.keys()].sort().map((d) => { acc += byDay.get(d)!; return { label: d.slice(5), value: acc }; });
  }, [db.records, sem.pnl, sem.date]);

  if (!db.records.length)
    return <div className="card"><EmptyState icon={<ChartColumn />} title="No data to analyze yet" hint="Add records and this tab lights up automatically." /></div>;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {[
          ["Records", String(st.total), ""],
          ["Win Rate", st.winRate != null ? `${st.winRate.toFixed(1)}%` : "—", st.winRate != null && st.winRate >= 50 ? "text-profit" : st.winRate != null ? "text-loss" : ""],
          ["Net P&L", st.netPnl != null ? fmtMoney(st.netPnl, { sign: st.netPnl > 0, decimals: 0 }) : "—", st.netPnl != null ? pnlColor(st.netPnl) : ""],
          ["Avg RR", st.avgRR != null ? st.avgRR.toFixed(2) : "—", ""],
          ["Best Day", st.bestDay ? fmtMoney(st.bestDay.pnl, { sign: true, decimals: 0 }) : "—", "text-profit"],
          ["Worst Day", st.worstDay ? fmtMoney(st.worstDay.pnl, { decimals: 0 }) : "—", "text-loss"],
        ].map(([l, v, c]) => (
          <div key={l as string} className="card card-hover px-3.5 py-3">
            <p className="label">{l}</p>
            <p className={cn("num mt-1 text-xl font-semibold leading-none", c)}>{v}</p>
          </div>
        ))}
      </div>

      {equity.length > 1 && (
        <div className="card card-hover p-4">
          <p className="label mb-2">Cumulative P&L</p>
          <PnlLineChart data={equity} height={200} color={(st.netPnl ?? 0) >= 0 ? "var(--primary)" : "var(--loss)"} />
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {dims.map((dim, di) => {
          const rows = dimBreakdown(db.records, db.fields, dim).slice(0, 7);
          const avail = [sem.pnl && "pnl", sem.outcome && "winRate", sem.rr && "avgRR", "count"].filter(Boolean) as string[];
          const metric = avail[di % avail.length];
          return (
            <div key={dim.id} className="card card-hover p-4">
              <p className="label mb-2">{dim.name} — {metric === "pnl" ? "Net P&L" : metric === "winRate" ? "Win Rate %" : metric === "avgRR" ? "Avg RR" : "Records"}</p>
              <SessionBarChart
                height={170}
                data={rows.map((r) => ({
                  name: r.option.length > 10 ? r.option.slice(0, 9) + "…" : r.option,
                  pnl: metric === "pnl" ? r.pnl : metric === "winRate" ? (r.winRate ?? 0) : metric === "avgRR" ? (r.avgRR ?? 0) : r.count,
                  color: metric === "pnl" ? (r.pnl >= 0 ? "var(--profit)" : "var(--loss)") : metric === "winRate" ? "var(--profit)" : metric === "avgRR" ? "var(--breakeven)" : "var(--primary)",
                }))}
              />
            </div>
          );
        })}
        {st.winRate != null && (
          <div className="card card-hover flex items-center justify-center gap-5 p-4">
            <Donut size={140} data={[{ name: "Wins", value: st.wins, color: "var(--profit)" }, { name: "Losses", value: st.losses, color: "var(--loss)" }]} centerValue={`${st.winRate.toFixed(0)}%`} centerLabel="win rate" />
            <ul className="space-y-2 text-sm">
              <li className="flex items-center gap-2"><span className="size-2 rounded-full bg-profit" /> Wins <span className="num ml-auto pl-4 font-semibold">{st.wins}</span></li>
              <li className="flex items-center gap-2"><span className="size-2 rounded-full bg-loss" /> Losses <span className="num ml-auto pl-4 font-semibold">{st.losses}</span></li>
              <li className="flex items-center gap-2 border-t border-border pt-2 text-xs text-muted-foreground">Streaks <span className="num ml-auto pl-4"><span className="text-profit">{st.streakW}W</span> · <span className="text-loss">{st.streakL}L</span></span></li>
            </ul>
          </div>
        )}
      </div>

      {/* Edge leaderboard — best & worst conditions across every dimension */}
      {(sem.pnl || sem.outcome) && dims.length > 0 && (() => {
        const rows = dims.flatMap((dim) =>
          dimBreakdown(db.records, db.fields, dim).filter((r) => r.count >= 2).map((r) => ({ dim, ...r }))
        );
        const ranked = [...rows].sort((a, b) => (sem.pnl ? b.pnl - a.pnl : (b.winRate ?? 0) - (a.winRate ?? 0)));
        const top = ranked.slice(0, 4);
        const bottom = ranked.slice(-3).reverse();
        const Row = ({ r, rank }: { r: (typeof rows)[0]; rank: React.ReactNode }) => (
          <tr className="border-t border-border">
            <td className="py-1.5 pr-2">{rank}</td>
            <td className="py-1.5 pr-3 text-[11px] text-faint-foreground">{r.dim.name}</td>
            <td className="py-1.5 pr-3"><Tag value={r.option} field={r.dim} /></td>
            <td className="num py-1.5 pr-3 text-right text-[11.5px] text-muted-foreground">{r.count}</td>
            <td className="num py-1.5 pr-3 text-right text-[11.5px]">{r.winRate != null ? `${r.winRate.toFixed(0)}%` : "—"}</td>
            <td className="num py-1.5 pr-3 text-right text-[11.5px]">{r.avgRR != null ? r.avgRR.toFixed(2) : "—"}</td>
            <td className={cn("num py-1.5 text-right text-[12px] font-bold", pnlColor(r.pnl))}>{sem.pnl ? fmtMoney(r.pnl, { sign: true, decimals: 0 }) : "—"}</td>
          </tr>
        );
        return (
          <div className="card card-hover p-4">
            <p className="label mb-2">Edge Leaderboard — every condition, ranked</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead>
                  <tr>
                    <th className="label pb-1.5 text-left !text-[9px]">#</th>
                    <th className="label pb-1.5 text-left !text-[9px]">Dimension</th>
                    <th className="label pb-1.5 text-left !text-[9px]">Value</th>
                    <th className="label pb-1.5 text-right !text-[9px]">Records</th>
                    <th className="label pb-1.5 text-right !text-[9px]">Win %</th>
                    <th className="label pb-1.5 text-right !text-[9px]">Avg RR</th>
                    <th className="label pb-1.5 text-right !text-[9px]">P&L</th>
                  </tr>
                </thead>
                <tbody>
                  {top.map((r, i) => <Row key={`t${i}`} r={r} rank={<span className="num text-[11px] font-bold text-profit">{i + 1}</span>} />)}
                  {bottom.map((r, i) => <Row key={`b${i}`} r={r} rank={<span className="num text-[11px] font-bold text-loss">▼</span>} />)}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      <div className="card border-l-2 border-l-primary p-5">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Sparkles className="size-4 text-primary" /> AI Insights</p>
        {insights.length ? (
          <ul className="space-y-1.5">{insights.map((t, i) => <li key={i} className="text-[13px] leading-relaxed text-muted-foreground">• {t}</li>)}</ul>
        ) : (
          <p className="text-[13px] text-faint-foreground">Log at least 5 records with a Result-style field and patterns will surface automatically.</p>
        )}
      </div>
    </div>
  );
}
