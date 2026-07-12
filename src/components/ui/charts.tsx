"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fmtCompact, fmtMoney } from "@/lib/utils";

/* ---------- Shared tooltip ---------- */
export function ChartTooltip({
  active,
  payload,
  label,
  money = true,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number | string; color?: string }[];
  label?: string;
  money?: boolean;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-xl">
      {label && <p className="mb-1 font-medium text-muted-foreground">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="num font-semibold" style={{ color: p.color ?? "var(--foreground)" }}>
          {p.name ? `${p.name}: ` : ""}
          {typeof p.value === "number" && money ? fmtMoney(p.value, { sign: true }) : p.value}
        </p>
      ))}
    </div>
  );
}

/* ---------- Sparkline (stat cards) ---------- */
export function Sparkline({ data, color, height = 36 }: { data: number[]; color: string; height?: number }) {
  const pts = data.map((v, i) => ({ i, v }));
  const gid = React.useId();
  return (
    <div style={{ height }} aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={pts} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.3} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.8} fill={`url(#${gid})`} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------- Equity curve ---------- */
export function EquityChart({
  data,
  height = 300,
  showAxis = true,
  xTickFormatter,
}: {
  data: { label: string; equity: number }[];
  height?: number;
  showAxis?: boolean;
  xTickFormatter?: (v: string) => string;
}) {
  const gid = React.useId();
  const min = Math.min(0, ...data.map((d) => d.equity));
  const max = Math.max(0, ...data.map((d) => d.equity));
  const off = max <= 0 ? 0 : min >= 0 ? 1 : max / (max - min);
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`${gid}-stroke`} x1="0" y1="0" x2="0" y2="1">
              <stop offset={off} stopColor="var(--primary)" />
              <stop offset={off} stopColor="var(--loss)" />
            </linearGradient>
            <linearGradient id={`${gid}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
              <stop offset={String(off)} stopColor="var(--primary)" stopOpacity={0.02} />
              <stop offset={String(off)} stopColor="var(--loss)" stopOpacity={0.02} />
              <stop offset="100%" stopColor="var(--loss)" stopOpacity={0.25} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 6" vertical={false} />
          {showAxis && (
            <XAxis
              dataKey="label"
              tick={{ fill: "var(--faint-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={xTickFormatter}
              minTickGap={40}
            />
          )}
          {showAxis && (
            <YAxis
              tick={{ fill: "var(--faint-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => fmtCompact(v)}
              width={52}
            />
          )}
          <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="4 4" />
          <Tooltip content={<ChartTooltip />} />
          <Area
            type="monotone"
            dataKey="equity"
            name="Equity"
            stroke={`url(#${gid}-stroke)`}
            strokeWidth={2.2}
            fill={`url(#${gid}-fill)`}
            dot={false}
            activeDot={{ r: 4, fill: "var(--primary)", stroke: "var(--surface)", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------- PnL line with dots (day/period views) ---------- */
export function PnlLineChart({
  data,
  height = 220,
  color = "var(--primary)",
}: {
  data: { label: string; value: number }[];
  height?: number;
  color?: string;
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 6" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "var(--faint-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={30} />
          <YAxis tick={{ fill: "var(--faint-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => fmtCompact(v)} width={52} />
          <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="4 4" />
          <Tooltip content={<ChartTooltip />} />
          <Line
            type="monotone"
            dataKey="value"
            name="P&L"
            stroke={color}
            strokeWidth={2.2}
            dot={{ r: 3, fill: color, strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------- Donut ---------- */
export function Donut({
  data,
  size = 150,
  inner = 0.68,
  centerLabel,
  centerValue,
  tooltip = false,
}: {
  data: { name: string; value: number; color: string }[];
  size?: number;
  inner?: number;
  centerLabel?: string;
  centerValue?: string;
  tooltip?: boolean;
}) {
  const filtered = data.filter((d) => d.value > 0);
  // Scale center text down so long values never collide with the ring
  const centerSize = centerValue && centerValue.length > 5 ? "text-xs" : centerValue && centerValue.length > 3 ? "text-sm" : "text-base";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={filtered.length ? filtered : [{ name: "No data", value: 1, color: "var(--chart-grid)" }]}
            dataKey="value"
            innerRadius={(size / 2) * inner}
            outerRadius={size / 2}
            paddingAngle={2}
            strokeWidth={0}
            isAnimationActive={false}
          >
            {(filtered.length ? filtered : [{ name: "No data", value: 1, color: "var(--chart-grid)" }]).map((d, i) => (
              <Cell key={i} fill={d.color} />
            ))}
          </Pie>
          {tooltip && <Tooltip content={<ChartTooltip money={false} />} wrapperStyle={{ zIndex: 50 }} />}
        </PieChart>
      </ResponsiveContainer>
      {(centerLabel || centerValue) && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          {centerValue && <span className={`num font-bold ${centerSize}`}>{centerValue}</span>}
          {centerLabel && <span className="text-[9px] text-faint-foreground">{centerLabel}</span>}
        </div>
      )}
    </div>
  );
}

/* ---------- Session bars ---------- */
export function SessionBarChart({
  data,
  height = 190,
}: {
  data: { name: string; pnl: number; color: string }[];
  height?: number;
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 6" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: "var(--faint-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fill: "var(--faint-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => fmtCompact(v)} width={48} />
          <ReferenceLine y={0} stroke="var(--border-strong)" />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--primary-soft)" }} />
          <Bar dataKey="pnl" name="P&L" radius={[6, 6, 0, 0]} maxBarSize={44} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------- Horizontal comparison bar ---------- */
export function HBar({
  value,
  max,
  color,
  label,
}: {
  value: number;
  max: number;
  color: string;
  label: string;
}) {
  const pct = max > 0 ? Math.max(2, (Math.abs(value) / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <div className="h-4 flex-1 overflow-hidden rounded-md bg-surface-2">
        <div
          className="h-full rounded-md transition-all duration-500"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      <span className="num w-16 shrink-0 text-right text-xs font-semibold">{label}</span>
    </div>
  );
}

/* ---------- Semi-circular gauge (win rates) ---------- */
export function SemiGauge({
  value, // 0-100
  size = 120,
  stroke = 10,
  color = "var(--primary)",
  label,
  display,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: string;
  display?: string;
}) {
  const r = (size - stroke) / 2;
  const c = Math.PI * r; // half circumference
  const pct = Math.max(0, Math.min(1, value / 100));
  const h = size / 2 + stroke;
  return (
    <div className="relative inline-flex flex-col items-center" style={{ width: size, height: h }}>
      <svg width={size} height={h} viewBox={`0 0 ${size} ${h}`}>
        <path
          d={`M ${stroke / 2} ${size / 2 + stroke / 2} A ${r} ${r} 0 0 1 ${size - stroke / 2} ${size / 2 + stroke / 2}`}
          fill="none"
          stroke="var(--chart-grid)"
          strokeWidth={stroke}
          strokeLinecap="round"
        />
        <path
          d={`M ${stroke / 2} ${size / 2 + stroke / 2} A ${r} ${r} 0 0 1 ${size - stroke / 2} ${size / 2 + stroke / 2}`}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: "stroke-dashoffset 0.5s ease" }}
        />
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center leading-none">
        <span className="num text-lg font-semibold">{display ?? `${value.toFixed(1)}%`}</span>
        {label && <span className="mt-0.5 text-[9.5px] text-faint-foreground">{label}</span>}
      </div>
    </div>
  );
}

/* ---------- Diverging avg win vs avg loss bar ---------- */
export function DivergingBar({
  win,
  loss, // positive magnitude
  fmt,
}: {
  win: number;
  loss: number;
  fmt: (v: number) => string;
}) {
  const max = Math.max(win, loss, 1);
  return (
    <div className="w-full">
      <div className="flex h-5 w-full items-center gap-1">
        <div className="flex h-3 flex-1 justify-end overflow-hidden rounded-l-md bg-surface-2">
          <div className="h-full rounded-l-md" style={{ width: `${(loss / max) * 100}%`, background: "var(--loss)" }} />
        </div>
        <div className="h-3 flex-1 overflow-hidden rounded-r-md bg-surface-2">
          <div className="h-full rounded-r-md" style={{ width: `${(win / max) * 100}%`, background: "var(--profit)" }} />
        </div>
      </div>
      <div className="mt-1.5 flex justify-between">
        <span className="num text-xs font-semibold text-loss">-{fmt(loss)}</span>
        <span className="num text-xs font-semibold text-profit">+{fmt(win)}</span>
      </div>
    </div>
  );
}

/* ---------- Decorative candlestick preview (model cards) ---------- */
export function CandlePreview({ seed, height = 90, annotation }: { seed: number; height?: number; annotation?: string }) {
  const candles = React.useMemo(() => {
    let s = seed;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    let price = 50;
    return Array.from({ length: 26 }, () => {
      const dir = rand() > 0.45 ? 1 : -1;
      const body = 3 + rand() * 9;
      const open = price;
      const close = price + dir * body;
      const hi = Math.max(open, close) + rand() * 4;
      const lo = Math.min(open, close) - rand() * 4;
      price = close + (rand() - 0.45) * 4;
      return { open, close, hi, lo };
    });
  }, [seed]);
  const all = candles.flatMap((c) => [c.hi, c.lo]);
  const min = Math.min(...all);
  const max = Math.max(...all);
  const y = (v: number) => height - ((v - min) / (max - min)) * (height - 8) - 4;
  const w = 260;
  const cw = w / candles.length;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="w-full" style={{ height }} aria-hidden>
      {candles.map((c, i) => {
        const up = c.close >= c.open;
        const color = up ? "var(--profit)" : "var(--loss)";
        const x = i * cw + cw / 2;
        return (
          <g key={i}>
            <line x1={x} x2={x} y1={y(c.hi)} y2={y(c.lo)} stroke={color} strokeWidth={1} opacity={0.8} />
            <rect
              x={x - cw * 0.28}
              width={cw * 0.56}
              y={y(Math.max(c.open, c.close))}
              height={Math.max(2, Math.abs(y(c.open) - y(c.close)))}
              fill={color}
              rx={1}
            />
          </g>
        );
      })}
      {annotation && (
        <text x={8} y={14} fontSize={9} fill="var(--muted-foreground)" fontFamily="var(--font-sans)">
          {annotation}
        </text>
      )}
    </svg>
  );
}
