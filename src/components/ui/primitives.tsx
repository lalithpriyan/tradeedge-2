"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/* ---------- Button ---------- */
type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline";
export function Button({
  className,
  variant = "secondary",
  size = "md",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
}) {
  const variants: Record<ButtonVariant, string> = {
    primary:
      "bg-primary text-on-primary hover:brightness-110 shadow-[0_4px_20px_-4px_var(--primary-glow)]",
    secondary:
      "bg-surface-2 border border-border text-foreground hover:border-border-strong hover:bg-surface",
    outline: "border border-primary/40 text-primary hover:bg-primary-soft",
    ghost: "text-muted-foreground hover:text-foreground hover:bg-surface-2",
    danger: "border border-loss/40 text-loss hover:bg-loss-soft",
  };
  const sizes = {
    sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
    md: "h-10 px-4 text-sm rounded-xl gap-2",
    lg: "h-12 px-6 text-sm rounded-xl gap-2",
  };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center font-medium cursor-pointer transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed select-none active:scale-[0.98]",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

/* ---------- Field wrappers ---------- */
export function Field({
  label,
  icon,
  hint,
  children,
  className,
}: {
  label: string;
  icon?: React.ReactNode;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {icon && <span className="text-primary [&>svg]:size-3.5">{icon}</span>}
        {label}
      </label>
      {children}
      {hint && <p className="text-[11px] text-faint-foreground">{hint}</p>}
    </div>
  );
}

export const inputCls =
  "h-10 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm text-foreground placeholder:text-faint-foreground focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-colors";

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputCls, props.className)} />;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={cn(inputCls, "h-auto min-h-20 py-2.5 resize-y", props.className)}
    />
  );
}

export function Select({
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select {...props} className={cn(inputCls, "appearance-none pr-8 cursor-pointer", props.className)}>
        {children}
      </select>
      <svg
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
      </svg>
    </div>
  );
}

/* ---------- Badge ---------- */
export function Badge({
  className,
  color = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  color?: "default" | "profit" | "loss" | "primary" | "amber" | "blue";
}) {
  const colors = {
    default: "bg-surface-2 text-muted-foreground border-border",
    profit: "bg-profit-soft text-profit border-profit/20",
    loss: "bg-loss-soft text-loss border-loss/20",
    primary: "bg-primary-soft text-primary border-primary/20",
    amber: "bg-amber/10 text-amber border-amber/20",
    blue: "bg-blue/10 text-blue border-blue/20",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        colors[color],
        className
      )}
      {...props}
    />
  );
}

/* ---------- Segmented control (tabs) ---------- */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn("inline-flex items-center gap-1 rounded-xl border border-border bg-surface-2 p-1", className)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer",
            value === o.value
              ? "bg-primary text-on-primary shadow-[0_2px_12px_-2px_var(--primary-glow)]"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Star rating ---------- */
export function StarRating({
  value,
  onChange,
  size = 22,
  readOnly = false,
}: {
  value: number;
  onChange?: (v: number) => void;
  size?: number;
  readOnly?: boolean;
}) {
  return (
    <div className="flex items-center gap-1" role={readOnly ? "img" : "radiogroup"} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          disabled={readOnly}
          onClick={() => onChange?.(i)}
          aria-label={`${i} star${i > 1 ? "s" : ""}`}
          className={cn(
            "transition-transform",
            !readOnly && "cursor-pointer hover:scale-110 active:scale-95"
          )}
        >
          <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill={i <= value ? "#f5b90b" : "none"}
            stroke={i <= value ? "#f5b90b" : "var(--faint-foreground)"}
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M11.48 3.5c.16-.4.88-.4 1.04 0l2.12 5.11 5.52.44c.44.04.61.58.28.86l-4.2 3.6 1.28 5.38c.1.43-.36.76-.74.53L12 16.53l-4.78 2.9c-.38.22-.84-.11-.74-.54l1.28-5.39-4.2-3.6c-.33-.28-.15-.81.28-.85l5.51-.44 2.13-5.12Z"
            />
          </svg>
        </button>
      ))}
    </div>
  );
}

/* ---------- Progress ring ---------- */
export function ProgressRing({
  value,
  max = 100,
  size = 96,
  stroke = 8,
  color = "var(--primary)",
  children,
}: {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value / max));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--chart-grid)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

/* ---------- Card section header ---------- */
export function CardHeader({
  title,
  action,
  className,
}: {
  title: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-2 mb-4", className)}>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {action}
    </div>
  );
}

/* ---------- AI gradient icon ---------- */
export function SparkleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn("size-4", className)}>
      <path
        d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3zM19 15l.95 2.55L22.5 18.5l-2.55.95L19 22l-.95-2.55-2.55-.95 2.55-.95L19 15z"
        fill="url(#sparkle-g)"
      />
      <defs>
        <linearGradient id="sparkle-g" x1="5" y1="3" x2="22" y2="22">
          <stop stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--pink)" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/* ---------- Empty state ---------- */
export function EmptyState({
  icon,
  title,
  hint,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  hint?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      {icon && <div className="text-faint-foreground [&>svg]:size-10 mb-1">{icon}</div>}
      <p className="text-sm font-medium text-muted-foreground">{title}</p>
      {hint && <p className="text-xs text-faint-foreground max-w-sm">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
