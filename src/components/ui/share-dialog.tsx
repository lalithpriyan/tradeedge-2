"use client";

import * as React from "react";
import { Check, Copy, Download, Share2, X } from "lucide-react";
import { Trade, gradeFromScore, tradeScore, fmtTime12 } from "@/lib/types";
import { computeStats, sessionBreakdown, tradesOn } from "@/lib/stats";
import { currencySymbol } from "@/lib/utils";
import { Button, Input } from "./primitives";
import { cn } from "@/lib/utils";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const C = {
  bg: "#0a0a0d",
  card: "#141419",
  border: "#26262e",
  fg: "#ededf0",
  muted: "#9b9ba7",
  faint: "#5d5d6b",
  primary: "#7c7cf2",
  profit: "#3fdd8c",
  loss: "#f26d6d",
};

function money(v: number, sign = true) {
  const s = `${currencySymbol()}${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  return v < 0 ? `-${s}` : sign && v > 0 ? `+${s}` : s;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawShell(ctx: CanvasRenderingContext2D, title: string, subtitle: string) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, 1200, 675);
  // logo
  ctx.fillStyle = C.primary;
  roundRect(ctx, 48, 44, 40, 40, 10);
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(56, 72);
  ctx.lineTo(66, 61);
  ctx.lineTo(72, 66);
  ctx.lineTo(81, 55);
  ctx.stroke();
  ctx.fillStyle = C.fg;
  ctx.font = "600 26px Inter, sans-serif";
  ctx.fillText("TradeEdge", 102, 71);
  // title block
  ctx.textAlign = "right";
  ctx.font = "700 30px Inter, sans-serif";
  ctx.fillText(title, 1152, 66);
  ctx.font = "400 16px Inter, sans-serif";
  ctx.fillStyle = C.muted;
  ctx.fillText(subtitle, 1152, 92);
  ctx.textAlign = "left";
  // footer
  ctx.fillStyle = C.faint;
  ctx.font = "500 14px Inter, sans-serif";
  ctx.fillText("Journaled with TradeEdge — trade the process.", 48, 640);
}

function drawKpis(ctx: CanvasRenderingContext2D, y: number, kpis: { label: string; value: string; color?: string }[]) {
  const w = (1200 - 96 - (kpis.length - 1) * 16) / kpis.length;
  kpis.forEach((k, i) => {
    const x = 48 + i * (w + 16);
    ctx.fillStyle = C.card;
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, 92, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.faint;
    ctx.font = "600 12px Inter, sans-serif";
    ctx.fillText(k.label.toUpperCase(), x + 18, y + 30);
    ctx.fillStyle = k.color ?? C.fg;
    ctx.font = "700 27px 'JetBrains Mono', monospace";
    ctx.fillText(k.value, x + 18, y + 68);
  });
}

export type ShareMode = "month" | "day" | "trade";

export function ShareDialog({
  trades,
  trade,
  modelName,
  initialMode = "month",
  fixedTrade = false,
  onClose,
}: {
  trades: Trade[];
  trade?: Trade;
  modelName?: string;
  initialMode?: ShareMode;
  fixedTrade?: boolean;
  onClose: () => void;
}) {
  const now = new Date();
  const [mode, setMode] = React.useState<ShareMode>(fixedTrade ? "trade" : initialMode);
  const [year, setYear] = React.useState(now.getFullYear());
  const [month, setMonth] = React.useState(now.getMonth());
  const [day, setDay] = React.useState(now.toISOString().slice(0, 10));
  const [opts, setOpts] = React.useState<Record<string, boolean>>({
    pnl: true, winRate: true, trades: true, profitFactor: true, rr: true,
    bestTrade: true, sessions: true, calendar: true, tradeList: true, grade: true,
  });
  const [copied, setCopied] = React.useState(false);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  const OPTION_DEFS: { key: string; label: string; modes: ShareMode[] }[] = [
    { key: "pnl", label: "Net P&L", modes: ["month", "day", "trade"] },
    { key: "winRate", label: "Win Rate", modes: ["month", "day"] },
    { key: "trades", label: "Trade Count", modes: ["month", "day"] },
    { key: "profitFactor", label: "Profit Factor", modes: ["month", "day"] },
    { key: "rr", label: "RR", modes: ["month", "day", "trade"] },
    { key: "bestTrade", label: "Best / Worst Trade", modes: ["month", "day"] },
    { key: "sessions", label: "Session Breakdown", modes: ["month"] },
    { key: "calendar", label: "Calendar Grid", modes: ["month"] },
    { key: "tradeList", label: "Trades List", modes: ["day"] },
    { key: "grade", label: "Execution Grade", modes: ["trade"] },
  ];

  const render = React.useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    if (mode === "month") {
      const mm = String(month + 1).padStart(2, "0");
      const from = `${year}-${mm}-01`;
      const to = `${year}-${mm}-31`;
      const ts = trades.filter((t) => !t.isDraft && t.date >= from && t.date <= to);
      const st = computeStats(ts);
      drawShell(ctx, `${MONTHS[month]} ${year}`, "Monthly Summary");

      const kpis: { label: string; value: string; color?: string }[] = [];
      if (opts.pnl) kpis.push({ label: "Net P&L", value: money(st.totalPnl), color: st.totalPnl >= 0 ? C.profit : C.loss });
      if (opts.winRate) kpis.push({ label: "Win Rate", value: `${st.winRate.toFixed(1)}%` });
      if (opts.trades) kpis.push({ label: "Trades", value: String(st.totalTrades) });
      if (opts.profitFactor) kpis.push({ label: "Profit Factor", value: Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : "∞" });
      if (opts.rr) kpis.push({ label: "Avg RR", value: st.avgRR.toFixed(2) });
      if (kpis.length) drawKpis(ctx, 120, kpis.slice(0, 5));

      let leftY = 240;
      if (opts.calendar) {
        // mini calendar
        const first = new Date(year, month, 1);
        const days = new Date(year, month + 1, 0).getDate();
        const startDow = first.getDay();
        const cw = 117, ch = 56, gap = 8, x0 = 48, y0 = 268;
        ctx.fillStyle = C.faint;
        ctx.font = "600 12px Inter, sans-serif";
        ["S", "M", "T", "W", "T", "F", "S"].forEach((d, i) => ctx.fillText(d, x0 + i * (cw + gap) + cw / 2 - 4, 258));
        const byDay = new Map<string, number>();
        for (const t of ts) byDay.set(t.date, (byDay.get(t.date) ?? 0) + t.pnl);
        for (let d = 1; d <= days; d++) {
          const idx = startDow + d - 1;
          const row = Math.floor(idx / 7), col = idx % 7;
          const date = `${year}-${mm}-${String(d).padStart(2, "0")}`;
          const pnl = byDay.get(date);
          const x = x0 + col * (cw + gap), y = y0 + row * (ch + gap);
          ctx.fillStyle = pnl == null ? C.card : pnl >= 0 ? "rgba(63,221,140,0.14)" : "rgba(242,109,109,0.14)";
          ctx.strokeStyle = pnl == null ? C.border : pnl >= 0 ? "rgba(63,221,140,0.4)" : "rgba(242,109,109,0.4)";
          roundRect(ctx, x, y, cw, ch, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = C.faint;
          ctx.font = "600 11px 'JetBrains Mono', monospace";
          ctx.fillText(String(d), x + 8, y + 17);
          if (pnl != null) {
            ctx.fillStyle = pnl >= 0 ? C.profit : C.loss;
            ctx.font = "700 13px 'JetBrains Mono', monospace";
            ctx.fillText(money(pnl), x + 8, y + 40);
          }
        }
        leftY = 268;
      }
      // right column extras — anchored to the canvas right edge, fills calendar height
      let ry = opts.calendar ? 268 : 250;
      const rx = opts.calendar ? 48 + 7 * 117 + 6 * 8 + 16 : 48;
      const rw = 1152 - rx;
      // collect rows first so they can be stretched to fill the column height
      const rows: { label: string; value: string; color: string }[] = [];
      if (opts.bestTrade) {
        rows.push({ label: "Best Trade", value: st.bestTrade ? money(st.bestTrade.pnl) : "—", color: C.profit });
        rows.push({ label: "Worst Trade", value: st.worstTrade ? money(st.worstTrade.pnl) : "—", color: C.loss });
      }
      if (opts.sessions) {
        const ss = sessionBreakdown(ts).filter((x) => x.trades > 0).sort((a, b) => b.pnl - a.pnl).slice(0, 6 - rows.length);
        for (const x of ss) rows.push({ label: x.session, value: money(x.pnl), color: x.pnl >= 0 ? C.profit : C.loss });
      }
      if (rows.length) {
        const bottom = 600;
        const gapR = 12;
        const rh = Math.min(84, (bottom - ry - (rows.length - 1) * gapR) / rows.length);
        for (const r of rows) {
          ctx.fillStyle = C.card;
          ctx.strokeStyle = C.border;
          roundRect(ctx, rx, ry, rw, rh, 12);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = C.faint;
          ctx.font = "600 11px Inter, sans-serif";
          ctx.fillText(r.label.toUpperCase(), rx + 16, ry + 24);
          ctx.fillStyle = r.color;
          ctx.font = "700 20px 'JetBrains Mono', monospace";
          ctx.fillText(r.value, rx + 16, ry + rh - 16);
          ry += rh + gapR;
        }
      }
      void leftY;
    }

    if (mode === "day") {
      const ts = tradesOn(trades, day);
      const st = computeStats(ts);
      const d = new Date(day + "T00:00:00");
      drawShell(ctx, d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }), "Daily Summary");
      const kpis: { label: string; value: string; color?: string }[] = [];
      if (opts.pnl) kpis.push({ label: "Net P&L", value: money(st.totalPnl), color: st.totalPnl >= 0 ? C.profit : C.loss });
      if (opts.winRate) kpis.push({ label: "Win Rate", value: `${st.winRate.toFixed(0)}%` });
      if (opts.trades) kpis.push({ label: "Trades", value: String(st.totalTrades) });
      if (opts.rr) kpis.push({ label: "Total RR", value: `${ts.reduce((s, t) => s + t.rr, 0).toFixed(2)}R` });
      if (opts.profitFactor) kpis.push({ label: "Profit Factor", value: Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : "∞" });
      if (kpis.length) drawKpis(ctx, 120, kpis.slice(0, 5));

      if (opts.tradeList) {
        let y = 250;
        ctx.fillStyle = C.faint;
        ctx.font = "600 12px Inter, sans-serif";
        ctx.fillText("TRADES", 48, y);
        y += 14;
        for (const t of ts.slice(0, 6)) {
          ctx.fillStyle = C.card;
          ctx.strokeStyle = C.border;
          roundRect(ctx, 48, y, 1104, 48, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = C.fg;
          ctx.font = "700 16px Inter, sans-serif";
          ctx.fillText(t.pair, 66, y + 30);
          ctx.fillStyle = t.direction === "Buy" ? C.profit : C.loss;
          ctx.font = "600 13px Inter, sans-serif";
          ctx.fillText(t.direction, 190, y + 30);
          ctx.fillStyle = C.muted;
          ctx.fillText(t.session, 280, y + 30);
          ctx.fillText(fmtTime12(t.entryTime), 440, y + 30);
          ctx.textAlign = "right";
          ctx.fillStyle = t.pnl >= 0 ? C.profit : C.loss;
          ctx.font = "700 16px 'JetBrains Mono', monospace";
          ctx.fillText(money(t.pnl), 1000, y + 31);
          ctx.fillStyle = C.muted;
          ctx.font = "600 13px 'JetBrains Mono', monospace";
          ctx.fillText(`${t.rr >= 0 ? "+" : ""}${t.rr.toFixed(2)}R`, 1134, y + 30);
          ctx.textAlign = "left";
          y += 58;
        }
        if (ts.length === 0) {
          ctx.fillStyle = C.muted;
          ctx.font = "400 16px Inter, sans-serif";
          ctx.fillText("No trades on this day.", 48, y + 30);
        }
      }
      if (opts.bestTrade && st.bestTrade) {
        ctx.fillStyle = C.faint;
        ctx.font = "600 12px Inter, sans-serif";
        ctx.fillText(`BEST ${money(st.bestTrade.pnl)}   ·   WORST ${st.worstTrade ? money(st.worstTrade.pnl) : "—"}`, 48, 615);
      }
    }

    if (mode === "trade" && trade) {
      const d = new Date(trade.date + "T00:00:00");
      drawShell(ctx, trade.pair, d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }));
      // direction + result chips
      ctx.font = "600 15px Inter, sans-serif";
      const chip = (text: string, x: number, color: string) => {
        const w = ctx.measureText(text).width + 28;
        ctx.fillStyle = color + "22";
        ctx.strokeStyle = color + "66";
        roundRect(ctx, x, 130, w, 36, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.fillText(text, x + 14, 154);
        return x + w + 12;
      };
      let cx = 48;
      cx = chip(trade.direction, cx, trade.direction === "Buy" ? C.profit : C.loss);
      cx = chip(trade.result, cx, trade.result === "Take Profit" ? C.profit : trade.result === "Stop Loss" ? C.loss : C.muted);
      cx = chip(trade.session, cx, C.primary);
      if (modelName) chip(modelName, cx, C.muted);

      if (opts.pnl) {
        ctx.fillStyle = trade.pnl >= 0 ? C.profit : C.loss;
        ctx.font = "700 84px 'JetBrains Mono', monospace";
        ctx.fillText(money(trade.pnl), 48, 300);
      }
      if (opts.rr) {
        ctx.fillStyle = C.muted;
        ctx.font = "700 30px 'JetBrains Mono', monospace";
        ctx.fillText(`${trade.rr >= 0 ? "+" : ""}${trade.rr.toFixed(2)}R`, 48, 350);
        // R-multiple scale bar fills the middle
        const bx = 460, bw = 420, by = 268, min = -2, max = 4;
        ctx.fillStyle = C.faint;
        ctx.font = "600 11px Inter, sans-serif";
        ctx.fillText("R-MULTIPLE", bx, by - 18);
        ctx.fillStyle = C.card;
        ctx.strokeStyle = C.border;
        roundRect(ctx, bx, by, bw, 16, 8);
        ctx.fill();
        ctx.stroke();
        const pos = (v: number) => bx + ((Math.max(min, Math.min(max, v)) - min) / (max - min)) * bw;
        const zero = pos(0);
        const end = pos(trade.rr);
        ctx.fillStyle = trade.rr >= 0 ? C.profit : C.loss;
        roundRect(ctx, Math.min(zero, end), by + 2, Math.max(4, Math.abs(end - zero)), 12, 6);
        ctx.fill();
        ctx.fillStyle = C.fg;
        ctx.beginPath();
        ctx.arc(end, by + 8, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C.faint;
        ctx.font = "600 11px 'JetBrains Mono', monospace";
        [-2, 0, 2, 4].forEach((v) => {
          ctx.textAlign = "center";
          ctx.fillText(`${v > 0 ? "+" : ""}${v}R`, pos(v), by + 38);
        });
        ctx.textAlign = "left";
      }
      const kpis = [
        { label: "Entry", value: String(trade.entryPrice || "—") },
        { label: "Exit", value: String(trade.exitPrice || "—") },
        { label: "Risk", value: money(trade.risk, false) },
        { label: "Time", value: fmtTime12(trade.entryTime) },
      ];
      drawKpis(ctx, 400, kpis);
      // execution score strip fills the lower band
      if (opts.grade) {
        const cats = [
          ["Technical", trade.ratings.technical],
          ["Risk Mgmt", trade.ratings.risk],
          ["Psychology", trade.ratings.psychology],
          ["Rules", trade.ratings.rules],
        ] as const;
        const w = (1104 - 3 * 16) / 4;
        cats.forEach(([l, v], i) => {
          const x = 48 + i * (w + 16), y = 516;
          ctx.fillStyle = C.card;
          ctx.strokeStyle = C.border;
          roundRect(ctx, x, y, w, 76, 12);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = C.faint;
          ctx.font = "600 11px Inter, sans-serif";
          ctx.fillText(l.toUpperCase(), x + 16, y + 26);
          ctx.fillStyle = v >= 4 ? C.profit : v >= 3 ? "#d3a13c" : C.loss;
          ctx.font = "700 22px 'JetBrains Mono', monospace";
          ctx.fillText(`${v}/5`, x + 16, y + 58);
          // 5 dots
          for (let d = 0; d < 5; d++) {
            ctx.fillStyle = d < v ? (v >= 4 ? C.profit : v >= 3 ? "#d3a13c" : C.loss) : C.border;
            ctx.beginPath();
            ctx.arc(x + w - 20 - d * 16, y + 50, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      }
      if (opts.grade) {
        const score = tradeScore(trade.ratings);
        const { grade } = gradeFromScore(score);
        ctx.strokeStyle = C.primary;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(1060, 290, 74, -Math.PI / 2, -Math.PI / 2 + (score / 100) * Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = C.border;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(1060, 290, 74, -Math.PI / 2 + (score / 100) * Math.PI * 2, Math.PI * 1.5);
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.fillStyle = C.fg;
        ctx.font = "700 40px Inter, sans-serif";
        ctx.fillText(grade, 1060, 300);
        ctx.fillStyle = C.faint;
        ctx.font = "600 13px 'JetBrains Mono', monospace";
        ctx.fillText(`${score}/100`, 1060, 326);
        ctx.textAlign = "left";
      }
    }
  }, [mode, year, month, day, opts, trades, trade, modelName]);

  React.useEffect(() => {
    render();
  }, [render]);

  function download() {
    const canvas = canvasRef.current!;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `tradeedge-${mode}-${mode === "month" ? `${MONTHS[month]}-${year}` : mode === "day" ? day : trade?.pair}.png`;
    a.click();
  }

  async function copy() {
    const canvas = canvasRef.current!;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch {
        download();
      }
    });
  }

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Share summary">
      <div className="card w-full max-w-3xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold"><Share2 className="size-4 text-primary" /> Share</h2>
          <button onClick={onClose} aria-label="Close" className="grid size-7 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-surface-2"><X className="size-4" /></button>
        </div>

        {/* Mode + target pickers */}
        {!fixedTrade && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {(["month", "day"] as ShareMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={cn(
                  "cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize transition-colors",
                  mode === m ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
                )}
              >
                {m === "month" ? "Month Summary" : "Day Summary"}
              </button>
            ))}
            <span className="mx-1 h-5 w-px bg-border" />
            {mode === "month" ? (
              <>
                <select value={month} onChange={(e) => setMonth(+e.target.value)} className="num h-9 cursor-pointer rounded-lg border border-border bg-surface-2 px-2 text-xs font-semibold" aria-label="Month">
                  {MONTHS.map((m, i) => (<option key={m} value={i}>{m}</option>))}
                </select>
                <select value={year} onChange={(e) => setYear(+e.target.value)} className="num h-9 cursor-pointer rounded-lg border border-border bg-surface-2 px-2 text-xs font-semibold" aria-label="Year">
                  {Array.from({ length: 12 }, (_, i) => now.getFullYear() - 10 + i).map((y) => (<option key={y} value={y}>{y}</option>))}
                </select>
              </>
            ) : (
              <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} className="h-9 w-40 text-xs" aria-label="Date" />
            )}
          </div>
        )}

        <div className="grid gap-3 lg:grid-cols-[1fr_190px]">
          {/* Preview */}
          <div className="overflow-hidden rounded-xl border border-border bg-black">
            <canvas ref={canvasRef} width={1200} height={675} className="h-auto w-full" />
          </div>
          {/* Options */}
          <div className="rounded-xl border border-border bg-surface-2 p-3">
            <p className="label mb-2">Include</p>
            <div className="space-y-1.5">
              {OPTION_DEFS.filter((o) => o.modes.includes(mode)).map((o) => (
                <label key={o.key} className="flex cursor-pointer items-center gap-2 text-xs">
                  <span
                    onClick={() => setOpts((s) => ({ ...s, [o.key]: !s[o.key] }))}
                    className={cn("grid size-4 cursor-pointer place-items-center rounded border transition-colors", opts[o.key] ? "border-primary bg-primary text-white" : "border-border-strong")}
                  >
                    {opts[o.key] && <Check className="size-3" />}
                  </span>
                  {o.label}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-3 flex gap-2">
          <Button variant="primary" className="flex-1" onClick={download}>
            <Download className="size-4" /> Download PNG
          </Button>
          <Button variant="secondary" className="flex-1" onClick={copy}>
            {copied ? <Check className="size-4 text-profit" /> : <Copy className="size-4" />} {copied ? "Copied!" : "Copy Image"}
          </Button>
        </div>
      </div>
    </div>
  );
}
