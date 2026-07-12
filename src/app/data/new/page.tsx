"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, BrainCircuit, Check, ChevronDown, ChevronUp, Database, FlaskConical, GraduationCap,
  LineChart, Newspaper, NotebookPen, Plus, Sparkles, Target, Trash2, X,
} from "lucide-react";
import { useTradeStore, useHydrated } from "@/lib/store";
import { DB_TEMPLATES, FIELD_LIBRARY, DbField, FieldType, defaultView, fid, libField } from "@/lib/datahub";
import { cn } from "@/lib/utils";
import { Button, Field, Input, Select } from "@/components/ui/primitives";

const ICON_MAP: Record<string, React.ElementType> = {
  Database, NotebookPen, FlaskConical, BrainCircuit, LineChart, Newspaper, GraduationCap, Target,
};
const ICONS = Object.keys(ICON_MAP);

const TYPES: { value: FieldType; label: string }[] = [
  { value: "text", label: "Text" }, { value: "longtext", label: "Long Text" },
  { value: "number", label: "Number" }, { value: "currency", label: "Currency" },
  { value: "percent", label: "Percentage" }, { value: "checkbox", label: "Checkbox" },
  { value: "select", label: "Select" }, { value: "multiselect", label: "Multi-select" },
  { value: "rating", label: "Rating (1–5)" }, { value: "date", label: "Date" },
  { value: "time", label: "Time" }, { value: "url", label: "URL" },
  { value: "images", label: "Images" }, { value: "formula", label: "Formula" },
];

function StepBadge({ n, title, hint }: { n: number; title: string; hint: string }) {
  return (
    <div className="mb-3 flex items-center gap-2.5">
      <span className="num grid size-6 shrink-0 place-items-center rounded-lg bg-primary text-[11px] font-bold text-on-primary">{n}</span>
      <div>
        <h2 className="text-sm font-semibold leading-tight">{title}</h2>
        <p className="text-[11px] text-faint-foreground">{hint}</p>
      </div>
    </div>
  );
}

