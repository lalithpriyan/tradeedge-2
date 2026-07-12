import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Currency symbol of the active account; kept in sync by useActiveAccount(). */
let CUR = "$";
export function setCurrencySymbol(sym: string) {
  CUR = sym;
}
export function currencySymbol() {
  return CUR;
}

export function fmtMoney(v: number, opts: { sign?: boolean; decimals?: number } = {}) {
  const { sign = false, decimals = 2 } = opts;
  const abs = Math.abs(v).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (v < 0) return `-${CUR}${abs}`;
  return sign ? `+${CUR}${abs}` : `${CUR}${abs}`;
}

export function fmtCompact(v: number) {
  const abs = Math.abs(v);
  const s = abs >= 1000 ? `${CUR}${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}K` : `${CUR}${abs.toFixed(0)}`;
  return v < 0 ? `-${s}` : s;
}

export function fmtRR(v: number) {
  return `${v >= 0 ? "+" : ""}${v.toFixed(2)} RR`;
}

export function fmtPct(v: number, decimals = 2) {
  return `${v.toFixed(decimals)}%`;
}

export function pnlColor(v: number) {
  return v > 0 ? "text-profit" : v < 0 ? "text-loss" : "text-muted-foreground";
}
