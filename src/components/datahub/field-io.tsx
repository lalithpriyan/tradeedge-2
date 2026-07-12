"use client";

/* Dynamic cell renderer + input for every Data Hub property type. */
import * as React from "react";
import { Check, Link2 } from "lucide-react";
import { DbField, DbRecord, cellValue } from "@/lib/datahub";
import { cn, currencySymbol } from "@/lib/utils";
import { Input, Textarea, StarRating, inputCls } from "@/components/ui/primitives";
import { ChartGallery } from "@/components/ui/trade-widgets";

/* Named tag palette — user-assignable per select option */
export const TAG_PALETTE: { key: string; label: string; cls: string; dot: string }[] = [
  { key: "green", label: "Green", cls: "bg-profit-soft text-profit border-profit/25", dot: "var(--profit)" },
  { key: "red", label: "Red", cls: "bg-loss-soft text-loss border-loss/25", dot: "var(--loss)" },
  { key: "amber", label: "Amber", cls: "bg-breakeven/10 text-breakeven border-breakeven/25", dot: "var(--breakeven)" },
  { key: "violet", label: "Violet", cls: "bg-primary-soft text-primary border-primary/25", dot: "var(--primary)" },
  { key: "blue", label: "Blue", cls: "bg-[rgba(76,141,255,0.12)] text-[#4c8dff] border-[rgba(76,141,255,0.3)]", dot: "#4c8dff" },
  { key: "pink", label: "Pink", cls: "bg-[rgba(236,92,175,0.12)] text-[#ec5caf] border-[rgba(236,92,175,0.3)]", dot: "#ec5caf" },
  { key: "teal", label: "Teal", cls: "bg-[rgba(45,201,182,0.12)] text-[#2dc9b6] border-[rgba(45,201,182,0.3)]", dot: "#2dc9b6" },
  { key: "gray", label: "Gray", cls: "bg-surface-2 text-muted-foreground border-border-strong", dot: "var(--faint-foreground)" },
];
const byKey = Object.fromEntries(TAG_PALETTE.map((p) => [p.key, p.cls]));

export function tagColor(value: string, field?: DbField) {
  const custom = field?.optionColors?.[value];
  if (custom && byKey[custom]) return byKey[custom];
  const v = value.toLowerCase();
  if (/win|buy|bull|yes|actual\b|profit/.test(v) && !/non|loss/.test(v)) return byKey.green;
  if (/loss|sell|bear|no\b|non.actual/.test(v)) return byKey.red;
  if (/break|neutral|be\b/.test(v)) return byKey.amber;
  const order = ["violet", "blue", "teal", "pink", "amber", "gray"];
  const idx = (field?.options?.indexOf(value) ?? value.length) % order.length;
  return byKey[order[idx]];
}

export function Tag({ value, field }: { value: string; field?: DbField }) {
  return (
    <span className={cn("inline-flex max-w-full items-center truncate rounded-md border px-1.5 py-0.5 text-[11px] font-medium", tagColor(value, field))}>
      {value}
    </span>
  );
}

