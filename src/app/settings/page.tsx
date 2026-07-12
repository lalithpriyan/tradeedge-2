"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Check, Database, Download, Moon, Paintbrush, RefreshCcw, Sun, Trash2, Upload, User } from "lucide-react";
import { useTradeStore, useHydrated } from "@/lib/store";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button, Field, Input } from "@/components/ui/primitives";

export default function SettingsPage() {
  const hydrated = useHydrated();
  const store = useTradeStore();
  const { resolvedTheme, setTheme } = useTheme();
  const [name, setName] = React.useState(store.profile.name);
  const [balance, setBalance] = React.useState(String(store.profile.startingBalance));
  const [saved, setSaved] = React.useState(false);
  const [confirmClear, setConfirmClear] = React.useState(false);
  const [confirmReseed, setConfirmReseed] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (hydrated) {
      setName(store.profile.name);
      setBalance(String(store.profile.startingBalance));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  function exportJson() {
    const data = {
      trades: store.trades,
      models: store.models,
      ruleSections: store.ruleSections,
      rules: store.rules,
      journalNotes: store.journalNotes,
      accounts: store.accounts,
      selectedAccountId: store.selectedAccountId,
      pairs: store.pairs,
      profile: store.profile,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tradeedge-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function importJson(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result as string);
        useTradeStore.setState({
          trades: data.trades ?? [],
          models: data.models ?? [],
          ruleSections: data.ruleSections ?? [],
          rules: data.rules ?? [],
          journalNotes: data.journalNotes ?? [],
          accounts: data.accounts ?? store.accounts,
          selectedAccountId: data.selectedAccountId ?? "all",
          pairs: data.pairs ?? store.pairs,
          profile: data.profile ?? store.profile,
        });
      } catch {
        alert("Invalid backup file.");
      }
    };
    reader.readAsText(file);
  }

  if (!hydrated) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;

  return (
    <div className="mx-auto max-w-[800px]">
      <PageHeader title="Settings" subtitle="Profile, appearance, and your data." />

      <div className="space-y-4">
        {/* Profile */}
        <section className="card p-5">
          <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
            <User className="size-4 text-primary" /> Profile
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Display Name">
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Starting Balance ($)" hint="Used for equity context in future features">
              <Input type="number" value={balance} onChange={(e) => setBalance(e.target.value)} />
            </Field>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Button
              variant="primary"
              onClick={() => {
                store.setProfile({ name: name.trim() || "Trader", startingBalance: parseFloat(balance) || 0 });
                setSaved(true);
                setTimeout(() => setSaved(false), 2000);
              }}
            >
              <Check className="size-4" /> Save Profile
            </Button>
            {saved && <span className="text-sm font-medium text-profit">Saved!</span>}
          </div>
        </section>

        {/* Appearance */}
        <section className="card p-5">
          <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
            <Paintbrush className="size-4 text-pink" /> Appearance
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              { key: "dark", label: "Dark", icon: Moon, desc: "OLED-black, neon accents — built for the charts." },
              { key: "light", label: "Light", icon: Sun, desc: "Clean and bright for daytime review." },
            ].map(({ key, label, icon: Icon, desc }) => (
              <button
                key={key}
                onClick={() => setTheme(key)}
                aria-pressed={resolvedTheme === key}
                className={cn(
                  "cursor-pointer rounded-xl border p-4 text-left transition-all",
                  resolvedTheme === key ? "border-primary bg-primary-soft ring-2 ring-primary/40" : "border-border bg-surface-2 hover:border-border-strong"
                )}
              >
                <Icon className={cn("mb-2 size-5", resolvedTheme === key ? "text-primary" : "text-muted-foreground")} />
                <p className="text-sm font-semibold">{label} Mode</p>
                <p className="text-xs text-muted-foreground">{desc}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Data */}
        <section className="card p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-semibold">
            <Database className="size-4 text-cyan" /> Data Management
          </h2>
          <p className="mb-4 text-xs text-muted-foreground">
            All data lives in your browser (localStorage). Export a backup before clearing anything.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={exportJson}>
              <Download className="size-4" /> Export Backup (JSON)
            </Button>
            <Button onClick={() => fileRef.current?.click()}>
              <Upload className="size-4" /> Import Backup
            </Button>
            <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
            {confirmReseed ? (
              <span className="flex gap-2">
                <Button variant="outline" onClick={() => { store.reseedDemo(); setConfirmReseed(false); }}>
                  Confirm Reset to Demo
                </Button>
                <Button variant="ghost" onClick={() => setConfirmReseed(false)}>Cancel</Button>
              </span>
            ) : (
              <Button variant="outline" onClick={() => setConfirmReseed(true)}>
                <RefreshCcw className="size-4" /> Reset to Demo Data
              </Button>
            )}
            {confirmClear ? (
              <span className="flex gap-2">
                <Button variant="danger" onClick={() => { store.clearAll(); setConfirmClear(false); }}>
                  Confirm Clear Everything
                </Button>
                <Button variant="ghost" onClick={() => setConfirmClear(false)}>Cancel</Button>
              </span>
            ) : (
              <Button variant="danger" onClick={() => setConfirmClear(true)}>
                <Trash2 className="size-4" /> Clear All Data
              </Button>
            )}
          </div>
          <p className="mt-4 text-xs text-faint-foreground">
            {store.trades.filter((t) => !t.isDraft).length} trades · {store.accounts.length} accounts · {store.models.length} models · {store.rules.length} rules · {store.journalNotes.length} journal notes
          </p>
        </section>
      </div>
    </div>
  );
}
