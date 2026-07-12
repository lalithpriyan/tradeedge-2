"use client";

import * as React from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, ImagePlus, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input, inputCls } from "./primitives";
import { useTradeStore } from "@/lib/store";

/* ---------------- Pair manager combobox ---------------- */
export function PairPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { pairs, addPair, updatePair, removePair } = useTradeStore();
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [addName, setAddName] = React.useState("");
  const [editSym, setEditSym] = React.useState<string | null>(null);
  const [editName, setEditName] = React.useState("");
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const filtered = pairs.filter((p) => p.symbol.toLowerCase().includes(q.toLowerCase()));
  const canAdd = q.trim() && !pairs.some((p) => p.symbol.toLowerCase() === q.trim().toLowerCase());

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(inputCls, "flex cursor-pointer items-center justify-between text-left")}
      >
        <span className="font-medium">{value || "Select pair"}</span>
        <ChevronDown className="size-4 text-faint-foreground" />
      </button>
      {open && (
        <div className="card absolute left-0 top-11 z-30 w-full min-w-52 p-1.5 shadow-xl" role="listbox">
          <div className="relative mb-1.5">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search or type new…" className="h-8 pl-8 text-xs" autoFocus />
          </div>
          <ul className="max-h-44 overflow-y-auto">
            {filtered.map((p) =>
              editSym === p.symbol ? (
                <li key={p.symbol} className="flex items-center gap-1.5 px-1 py-1">
                  <span className="text-xs font-semibold">{p.symbol}</span>
                  <Input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Full form (e.g. Gold / U.S. Dollar)" className="h-7 flex-1 text-[11px]" autoFocus />
                  <button type="button" aria-label="Save pair name" onClick={() => { updatePair(p.symbol, editName.trim()); setEditSym(null); }} className="grid size-6 cursor-pointer place-items-center rounded-md bg-primary text-on-primary">
                    <Check className="size-3" />
                  </button>
                </li>
              ) : (
                <li key={p.symbol} className="group flex items-center">
                  <button
                    type="button"
                    onClick={() => { onChange(p.symbol); setOpen(false); setQ(""); }}
                    className={cn(
                      "flex flex-1 cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-surface-2",
                      p.symbol === value && "bg-surface-2 font-semibold"
                    )}
                  >
                    {p.symbol}
                    {p.name && <span className="truncate text-faint-foreground">{p.name}</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setEditSym(p.symbol); setEditName(p.name); }}
                    aria-label={`Edit pair ${p.symbol}`}
                    className="hidden cursor-pointer rounded p-1 text-faint-foreground hover:text-primary group-hover:block"
                  >
                    <Pencil className="size-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removePair(p.symbol)}
                    aria-label={`Remove pair ${p.symbol}`}
                    className="mr-1 hidden cursor-pointer rounded p-1 text-faint-foreground hover:text-loss group-hover:block"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </li>
              )
            )}
            {filtered.length === 0 && !canAdd && <li className="px-2 py-2 text-xs text-faint-foreground">No pairs found</li>}
          </ul>
          {canAdd && (
            <div className="mt-1 space-y-1.5 border-t border-border px-1 pt-2">
              <Input value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="Full form (optional) — e.g. Gold / U.S. Dollar" className="h-7 text-[11px]" />
              <button
                type="button"
                onClick={() => { const sym = q.trim().toUpperCase(); addPair(sym, addName.trim()); onChange(sym); setOpen(false); setQ(""); setAddName(""); }}
                className="flex w-full cursor-pointer items-center gap-1.5 rounded-lg px-1 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary-soft"
              >
                <Plus className="size-3.5" /> Add “{q.trim().toUpperCase()}”{addName.trim() ? ` — ${addName.trim()}` : ""}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- Professional time field ---------------- */
export function TimeField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [h24, m] = value.split(":").map(Number);
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;

  function update(nh12: number, nm: number, nampm: string) {
    let nh = nh12 % 12;
    if (nampm === "PM") nh += 12;
    onChange(`${String(nh).padStart(2, "0")}:${String(nm).padStart(2, "0")}`);
  }

  const sel =
    "num h-10 cursor-pointer appearance-none rounded-lg border border-border bg-surface-2 px-2 text-center text-sm font-semibold text-foreground focus:border-primary/60 focus:outline-none transition-colors hover:border-border-strong";

  return (
    <div className="flex items-center gap-1" aria-label={label}>
      <select value={h12} onChange={(e) => update(+e.target.value, m, ampm)} className={cn(sel, "flex-1")} aria-label={`${label} hour`}>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
          <option key={h} value={h}>{String(h).padStart(2, "0")}</option>
        ))}
      </select>
      <span className="text-sm font-bold text-faint-foreground">:</span>
      <select value={m} onChange={(e) => update(h12, +e.target.value, ampm)} className={cn(sel, "flex-1")} aria-label={`${label} minutes`}>
        {Array.from({ length: 60 }, (_, i) => i).map((mm) => (
          <option key={mm} value={mm}>{String(mm).padStart(2, "0")}</option>
        ))}
      </select>
      <select value={ampm} onChange={(e) => update(h12, m, e.target.value)} className={cn(sel, "w-[52px]")} aria-label={`${label} AM or PM`}>
        <option>AM</option>
        <option>PM</option>
      </select>
    </div>
  );
}

