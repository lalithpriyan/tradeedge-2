"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  Account,
  JournalNote,
  Profile,
  Rule,
  RuleSection,
  Trade,
  TradingModel,
  PAIRS,
} from "./types";
import {
  SEED_ACCOUNTS,
  SEED_MODELS,
  SEED_RULES,
  SEED_SECTIONS,
  generateSeedTrades,
  generateSeedJournalNotes,
} from "./seed";
import { setCurrencySymbol } from "./utils";
import { TradingDatabase, DbRecord, DbField, DbView, seedDatabase } from "./datahub";

interface TradeStore {
  trades: Trade[];
  models: TradingModel[];
  ruleSections: RuleSection[];
  rules: Rule[];
  journalNotes: JournalNote[];
  accounts: Account[];
  selectedAccountId: string; // "all" or account id
  pairs: { symbol: string; name: string }[];
  databases: TradingDatabase[];
  profile: Profile;
  seeded: boolean;

  addTrade: (t: Trade) => void;
  updateTrade: (id: string, patch: Partial<Trade>) => void;
  deleteTrade: (id: string) => void;

  addModel: (m: TradingModel) => void;
  updateModel: (id: string, patch: Partial<TradingModel>) => void;
  deleteModel: (id: string) => void;

  addSection: (name: string, position: number) => void;
  renameSection: (id: string, name: string) => void;
  deleteSection: (id: string) => void;
  addRules: (sectionId: string, texts: string[]) => void;
  updateRule: (id: string, patch: Partial<Rule>) => void;
  deleteRule: (id: string) => void;
  moveRule: (id: string, dir: -1 | 1) => void;
  resetChecks: () => void;

  addNote: (n: JournalNote) => void;
  updateNote: (id: string, patch: Partial<JournalNote>) => void;
  deleteNote: (id: string) => void;
  reorderNotes: (category: JournalNote["category"], orderedIds: string[]) => void;

  addAccount: (a: Account) => void;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  deleteAccount: (id: string) => void;
  selectAccount: (id: string) => void;

  addPair: (symbol: string, name?: string) => void;
  updatePair: (symbol: string, name: string) => void;
  removePair: (symbol: string) => void;

  addDatabase: (d: TradingDatabase) => void;
  updateDatabase: (id: string, patch: Partial<TradingDatabase>) => void;
  deleteDatabase: (id: string) => void;
  addDbRecord: (dbId: string, r: DbRecord) => void;
  updateDbRecord: (dbId: string, recId: string, values: Record<string, unknown>) => void;
  deleteDbRecords: (dbId: string, recIds: string[]) => void;
  duplicateDbRecords: (dbId: string, recIds: string[]) => void;
  addDbField: (dbId: string, f: DbField) => void;
  updateDbField: (dbId: string, fieldId: string, patch: Partial<DbField>) => void;
  deleteDbField: (dbId: string, fieldId: string) => void;
  saveDbView: (dbId: string, v: DbView) => void;
  deleteDbView: (dbId: string, viewId: string) => void;

  setProfile: (p: Partial<Profile>) => void;
  clearAll: () => void;
  reseedDemo: () => void;
}

function buildSeed() {
  const trades = generateSeedTrades();
  return {
    trades,
    models: SEED_MODELS,
    ruleSections: SEED_SECTIONS,
    rules: SEED_RULES,
    journalNotes: generateSeedJournalNotes(trades),
    accounts: SEED_ACCOUNTS,
    selectedAccountId: "acc-main",
    pairs: PAIRS,
    databases: [seedDatabase()],
    seeded: true,
  };
}

function patchDb(s: { databases: TradingDatabase[] }, id: string, fn: (d: TradingDatabase) => TradingDatabase) {
  return { databases: s.databases.map((d) => (d.id === id ? fn(d) : d)) };
}

