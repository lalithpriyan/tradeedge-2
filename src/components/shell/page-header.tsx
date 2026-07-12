"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Bell, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  return (
    <button
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label="Toggle theme"
      className="grid size-10 cursor-pointer place-items-center rounded-xl border border-border bg-surface text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
    >
      {mounted && resolvedTheme === "dark" ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  );
}

export function IconButton({
  children,
  label,
  onClick,
  badge,
  className,
}: {
  children: React.ReactNode;
  label: string;
  onClick?: () => void;
  badge?: boolean;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={cn(
        "relative grid size-10 cursor-pointer place-items-center rounded-xl border border-border bg-surface text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary",
        className
      )}
    >
      {children}
      {badge && <span className="absolute right-2 top-2 size-2 rounded-full bg-primary" aria-hidden />}
    </button>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  compactRight = false,
}: {
  title: React.ReactNode;
  subtitle?: string;
  actions?: React.ReactNode;
  compactRight?: boolean;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2.5">
        {actions}
        {!compactRight && (
          <>
            <ThemeToggle />
            <IconButton label="Notifications" badge>
              <Bell className="size-[18px]" />
            </IconButton>
          </>
        )}
      </div>
    </header>
  );
}