/* ---------------- Screenshot gallery + lightbox ---------------- */
export function ChartGallery({
  images,
  onAdd,
  onRemove,
  editable = true,
  height = 240,
}: {
  images: string[];
  onAdd?: (files: FileList | File[]) => void;
  onRemove?: (i: number) => void;
  editable?: boolean;
  height?: number;
}) {
  const [active, setActive] = React.useState(0);
  const [lightbox, setLightbox] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const safeActive = Math.min(active, Math.max(0, images.length - 1));

  React.useEffect(() => {
    if (!lightbox) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setLightbox(false);
      if (e.key === "ArrowRight") setActive((a) => Math.min(images.length - 1, a + 1));
      if (e.key === "ArrowLeft") setActive((a) => Math.max(0, a - 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, images.length]);

  return (
    <div>
      {/* Main image */}
      {images.length ? (
        <button
          type="button"
          onClick={() => setLightbox(true)}
          className="block w-full cursor-zoom-in overflow-hidden rounded-xl border border-border bg-surface-2"
          style={{ height }}
          aria-label="Open image fullscreen"
        >
          <img src={images[safeActive]} alt={`Chart ${safeActive + 1}`} className="h-full w-full object-contain" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => editable && fileRef.current?.click()}
          className={cn(
            "grid w-full place-items-center rounded-xl border-2 border-dashed border-border bg-surface-2 transition-colors",
            editable && "cursor-pointer hover:border-primary/50"
          )}
          style={{ height }}
        >
          <span className="flex flex-col items-center gap-1.5 text-muted-foreground">
            <ImagePlus className="size-6 text-primary" />
            <span className="text-xs font-medium">{editable ? "Drop or click to add chart screenshots" : "No screenshots"}</span>
            {editable && <span className="text-[10px] text-faint-foreground">up to 10 images</span>}
          </span>
        </button>
      )}

      {/* Thumbnails: 3 visible + add more, horizontally scrollable */}
      <div className="mt-2 flex items-center gap-2 overflow-x-auto pb-1">
        {images.map((img, i) => (
          <div key={i} className="group relative shrink-0">
            <button
              type="button"
              onClick={() => setActive(i)}
              aria-label={`View image ${i + 1}`}
              className={cn(
                "relative block h-14 w-[76px] cursor-pointer overflow-hidden rounded-lg border-2 transition-colors",
                i === safeActive ? "border-primary" : "border-border hover:border-border-strong"
              )}
            >
              <img src={img} alt="" className="h-full w-full object-cover" />
              <span className="num absolute bottom-0.5 left-0.5 rounded bg-black/70 px-1 text-[9px] font-bold text-white">{i + 1}</span>
            </button>
            {editable && onRemove && (
              <button
                type="button"
                onClick={() => { onRemove(i); setActive((a) => Math.max(0, a - (i <= a ? 1 : 0))); }}
                aria-label={`Remove image ${i + 1}`}
                className="absolute -right-1 -top-1 z-10 hidden size-4 cursor-pointer place-items-center rounded-full bg-loss text-white group-hover:grid"
              >
                <X className="size-2.5" />
              </button>
            )}
          </div>
        ))}
        {editable && images.length > 0 && images.length < 10 && (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="grid h-14 w-[76px] shrink-0 cursor-pointer place-items-center rounded-lg border border-dashed border-border text-[10px] text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary"
          >
            <span className="flex flex-col items-center"><Plus className="size-3.5" />Add more</span>
          </button>
        )}
      </div>
      {editable && <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files && onAdd?.(e.target.files)} />}

      {/* Lightbox */}
      {lightbox && images.length > 0 && (
        <div className="fixed inset-0 z-[90] flex flex-col bg-black/92 p-4" role="dialog" aria-modal="true" aria-label="Image viewer">
          <div className="flex items-center justify-between text-white/80">
            <span className="num text-xs">{safeActive + 1} / {images.length}</span>
            <button onClick={() => setLightbox(false)} aria-label="Close viewer" className="grid size-9 cursor-pointer place-items-center rounded-lg hover:bg-white/10">
              <X className="size-5" />
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center">
            {safeActive > 0 && (
              <button onClick={() => setActive((a) => a - 1)} aria-label="Previous image" className="absolute left-0 grid size-10 cursor-pointer place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
                <ChevronLeft className="size-5" />
              </button>
            )}
            <img src={images[safeActive]} alt={`Chart ${safeActive + 1}`} className="max-h-full max-w-[88%] rounded-lg object-contain" />
            {safeActive < images.length - 1 && (
              <button onClick={() => setActive((a) => a + 1)} aria-label="Next image" className="absolute right-0 grid size-10 cursor-pointer place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
                <ChevronRight className="size-5" />
              </button>
            )}
          </div>
          <div className="mt-3 flex shrink-0 justify-center gap-2 overflow-x-auto">
            {images.map((img, i) => (
              <button
                key={i}
                onClick={() => setActive(i)}
                aria-label={`View image ${i + 1}`}
                className={cn("h-12 w-16 shrink-0 cursor-pointer overflow-hidden rounded-md border-2", i === safeActive ? "border-primary" : "border-transparent opacity-60 hover:opacity-100")}
              >
                <img src={img} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
