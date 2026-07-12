"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  ChartColumn,
  CalendarDays,
  NotebookPen,
  ListChecks,
  ShieldCheck,
  Boxes,
  TrendingUp,
  FileText,
  Settings,
  Moon,
  Search,
  CornerDownLeft,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useTradeStore } from "@/lib/store";
import { cn } from "@/lib/utils";

interface Item {
  id: string;
  label: string;
  hint?: string;
  icon: React.ElementType;
  action: () => void;
  keywords?: string;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const trades = useTradeStore((s) => s.trades);
  const [q, setQ] = React.useState("");
  const [idx, setIdx] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const items = React.useMemo<Item[]>(() => {
    const nav: Item[] = [
      { id: "add", label: "Log a new trade", hint: "Action", icon: Plus, action: () => router.push("/add-trade"), keywords: "new add log trade" },
      { id: "dash", label: "Dashboard", hint: "Go to", icon: ChartColumn, action: () => router.push("/dashboard") },
      { id: "cal", label: "Calendar", hint: "Go to", icon: CalendarDays, action: () => router.push("/calendar") },
      { id: "analytics", label: "Analytics", hint: "Go to", icon: TrendingUp, action: () => router.push("/analytics") },
      { id: "trades", label: "All Trades", hint: "Go to", icon: ListChecks, action: () => router.push("/trades") },
      { id: "journal", label: "Journal", hint: "Go to", icon: NotebookPen, action: () => router.push("/journal") },
      { id: "datahub", label: "Data Hub", hint: "Go to", icon: Boxes, action: () => router.push("/data"), keywords: "database data hub" },
      { id: "models", label: "Models", hint: "Go to", icon: Boxes, action: () => router.push("/models") },
      { id: "rules", label: "Rule Sheet", hint: "Go to", icon: ShieldCheck, action: () => router.push("/rules") },
      { id: "reports", label: "Reports", hint: "Go to", icon: FileText, action: () => router.push("/reports") },
      { id: "settings", label: "Settings", hint: "Go to", icon: Settings, action: () => router.push("/settings") },
      {
        id: "theme",
        label: `Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`,
        hint: "Action",
        icon: Moon,
        action: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
        keywords: "theme dark light toggle",
      },
    ];
    // Recent trades become searchable
    const recent: Item[] = [...trades]
      .filter((t) => !t.isDraft)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 20)
      .map((t) => ({
        id: t.id,
        label: `${t.pair} · ${t.direction} · ${t.date}`,
        hint: "Trade",
        icon: ListChecks,
        action: () => router.push(`/trades/${t.id}`),
        keywords: `${t.pair} ${t.session} ${t.result}`.toLowerCase(),
      }));
    return [...nav, ...recent];
  }, [router, trades, resolvedTheme, setTheme]);

  const filtered = React.useMemo(() => {
    if (!q.trim()) return items.slice(0, 11);
    const s = q.toLowerCase();
    return items.filter((i) => i.label.toLowerCase().includes(s) || i.keywords?.includes(s)).slice(0, 10);
  }, [items, q]);

  React.useEffect(() => {
    if (open) {
      setQ("");
      setIdx(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  React.useEffect(() => setIdx(0), [q]);

  if (!open) return null;

  function run(item: Item) {
    onClose();
    item.action();
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/50 px-4 pt-[14vh] backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div className="card w-full max-w-lg overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2.5 border-b border-border px-4">
          <Search className="size-4 shrink-0 text-faint-foreground" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(filtered.length - 1, i + 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
              if (e.key === "Enter" && filtered[idx]) run(filtered[idx]);
              if (e.key === "Escape") onClose();
            }}
            placeholder="Search pages, actions, trades…"
            className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-faint-foreground"
            aria-label="Search commands"
          />
          <kbd className="num shrink-0 rounded border border-border bg-surface-2 px-1.5 py-0.5 text-[9px] text-faint-foreground">ESC</kbd>
        </div>
        <ul className="max-h-80 overflow-y-auto p-1.5">
          {filtered.length === 0 && <li className="px-3 py-6 text-center text-sm text-faint-foreground">No results</li>}
          {filtered.map((item, i) => (
            <li key={item.id}>
              <button
                onClick={() => run(item)}
                onMouseEnter={() => setIdx(i)}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors",
                  i === idx ? "bg-surface-2 text-foreground" : "text-muted-foreground"
                )}
              >
                <item.icon className={cn("size-4 shrink-0", i === idx ? "text-primary" : "text-faint-foreground")} />
                <span className="flex-1 truncate">{item.label}</span>
                {item.hint && <span className="label">{item.hint}</span>}
                {i === idx && <CornerDownLeft className="size-3.5 text-faint-foreground" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
