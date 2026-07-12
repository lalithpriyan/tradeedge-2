"use client";

import * as React from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, Input } from "./primitives";

export interface DateRange {
  from: string;
  to: string;
  label: string;
}

function iso(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function presetRange(days: number, label: string): DateRange {
  return { from: iso(new Date(Date.now() - days * 864e5)), to: iso(new Date()), label };
}

const PRESETS: { label: string; make: () => DateRange }[] = [
  { label: "Last 30 Days", make: () => presetRange(30, "Last 30 Days") },
  { label: "Last 90 Days", make: () => presetRange(90, "Last 90 Days") },
  {
    label: "This Month",
    make: () => {
      const n = new Date();
      return { from: iso(new Date(n.getFullYear(), n.getMonth(), 1)), to: iso(n), label: "This Month" };
    },
  },
  {
    label: "Last Month",
    make: () => {
      const n = new Date();
      return {
        from: iso(new Date(n.getFullYear(), n.getMonth() - 1, 1)),
        to: iso(new Date(n.getFullYear(), n.getMonth(), 0)),
        label: "Last Month",
      };
    },
  },
  {
    label: "This Year",
    make: () => {
      const n = new Date();
      return { from: iso(new Date(n.getFullYear(), 0, 1)), to: iso(n), label: "This Year" };
    },
  },
  { label: "All Time", make: () => ({ from: "2000-01-01", to: iso(new Date()), label: "All Time" }) },
];

export function DateRangePicker({ value, onChange }: { value: DateRange; onChange: (r: DateRange) => void }) {
  const [open, setOpen] = React.useState(false);
  const [from, setFrom] = React.useState(value.from);
  const [to, setTo] = React.useState(value.to);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  React.useEffect(() => {
    setFrom(value.from);
    setTo(value.to);
  }, [value.from, value.to]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-medium transition-colors hover:border-border-strong"
      >
        <CalendarDays className="size-4 text-primary" />
        {value.label}
        <ChevronDown className="size-3.5 text-faint-foreground" />
      </button>
      {open && (
        <div className="card absolute right-0 top-11 z-40 w-[300px] p-3 shadow-xl">
          <div className="mb-2 grid grid-cols-2 gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() => { onChange(p.make()); setOpen(false); }}
                className={cn(
                  "cursor-pointer rounded-lg border border-border bg-surface-2 px-2 py-1.5 text-xs font-medium transition-colors hover:border-border-strong",
                  value.label === p.label && "border-primary/50 bg-primary-soft text-primary"
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="border-t border-border pt-2.5">
            <p className="label mb-1.5">Custom range</p>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="label w-10 shrink-0 !text-[9px]">From</span>
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 min-w-0 flex-1 text-xs" aria-label="From date" />
              </div>
              <div className="flex items-center gap-2">
                <span className="label w-10 shrink-0 !text-[9px]">To</span>
                <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 min-w-0 flex-1 text-xs" aria-label="To date" />
              </div>
            </div>
            <Button
              variant="primary"
              size="sm"
              className="mt-2 w-full"
              disabled={!from || !to || from > to}
              onClick={() => {
                const f = new Date(from + "T00:00:00");
                const t = new Date(to + "T00:00:00");
                const label = `${f.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" })} – ${t.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" })}`;
                onChange({ from, to, label });
                setOpen(false);
              }}
            >
              Apply Range
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