export const useTradeStore = create<TradeStore>()(
  persist(
    (set) => ({
      ...buildSeed(),
      profile: { name: "Alex Trader", plan: "Pro Plan", startingBalance: 10000 },

      addTrade: (t) => set((s) => ({ trades: [...s.trades, t] })),
      updateTrade: (id, patch) =>
        set((s) => ({ trades: s.trades.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
      deleteTrade: (id) =>
        set((s) => ({
          trades: s.trades.filter((t) => t.id !== id),
          journalNotes: s.journalNotes.filter((n) => n.tradeId !== id),
        })),

      addModel: (m) => set((s) => ({ models: [...s.models, m] })),
      updateModel: (id, patch) =>
        set((s) => ({ models: s.models.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
      deleteModel: (id) =>
        set((s) => ({
          models: s.models.filter((m) => m.id !== id),
          trades: s.trades.map((t) => (t.modelId === id ? { ...t, modelId: null } : t)),
        })),

      addSection: (name, position) =>
        set((s) => {
          const sections = [...s.ruleSections].sort((a, b) => a.order - b.order);
          sections.splice(position, 0, { id: uid("sec"), name, order: 0 });
          return { ruleSections: sections.map((x, i) => ({ ...x, order: i })) };
        }),
      renameSection: (id, name) =>
        set((s) => ({ ruleSections: s.ruleSections.map((x) => (x.id === id ? { ...x, name } : x)) })),
      deleteSection: (id) =>
        set((s) => ({
          ruleSections: s.ruleSections.filter((x) => x.id !== id),
          rules: s.rules.filter((r) => r.sectionId !== id),
        })),
      addRules: (sectionId, texts) =>
        set((s) => {
          const base = s.rules.filter((r) => r.sectionId === sectionId).length;
          const now = Date.now();
          return {
            rules: [
              ...s.rules,
              ...texts.map((text, i) => ({
                id: uid("r"),
                sectionId,
                text,
                order: base + i,
                checked: false,
                createdAt: now + i,
              })),
            ],
          };
        }),
      updateRule: (id, patch) =>
        set((s) => ({ rules: s.rules.map((r) => (r.id === id ? { ...r, ...patch } : r)) })),
      deleteRule: (id) => set((s) => ({ rules: s.rules.filter((r) => r.id !== id) })),
      moveRule: (id, dir) =>
        set((s) => {
          const rule = s.rules.find((r) => r.id === id);
          if (!rule) return s;
          const siblings = s.rules
            .filter((r) => r.sectionId === rule.sectionId)
            .sort((a, b) => a.order - b.order);
          const idx = siblings.findIndex((r) => r.id === id);
          const j = idx + dir;
          if (j < 0 || j >= siblings.length) return s;
          [siblings[idx], siblings[j]] = [siblings[j], siblings[idx]];
          const orderMap = new Map(siblings.map((r, i) => [r.id, i]));
          return {
            rules: s.rules.map((r) => (orderMap.has(r.id) ? { ...r, order: orderMap.get(r.id)! } : r)),
          };
        }),
      resetChecks: () => set((s) => ({ rules: s.rules.map((r) => ({ ...r, checked: false })) })),

      addNote: (n) => set((s) => ({ journalNotes: [...s.journalNotes, n] })),
      updateNote: (id, patch) =>
        set((s) => ({ journalNotes: s.journalNotes.map((n) => (n.id === id ? { ...n, ...patch } : n)) })),
      deleteNote: (id) => set((s) => ({ journalNotes: s.journalNotes.filter((n) => n.id !== id) })),
      reorderNotes: (category, orderedIds) =>
        set((s) => {
          const orderMap = new Map(orderedIds.map((id, i) => [id, i]));
          return {
            journalNotes: s.journalNotes.map((n) =>
              n.category === category && orderMap.has(n.id) ? { ...n, order: orderMap.get(n.id)! } : n
            ),
          };
        }),

      addAccount: (a) => set((s) => ({ accounts: [...s.accounts, a], selectedAccountId: a.id })),
      updateAccount: (id, patch) =>
        set((s) => ({ accounts: s.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)) })),
      deleteAccount: (id) =>
        set((s) => ({
          accounts: s.accounts.filter((a) => a.id !== id),
          trades: s.trades.filter((t) => t.accountId !== id),
          selectedAccountId: s.selectedAccountId === id ? "all" : s.selectedAccountId,
        })),
      selectAccount: (id) => set({ selectedAccountId: id }),

      addPair: (symbol, name = "") =>
        set((s) =>
          s.pairs.some((p) => p.symbol === symbol)
            ? s
            : { pairs: [...s.pairs, { symbol: symbol.toUpperCase(), name }] }
        ),
      updatePair: (symbol, name) =>
        set((s) => ({ pairs: s.pairs.map((p) => (p.symbol === symbol ? { ...p, name } : p)) })),
      removePair: (symbol) => set((s) => ({ pairs: s.pairs.filter((p) => p.symbol !== symbol) })),

      addDatabase: (d) => set((s) => ({ databases: [...s.databases, d] })),
      updateDatabase: (id, patch) => set((s) => patchDb(s, id, (d) => ({ ...d, ...patch }))),
      deleteDatabase: (id) => set((s) => ({ databases: s.databases.filter((d) => d.id !== id) })),
      addDbRecord: (dbId, r) => set((s) => patchDb(s, dbId, (d) => ({ ...d, records: [...d.records, r] }))),
      updateDbRecord: (dbId, recId, values) =>
        set((s) => patchDb(s, dbId, (d) => ({
          ...d,
          records: d.records.map((r) => (r.id === recId ? { ...r, values: { ...r.values, ...values }, updatedAt: Date.now() } : r)),
        }))),
      deleteDbRecords: (dbId, recIds) =>
        set((s) => patchDb(s, dbId, (d) => ({ ...d, records: d.records.filter((r) => !recIds.includes(r.id)) }))),
      duplicateDbRecords: (dbId, recIds) =>
        set((s) => patchDb(s, dbId, (d) => ({
          ...d,
          records: [
            ...d.records,
            ...d.records.filter((r) => recIds.includes(r.id)).map((r) => ({ ...r, id: uid("r"), createdAt: Date.now(), updatedAt: Date.now() })),
          ],
        }))),
      addDbField: (dbId, f) => set((s) => patchDb(s, dbId, (d) => ({ ...d, fields: [...d.fields, f] }))),
      updateDbField: (dbId, fieldId, patch) =>
        set((s) => patchDb(s, dbId, (d) => ({ ...d, fields: d.fields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f)) }))),
      deleteDbField: (dbId, fieldId) =>
        set((s) => patchDb(s, dbId, (d) => ({ ...d, fields: d.fields.filter((f) => f.id !== fieldId) }))),
      saveDbView: (dbId, v) =>
        set((s) => patchDb(s, dbId, (d) => ({
          ...d,
          views: d.views.some((x) => x.id === v.id) ? d.views.map((x) => (x.id === v.id ? v : x)) : [...d.views, v],
        }))),
      deleteDbView: (dbId, viewId) =>
        set((s) => patchDb(s, dbId, (d) => ({ ...d, views: d.views.filter((x) => x.id !== viewId) }))),

      setProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
      clearAll: () =>
        set({
          trades: [],
          models: [],
          ruleSections: [],
          rules: [],
          journalNotes: [],
          accounts: [{ id: "acc-1", name: "Main", size: 10000, currency: "$", currencyCode: "USD", createdAt: Date.now() }],
          selectedAccountId: "acc-1",
          pairs: PAIRS,
          databases: [],
          seeded: false,
        }),
      reseedDemo: () => set(buildSeed()),
    }),
    {
      name: "tradeedge-store-v3",
      storage: createJSONStorage(() => localStorage),
    }
  )
);

/** Gate rendering until the persisted store has rehydrated to avoid SSR/client mismatch. */
import { useEffect, useState } from "react";
export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
    // Force an initial write so the seeded demo data is persisted even before the first user edit.
    useTradeStore.setState({});
  }, []);
  return hydrated;
}

/** Trades scoped to the selected account. */
export function useActiveTrades(): Trade[] {
  const trades = useTradeStore((s) => s.trades);
  const sel = useTradeStore((s) => s.selectedAccountId);
  return sel === "all" ? trades : trades.filter((t) => (t.accountId ?? "acc-main") === sel);
}

/** Active account (null when "all"), plus keeps the global currency symbol in sync. */
export function useActiveAccount(): Account | null {
  const accounts = useTradeStore((s) => s.accounts);
  const sel = useTradeStore((s) => s.selectedAccountId);
  const acc = sel === "all" ? null : accounts.find((a) => a.id === sel) ?? null;
  setCurrencySymbol(acc?.currency ?? accounts[0]?.currency ?? "$");
  return acc;
}

export function uid(prefix = "t") {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
