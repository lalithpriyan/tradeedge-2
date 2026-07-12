"use client";

import * as React from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sparkline } from "./charts";

/** Kept for API compatibility — accents no longer drive color.
 *  Color is reserved for P&L meaning; stat cards are monochrome. */
export type StatAccent = "primary" | "profit" | "blue" | "amber" | "cyan" | "pink" | "teal";

export function StatCard({
  icon,
  label,
  value,
  delta,
  deltaLabel = "vs prev",
  accent: _accent = "primary",
  spark,
  invertDelta = false,
  deltaIsPercent = true,
  className,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  delta?: number | null;
  deltaLabel?: string;
  accent?: StatAccent;
  spark?: number[];
  invertDelta?: boolean;
  deltaIsPercent?: boolean;
  className?: string;
}) {
  const good = delta != null && (invertDelta ? delta < 0 : delta > 0);
  const bad = delta != null && (invertDelta ? delta > 0 : delta < 0);
  return (
    <div className={cn("card card-hover fade-up flex flex-col gap-2 p-4", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="label truncate">{label}</span>
        <span className="text-faint-foreground [&>svg]:size-3.5" aria-hidden>
          {icon}
        </span>
      </div>
      <div className="num text-[22px] font-semibold leading-none tracking-tight text-foreground [&>*]:leading-none">
        {value}
      </div>
      <div className="flex min-h-4 items-center gap-2">
        {delta != null && (
          <>
            <span
              className={cn(
                "num flex items-center gap-0.5 text-[11px] font-medium",
                good && "text-profit",
                bad && "text-loss",
                !good && !bad && "text-faint-foreground"
              )}
            >
              {good ? <ArrowUpRight className="size-3" /> : bad ? <ArrowDownRight className="size-3" /> : <Minus className="size-3" />}
              {Math.abs(delta) >= 100 || !deltaIsPercent
                ? Math.abs(delta).toFixed(Number.isInteger(delta) ? 0 : 2)
                : Math.abs(delta).toFixed(2)}
              {deltaIsPercent && "%"}
            </span>
            <span className="text-[11px] text-faint-foreground">{deltaLabel}</span>
          </>
        )}
        {spark && spark.length > 1 && (
          <span className="ml-auto w-16 opacity-60">
            <Sparkline data={spark} color="var(--faint-foreground)" height={18} />
          </span>
        )}
      </div>
    </div>
  );
}
