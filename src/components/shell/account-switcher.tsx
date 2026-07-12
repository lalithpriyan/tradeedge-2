"use client";

import * as React from "react";
import { Check, ChevronDown, Landmark, Plus, Search, Trash2, X } from "lucide-react";
import { useTradeStore, uid } from "@/lib/store";
import { CURRENCIES } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button, Field, Input } from "@/components/ui/primitives";

export function AccountSwitcher() {
  const { accounts, selectedAccountId, selectAccount, addAccount, deleteAccount } = useTradeStore();
  const [open, setOpen] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const selected = selectedAccountId === "all" ? null : accounts.find((a) => a.id === selectedAccountId);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-medium transition-colors hover:border-border-strong"
      >
        <Landmark className="size-4 text-primary" />
        {selected ? (
          <>
            {selected.name}
            <span className="num text-xs text-faint-foreground">
              {selected.currency}
              {selected.size >= 1000 ? `${Math.round(selected.size / 1000)}K` : selected.size}
            </span>
          </>
        ) : (
          "All Accounts"
        )}
        <ChevronDown className="size-3.5 text-faint-foreground" />
      </button>

      {open && (
        <div className="card absolute right-0 top-11 z-40 w-64 p-1.5 shadow-xl" role="listbox">
          <button
            onClick={() => { selectAccount("all"); setOpen(false); }}
            className={cn(
              "flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] transition-colors hover:bg-surface-2",
              selectedAccountId === "all" && "bg-surface-2 font-semibold"
            )}
          >
            All Accounts
            {selectedAccountId === "all" && <Check className="ml-auto size-3.5 text-primary" />}
          </button>
          {accounts.map((a) => (
            <div key={a.id} className="group flex items-center">
              <button
                onClick={() => { selectAccount(a.id); setOpen(false); }}
                className={cn(
                  "flex flex-1 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] transition-colors hover:bg-surface-2",
                  selectedAccountId === a.id && "bg-surface-2 font-semibold"
                )}
              >
                {a.name}
                <span className="num text-xs text-faint-foreground">
                  {a.currency}
                  {a.size >= 1000 ? `${Math.round(a.size / 1000)}K` : a.size}
                </span>
                {selectedAccountId === a.id && <Check className="ml-auto size-3.5 text-primary" />}
              </button>
              {accounts.length > 1 && (
                <button
                  onClick={() => deleteAccount(a.id)}
                  aria-label={`Delete account ${a.name}`}
                  className="mr-1 hidden cursor-pointer rounded p-1 text-faint-foreground hover:text-loss group-hover:block"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          ))}
          <div className="mt-1 border-t border-border pt-1">
            <button
              onClick={() => { setAdding(true); setOpen(false); }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium text-primary transition-colors hover:bg-primary-soft"
            >
              <Plus className="size-3.5" /> Add New Account
            </button>
          </div>
        </div>
      )}

      {adding && <AddAccountDialog onClose={() => setAdding(false)} onSave={(a) => { addAccount(a); setAdding(false); }} />}
    </div>
  );
}

function AddAccountDialog({ onClose, onSave }: { onClose: () => void; onSave: (a: import("@/lib/types").Account) => void }) {
  const [name, setName] = React.useState("");
  const [size, setSize] = React.useState("");
  const [currency, setCurrency] = React.useState(CURRENCIES[0]);
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [err, setErr] = React.useState("");

  const filtered = CURRENCIES.filter(
    (c) => c.country.toLowerCase().includes(q.toLowerCase()) || c.code.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Add account">
      <div className="card w-full max-w-sm p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Add New Account</h2>
          <button onClick={onClose} aria-label="Close" className="grid size-7 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-surface-2">
            <X className="size-4" />
          </button>
        </div>
        <div className="space-y-3.5">
          <Field label="Account Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Lalith" autoFocus />
          </Field>
          <Field label="Account Size">
            <div className="flex gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setPickerOpen((o) => !o)}
                  aria-label="Choose currency"
                  className="num flex h-10 w-16 cursor-pointer items-center justify-center gap-1 rounded-xl border border-border bg-surface-2 text-sm font-semibold transition-colors hover:border-border-strong"
                >
                  {currency.symbol}
                  <ChevronDown className="size-3 text-faint-foreground" />
                </button>
                {pickerOpen && (
                  <div className="card absolute left-0 top-11 z-10 w-60 p-1.5 shadow-xl">
                    <div className="relative mb-1.5">
                      <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint-foreground" />
                      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search country…" className="h-8 pl-8 text-xs" />
                    </div>
                    <ul className="max-h-48 overflow-y-auto">
                      {filtered.map((c) => (
                        <li key={c.code}>
                          <button
                            onClick={() => { setCurrency(c); setPickerOpen(false); }}
                            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-surface-2"
                          >
                            <span className="num w-8 font-semibold">{c.symbol}</span>
                            <span className="flex-1 text-left text-muted-foreground">{c.country}</span>
                            <span className="text-faint-foreground">{c.code}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <Input type="number" min="0" value={size} onChange={(e) => setSize(e.target.value)} placeholder="50000" className="flex-1" />
            </div>
          </Field>
          {err && <p role="alert" className="text-xs font-medium text-loss">{err}</p>}
          <div className="flex gap-2 pt-1">
            <Button variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button
              variant="primary"
              className="flex-1"
              onClick={() => {
                if (!name.trim()) return setErr("Account name is required.");
                const s = parseFloat(size);
                if (!s || s <= 0) return setErr("Enter a valid account size.");
                onSave({ id: uid("acc"), name: name.trim(), size: s, currency: currency.symbol, currencyCode: currency.code, createdAt: Date.now() });
              }}
            >
              <Check className="size-4" /> Create
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
