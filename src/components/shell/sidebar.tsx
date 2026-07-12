"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  ChartColumn,
  CalendarDays,
  NotebookPen,
  ListChecks,
  ShieldCheck,
  Boxes,
  Database,
  TrendingUp,
  FileText,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTradeStore } from "@/lib/store";
import { CommandPalette } from "./command-palette";

const GROUPS: { label: string; items: { href: string; label: string; icon: React.ElementType }[] }[] = [
  {
    label: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: ChartColumn },
      { href: "/calendar", label: "Calendar", icon: CalendarDays },
      { href: "/analytics", label: "Analytics", icon: TrendingUp },
    ],
  },
  {
    label: "Log",
    items: [
      { href: "/add-trade", label: "Add Trade", icon: Plus },
      { href: "/trades", label: "All Trades", icon: ListChecks },
      { href: "/journal", label: "Journal", icon: NotebookPen },
    ],
  },
  {
    label: "Edge",
    items: [
      { href: "/data", label: "Data Hub", icon: Database },
      { href: "/models", label: "Models", icon: Boxes },
      { href: "/rules", label: "Rule Sheet", icon: ShieldCheck },
      { href: "/reports", label: "Reports", icon: FileText },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const profile = useTradeStore((s) => s.profile);
  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <aside
        className={cn(
          "sticky top-0 z-30 flex h-dvh shrink-0 flex-col border-r border-border bg-sidebar transition-[width] duration-200",
          collapsed ? "w-[60px]" : "w-[216px]"
        )}
      >
        {/* Logo */}
        <div className={cn("flex items-center pb-4 pt-5", collapsed ? "justify-center px-0" : "justify-between px-5")}>
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary text-on-primary">
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 17l6-6 4 4 8-8" />
                <path d="M14 7h7v7" />
              </svg>
            </span>
            {!collapsed && <span className="text-[15px] font-semibold tracking-tight">TradeEdge</span>}
          </Link>
          {!collapsed && (
            <button
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="grid size-6 cursor-pointer place-items-center rounded-md text-faint-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              <ChevronLeft className="size-4" />
            </button>
          )}
        </div>
        {collapsed && (
          <button
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            className="mx-auto mb-2 grid size-7 cursor-pointer place-items-center rounded-md border border-border text-faint-foreground transition-colors hover:text-foreground"
          >
            <ChevronRight className="size-4" />
          </button>
        )}

        {/* Nav */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-1" aria-label="Main navigation">
          {GROUPS.map((g) => (
            <div key={g.label}>
              {!collapsed && <p className="label mb-1.5 px-2">{g.label}</p>}
              <div className="space-y-0.5">
                {g.items.map(({ href, label, icon: Icon }) => {
                  const active = pathname === href || pathname.startsWith(href + "/");
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? label : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-2 py-[7px] text-[13px] font-medium transition-colors duration-150",
                        collapsed && "justify-center px-0",
                        active
                          ? "bg-surface-2 text-foreground"
                          : "text-muted-foreground hover:bg-surface-2/60 hover:text-foreground"
                      )}
                    >
                      <Icon className={cn("size-4 shrink-0", active ? "text-primary" : "text-faint-foreground")} />
                      {!collapsed && label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User + settings */}
        <div className={cn("border-t border-border", collapsed ? "flex justify-center p-2" : "p-3")}>
          <Link
            href="/settings"
            aria-label="Settings"
            className={cn(
              "flex items-center gap-2.5 rounded-lg transition-colors hover:bg-surface-2",
              collapsed ? "size-10 justify-center p-0" : "w-full px-2 py-2",
              pathname.startsWith("/settings") && "bg-surface-2"
            )}
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] font-bold text-primary">
              {profile.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
            </span>
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium leading-tight">{profile.name}</span>
                  <span className="block text-[10.5px] text-faint-foreground">{profile.plan}</span>
                </span>
                <Settings className="size-4 shrink-0 text-faint-foreground" />
              </>
            )}
          </Link>
        </div>
      </aside>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
}