export default function NewDatabasePage() {
  const hydrated = useHydrated();
  const router = useRouter();
  const addDatabase = useTradeStore((s) => s.addDatabase);

  const [name, setName] = React.useState("");
  const [icon, setIcon] = React.useState("Database");
  const [description, setDescription] = React.useState("");
  const [fields, setFields] = React.useState<DbField[]>([]);
  const [tmplActive, setTmplActive] = React.useState<number | null>(null);
  const [err, setErr] = React.useState("");

  const [cfName, setCfName] = React.useState("");
  const [cfType, setCfType] = React.useState<FieldType>("text");
  const [cfOptions, setCfOptions] = React.useState("");
  const [cfFormula, setCfFormula] = React.useState("");

  if (!hydrated) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;

  const has = (n: string) => fields.some((f) => f.name.toLowerCase() === n.toLowerCase());

  function applyTemplate(ti: number) {
    const t = DB_TEMPLATES[ti];
    setTmplActive(ti);
    setName((n) => n || t.name);
    setIcon(t.icon);
    setDescription((d) => d || t.description);
    setFields(t.fields.map(libField));
  }

  function move(i: number, dir: -1 | 1) {
    setFields((fs) => {
      const j = i + dir;
      if (j < 0 || j >= fs.length) return fs;
      const next = [...fs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  function addCustom() {
    if (!cfName.trim()) return setErr("Give the column a name.");
    if (has(cfName.trim())) return setErr("A column with that name already exists.");
    setErr("");
    setFields((f) => [...f, {
      id: fid(), name: cfName.trim(), type: cfType,
      options: cfType === "select" || cfType === "multiselect" ? cfOptions.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
      formula: cfType === "formula" ? cfFormula.trim() : undefined,
    }]);
    setCfName(""); setCfOptions(""); setCfFormula("");
  }

  function create() {
    if (!name.trim()) return setErr("Name your database (step 1).");
    if (fields.length === 0) return setErr("Add at least one field — pick a template (step 2) or fields (step 3).");
    const id = fid("db");
    addDatabase({ id, name: name.trim(), icon, description: description.trim(), fields, records: [], views: [defaultView()], favorite: false, createdAt: Date.now() });
    router.push(`/data/${id}`);
  }

  const groups = [...new Set(FIELD_LIBRARY.map((f) => f.group))];

  return (
    <div className="mx-auto max-w-[1180px]">
      {/* Compact hero header */}
      <header className="card relative mb-4 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-primary/[0.1] to-transparent" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-3 px-5 py-4">
          <Link href="/data" aria-label="Back" className="grid size-9 place-items-center rounded-xl border border-border bg-surface text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary">
            <ArrowLeft className="size-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold tracking-tight">Create Database</h1>
            <p className="text-xs text-muted-foreground">Three steps: name it → pick a template → adjust fields. Analytics come free.</p>
          </div>
          {err && <p role="alert" className="text-xs font-medium text-loss">{err}</p>}
          <Button variant="primary" onClick={create} disabled={!name.trim() || fields.length === 0}>
            <Check className="size-4" /> Create Database
          </Button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {/* Step 1 — identity (single compact row) */}
          <section className="card card-hover p-4">
            <StepBadge n={1} title="Name & Identity" hint="What is this database called?" />
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Name" className="min-w-52 flex-1">
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Backtesting Journal" autoFocus />
              </Field>
              <Field label="Icon">
                <div className="flex gap-1">
                  {ICONS.map((k) => {
                    const I = ICON_MAP[k];
                    return (
                      <button key={k} type="button" onClick={() => setIcon(k)} aria-label={k}
                        className={cn("grid size-10 cursor-pointer place-items-center rounded-xl border transition-all", icon === k ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface-2 text-muted-foreground hover:text-foreground")}>
                        <I className="size-4" />
                      </button>
                    );
                  })}
                </div>
              </Field>
              <Field label="Description (optional)" className="min-w-64 flex-[1.4]">
                <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What will you track here?" />
              </Field>
            </div>
          </section>

          {/* Step 2 — templates as compact selectable rows */}
          <section className="card card-hover p-4">
            <StepBadge n={2} title="Start From a Template" hint="One click loads a proven field set — you can still edit everything." />
            <div className="grid gap-1.5 sm:grid-cols-2">
              {DB_TEMPLATES.map((t, i) => {
                const I = ICON_MAP[t.icon] ?? Database;
                const active = tmplActive === i;
                return (
                  <button key={t.name} type="button" onClick={() => applyTemplate(i)}
                    className={cn("flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all hover:-translate-y-px",
                      active ? "border-primary bg-primary-soft" : "border-border bg-surface-2 hover:border-primary/40")}>
                    <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", active ? "bg-primary text-on-primary" : "bg-primary-soft text-primary")}><I className="size-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold">{t.name}</span>
                      <span className="num block text-[10.5px] text-faint-foreground">{t.fields.length} fields</span>
                    </span>
                    {active && <Check className="size-4 shrink-0 text-primary" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 3 — field library + custom side by side */}
          <section className="card card-hover p-4">
            <StepBadge n={3} title="Adjust Fields" hint="Tap to add or remove ready-made trading fields, or build your own column." />
            <div className="grid gap-4 md:grid-cols-[1.5fr_1fr]">
              <div>
                {groups.map((g) => (
                  <div key={g} className="mb-2.5">
                    <p className="label mb-1 !text-[9px]">{g}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {FIELD_LIBRARY.filter((f) => f.group === g).map((f) => {
                        const added = has(f.name);
                        return (
                          <button key={f.name} type="button"
                            onClick={() => (added ? setFields((fs) => fs.filter((x) => x.name !== f.name)) : setFields((fs) => [...fs, libField(f.name)]))}
                            className={cn("cursor-pointer rounded-lg border px-2 py-1 text-[11.5px] font-medium transition-all",
                              added ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface-2 text-muted-foreground hover:text-foreground")}>
                            {added ? "✓ " : "+ "}{f.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-border bg-surface-2 p-3">
                <p className="label mb-2">Custom Column</p>
                <div className="space-y-2">
                  <Input value={cfName} onChange={(e) => setCfName(e.target.value)} placeholder="Column name" className="h-9 text-xs" />
                  <Select value={cfType} onChange={(e) => setCfType(e.target.value as FieldType)} className="h-9 text-xs">
                    {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </Select>
                  {(cfType === "select" || cfType === "multiselect") && (
                    <Input value={cfOptions} onChange={(e) => setCfOptions(e.target.value)} placeholder="Options: A, B, C" className="h-9 text-xs" />
                  )}
                  {cfType === "formula" && (
                    <Input value={cfFormula} onChange={(e) => setCfFormula(e.target.value)} placeholder="{Reward} / {Risk}" className="h-9 text-xs" />
                  )}
                  <Button size="sm" className="w-full" onClick={addCustom}><Plus className="size-3.5" /> Add Column</Button>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Schema — sticky, reorderable (column order = table order) */}
        <aside className="card sticky top-6 h-fit border-l-2 border-l-primary p-4">
          <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold"><Sparkles className="size-4 text-primary" /> Your Schema</h2>
          <p className="mb-3 text-[11px] text-muted-foreground">
            <span className="num font-semibold text-foreground">{fields.length}</span> columns — order here is the table order. Use ▲▼ to arrange.
          </p>
          {fields.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-faint-foreground">
              Pick a template or tap fields — your columns appear here.
            </p>
          ) : (
            <ul className="max-h-[460px] space-y-1 overflow-y-auto pr-1">
              {fields.map((f, i) => (
                <li key={f.id} className="group flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-2 py-1.5">
                  <span className="num w-4 text-center text-[9.5px] text-faint-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-[12px] font-medium">{f.name}</span>
                  <span className="label !text-[8.5px]">{f.type}</span>
                  <span className="flex flex-col">
                    <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="cursor-pointer text-faint-foreground hover:text-primary disabled:opacity-25"><ChevronUp className="size-3" /></button>
                    <button onClick={() => move(i, 1)} disabled={i === fields.length - 1} aria-label="Move down" className="cursor-pointer text-faint-foreground hover:text-primary disabled:opacity-25"><ChevronDown className="size-3" /></button>
                  </span>
                  <button onClick={() => setFields((fs) => fs.filter((x) => x.id !== f.id))} aria-label={`Remove ${f.name}`} className="cursor-pointer text-faint-foreground hover:text-loss"><X className="size-3.5" /></button>
                </li>
              ))}
            </ul>
          )}
          {fields.length > 0 && (
            <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
              <button onClick={() => { setFields([]); setTmplActive(null); }} className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-faint-foreground hover:text-loss">
                <Trash2 className="size-3" /> Clear
              </button>
              <Button variant="primary" size="sm" onClick={create}><Check className="size-3.5" /> Create Database</Button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
