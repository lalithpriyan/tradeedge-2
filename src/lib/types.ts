export type Direction = "Buy" | "Sell";
export type Session = "Asia" | "London" | "New York AM" | "New York PM";

export interface Account {
  id: string;
  name: string;
  size: number;
  currency: string; // symbol, e.g. "$"
  currencyCode: string; // e.g. "USD"
  createdAt: number;
}

export interface JournalNote {
  id: string;
  tradeId: string | null;
  category: "technical" | "risk" | "psychology";
  text: string;
  order: number;
  createdAt: number;
}

export interface RuleSection {
  id: string;
  name: string;
  order: number;
}

export const CURRENCIES: { code: string; symbol: string; country: string }[] = [
  { code: "USD", symbol: "$", country: "United States" },
  { code: "EUR", symbol: "€", country: "European Union" },
  { code: "GBP", symbol: "£", country: "United Kingdom" },
  { code: "INR", symbol: "₹", country: "India" },
  { code: "JPY", symbol: "¥", country: "Japan" },
  { code: "AUD", symbol: "A$", country: "Australia" },
  { code: "CAD", symbol: "C$", country: "Canada" },
  { code: "CHF", symbol: "Fr", country: "Switzerland" },
  { code: "CNY", symbol: "¥", country: "China" },
  { code: "SGD", symbol: "S$", country: "Singapore" },
  { code: "AED", symbol: "د.إ", country: "United Arab Emirates" },
  { code: "SAR", symbol: "﷼", country: "Saudi Arabia" },
  { code: "ZAR", symbol: "R", country: "South Africa" },
  { code: "BRL", symbol: "R$", country: "Brazil" },
  { code: "MXN", symbol: "Mex$", country: "Mexico" },
  { code: "NZD", symbol: "NZ$", country: "New Zealand" },
  { code: "SEK", symbol: "kr", country: "Sweden" },
  { code: "NOK", symbol: "kr", country: "Norway" },
  { code: "HKD", symbol: "HK$", country: "Hong Kong" },
  { code: "KRW", symbol: "₩", country: "South Korea" },
];
export type TradeResult = "Take Profit" | "Stop Loss" | "Break Even" | "Manual Close";

export interface RatingBlock {
  technical: number; // 1-5
  risk: number;
  psychology: number;
  rules: number;
  technicalNote?: string;
  riskNote?: string;
  psychologyNote?: string;
  rulesNote?: string;
}

export interface Trade {
  id: string;
  accountId: string;
  pair: string;
  pairName: string;
  direction: Direction;
  date: string; // YYYY-MM-DD
  session: Session;
  result: TradeResult;
  rr: number; // realized RR, negative for losses
  risk: number; // $ risked
  pnl: number; // $ result
  entryPrice: number;
  exitPrice: number;
  entryTime: string; // "08:30"
  exitTime: string; // "09:45"
  modelId: string | null;
  ratings: RatingBlock;
  screenshots: string[]; // data URLs
  mistakes: string[]; // tags like "Early Exit"
  isDraft?: boolean;
  createdAt: number;
}

export interface TradingModel {
  id: string;
  name: string;
  category: string;
  description: string; // plain-text summary (used in lists)
  descriptionHtml?: string; // rich-text explanation
  checklist: string[];
  checklistHtml?: string; // rich-text checklist
  images?: string[]; // custom chart images (up to 20)
  starred: boolean;
  createdAt: number;
}

export interface Rule {
  id: string;
  sectionId: string;
  text: string;
  order: number;
  checked: boolean;
  createdAt: number;
}

export interface Profile {
  name: string;
  plan: string;
  startingBalance: number;
}

export const PAIRS: { symbol: string; name: string }[] = [
  { symbol: "XAUUSD", name: "Gold / U.S. Dollar" },
  { symbol: "EURUSD", name: "Euro / U.S. Dollar" },
  { symbol: "GBPUSD", name: "British Pound / U.S. Dollar" },
  { symbol: "NAS100", name: "Nasdaq 100 Index" },
  { symbol: "US30", name: "Dow Jones 30 Index" },
  { symbol: "USDJPY", name: "U.S. Dollar / Japanese Yen" },
  { symbol: "BTCUSD", name: "Bitcoin / U.S. Dollar" },
];

export const SESSIONS: Session[] = ["Asia", "London", "New York AM", "New York PM"];
export const RESULTS: TradeResult[] = ["Take Profit", "Stop Loss", "Break Even", "Manual Close"];

export const MISTAKE_TAGS = [
  "Overtrading",
  "Early Exit",
  "Revenge Trading",
  "Early Entry",
  "No Stop Loss",
  "Oversized Position",
  "FOMO Entry",
  "Moved Stop Loss",
];

export function gradeFromScore(score: number): { grade: string; label: string } {
  if (score >= 95) return { grade: "A+", label: "Elite Trade" };
  if (score >= 85) return { grade: "A", label: "Excellent Trade" };
  if (score >= 75) return { grade: "A-", label: "Good Trade" };
  if (score >= 65) return { grade: "B", label: "Solid Trade" };
  if (score >= 50) return { grade: "C", label: "Average Trade" };
  if (score >= 35) return { grade: "D", label: "Poor Trade" };
  return { grade: "F", label: "Review Needed" };
}

export function tradeScore(r: RatingBlock): number {
  return Math.round(((r.technical + r.risk + r.psychology + r.rules) / 20) * 100);
}

export function tradeDurationMin(t: { entryTime: string; exitTime: string }): number {
  const [eh, em] = t.entryTime.split(":").map(Number);
  const [xh, xm] = t.exitTime.split(":").map(Number);
  let d = xh * 60 + xm - (eh * 60 + em);
  if (d < 0) d += 24 * 60;
  return d;
}

export function fmtDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function fmtTime12(t: string): string {
  const [h, m] = t.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${String(hh).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
}