/* ---------------- Read-only cell ---------------- */
export function Cell({ rec, field, fields, compact = true }: { rec: DbRecord; field: DbField; fields: DbField[]; compact?: boolean }) {
  const v = cellValue(rec, field, fields);
  if (v == null || v === "") return <span className="text-faint-foreground">—</span>;
  switch (field.type) {
    case "checkbox":
      return v ? <Check className="size-4 text-profit" /> : <span className="text-faint-foreground">—</span>;
    case "select":
      return <Tag value={String(v)} field={field} />;
    case "multiselect":
      return (
        <span className="flex flex-wrap gap-1">
          {(Array.isArray(v) ? v : [v]).slice(0, compact ? 3 : 99).map((x, i) => <Tag key={i} value={String(x)} field={field} />)}
        </span>
      );
    case "rating": {
      const n = Number(v) || 0;
      return <span className="num text-[12px] text-breakeven">{"★".repeat(n)}<span className="text-faint-foreground">{"★".repeat(Math.max(0, 5 - n))}</span></span>;
    }
    case "currency": {
      const n = Number(v);
      return <span className={cn("num font-semibold", n > 0 ? "text-profit" : n < 0 ? "text-loss" : "")}>{n < 0 ? "-" : ""}{currencySymbol()}{Math.abs(n).toLocaleString()}</span>;
    }
    case "percent":
      return <span className="num">{Number(v)}%</span>;
    case "number":
    case "formula": {
      const n = Number(v);
      return <span className={cn("num font-medium", field.name.toLowerCase().includes("rr") ? (n > 0 ? "text-profit" : n < 0 ? "text-loss" : "") : "")}>{Number.isFinite(n) ? n : String(v)}</span>;
    }
    case "url":
      return (
        <a href={String(v)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-primary hover:underline">
          <Link2 className="size-3" /> Link
        </a>
      );
    case "images": {
      const imgs = Array.isArray(v) ? (v as string[]) : [];
      if (!imgs.length) return <span className="text-faint-foreground">—</span>;
      return (
        <span className="flex items-center gap-1">
          {imgs.slice(0, compact ? 2 : 6).map((s, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={s} alt="" className="h-6 w-9 rounded border border-border object-cover" />
          ))}
          {imgs.length > 2 && compact && <span className="num text-[10px] text-faint-foreground">+{imgs.length - 2}</span>}
        </span>
      );
    }
    case "longtext":
      return <span className={cn("text-muted-foreground", compact && "block max-w-[260px] truncate")}>{String(v)}</span>;
    default:
      return <span className={cn(compact && "block max-w-[220px] truncate", field.type === "date" || field.type === "time" ? "num" : "")}>{String(v)}</span>;
  }
}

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

/* ---------------- Editable input ---------------- */
export function FieldInput({
  field,
  value,
  onChange,
}: {
  field: DbField;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  switch (field.type) {
    case "longtext":
      return <Textarea value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} className="min-h-20 text-sm" />;
    case "number":
      return <Input type="number" step="any" value={value == null ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />;
    case "currency":
      return (
        <div className="relative">
          <span className="num absolute left-3 top-1/2 -translate-y-1/2 text-sm text-faint-foreground">{currencySymbol()}</span>
          <Input type="number" step="any" value={value == null ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} className="pl-7" />
        </div>
      );
    case "percent":
      return (
        <div className="relative">
          <Input type="number" step="any" value={value == null ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} className="pr-8" />
          <span className="num absolute right-3 top-1/2 -translate-y-1/2 text-sm text-faint-foreground">%</span>
        </div>
      );
    case "checkbox":
      return (
        <button
          type="button"
          onClick={() => onChange(!value)}
          className={cn("grid size-6 cursor-pointer place-items-center rounded-md border transition-colors", value ? "border-profit bg-profit text-white" : "border-border-strong bg-surface-2")}
          aria-pressed={!!value}
          aria-label={field.name}
        >
          {!!value && <Check className="size-4" />}
        </button>
      );
    case "select":
      return (
        <div className="flex flex-wrap gap-1.5">
          {(field.options ?? []).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => onChange(value === o ? null : o)}
              className={cn(
                "cursor-pointer rounded-lg border px-2 py-1 text-xs font-medium transition-all",
                value === o ? tagColor(o, field) + " ring-1 ring-primary/40" : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
              )}
            >
              {o}
            </button>
          ))}
        </div>
      );
    case "multiselect": {
      const arr = Array.isArray(value) ? (value as string[]) : [];
      return (
        <div className="flex flex-wrap gap-1.5">
          {(field.options ?? []).map((o) => {
            const on = arr.includes(o);
            return (
              <button
                key={o}
                type="button"
                onClick={() => onChange(on ? arr.filter((x) => x !== o) : [...arr, o])}
                className={cn(
                  "cursor-pointer rounded-lg border px-2 py-1 text-xs font-medium transition-all",
                  on ? tagColor(o, field) + " ring-1 ring-primary/40" : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
                )}
              >
                {o}
              </button>
            );
          })}
        </div>
      );
    }
    case "rating":
      return <StarRating value={Number(value) || 0} onChange={(v) => onChange(v)} size={20} />;
    case "date":
      return <Input type="date" value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />;
    case "time":
      return <Input type="time" value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />;
    case "url":
      return <Input type="url" value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} placeholder="https://…" />;
    case "images": {
      const imgs = Array.isArray(value) ? (value as string[]) : [];
      return (
        <ChartGallery
          images={imgs}
          height={150}
          onAdd={async (files) => {
            const list = [...files].filter((f) => f.type.startsWith("image/")).slice(0, 20 - imgs.length);
            const urls = await Promise.all(list.map((f) => downscale(f)));
            onChange([...imgs, ...urls].slice(0, 20));
          }}
          onRemove={(i) => onChange(imgs.filter((_, j) => j !== i))}
        />
      );
    }
    case "formula":
      return <div className={cn(inputCls, "num flex items-center bg-surface text-muted-foreground")}>{field.formula || "No formula set"}</div>;
    default:
      return <Input value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />;
  }
}
