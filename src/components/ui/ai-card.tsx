"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { SparkleIcon } from "./primitives";
import { InsightLine } from "@/lib/insights";
import { CircleCheck, CircleAlert, CircleX, Info } from "lucide-react";

export function AiCard({
  title,
  children,
  className,
  badge,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  badge?: string;
}) {
  return (
    <div className={cn("card relative border-l-2 border-l-primary p-5", className)}>
      <div className="mb-3 flex items-center gap-2">
        <SparkleIcon className="size-4" />
        <h3 className="label !text-muted-foreground">{title}</h3>
        {badge && (
          <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-primary">{badge}</span>
        )}
      </div>
      {children}
    </div>
  );
}

const toneIcon = {
  good: <CircleCheck className="size-4 shrink-0 text-profit" />,
  warn: <CircleAlert className="size-4 shrink-0 text-amber" />,
  bad: <CircleX className="size-4 shrink-0 text-loss" />,
  info: <Info className="size-4 shrink-0 text-blue" />,
};

export function InsightList({ lines }: { lines: InsightLine[] }) {
  return (
    <ul className="space-y-2">
      {lines.map((l, i) => (
        <li key={i} className="flex items-start gap-2 text-[13px] text-muted-foreground">
          <span className="mt-0.5">{toneIcon[l.tone]}</span>
          {l.text}
        </li>
      ))}
    </ul>
  );
}
