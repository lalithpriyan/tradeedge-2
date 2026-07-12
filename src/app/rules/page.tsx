"use client";

import * as React from "react";
import { Check, ChevronDown, ChevronUp, FolderPlus, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { useTradeStore, useHydrated } from "@/lib/store";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button, Field, Input, Select } from "@/components/ui/primitives";

export default function RulesPage() {
  const hydrated = useHydrated();
  const { ruleSections, rules, addSection, renameSection, deleteSection, addRules, updateRule, deleteRule, moveRule, resetChecks } = useTradeStore();
  const [sectionDialog, setSectionDialog] = React.useState(false);
  const [ruleDialog, setRuleDialog] = React.useState(false);
  const [renameTarget, setRenameTarget] = React.useState<string | null>(null);
  const [renameVal, setRenameVal] = React.useState("");
  const [confirmDeleteSec, setConfirmDeleteSec] = React.useState<string | null>(null);
  const [editRule, setEditRule] = React.useState<string | null>(null);
  const [editVal, setEditVal] = React.useState("");
  const [movedId, setMovedId] = React.useState<string | null>(null);

  function animateMove(id: string, dir: -1 | 1) {
    moveRule(id, dir);
    setMovedId(id);
    setTimeout(() => setMovedId(null), 500);
  }

  const sections = [...ruleSections].sort((a, b) => a.order - b.order);
  const checkedCount = rules.filter((r) => r.checked).length;

  if (!hydrated) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;

  return (
    <div className="mx-auto max-w-[860px]">
      <PageHeader
        title="Rule Sheet"
        subtitle={`Your trading constitution — ${checkedCount}/${rules.length} honoured today.`}
        actions={
          <div className="flex gap-2">
            <Button variant="ghost" onClick={resetChecks} title="Uncheck all rules">
              <RotateCcw className="size-4" /> Reset
            </Button>
            <Button variant="secondary" onClick={() => setSectionDialog(true)}>
              <FolderPlus className="size-4" /> Add Section
            </Button>
            <Button variant="primary" onClick={() => setRuleDialog(true)} disabled={sections.length === 0}>
              <Plus className="size-4" /> Add Rule
            </Button>
          </div>
        }
      />

      {sections.length === 0 ? (
        <div className="card p-12 text-center">
          <p className="mb-1 text-sm font-medium text-muted-foreground">No sections yet</p>
          <p className="mb-4 text-xs text-faint-foreground">Create a section (e.g. “Risk Management”), then add your rules to it.</p>
          <Button variant="primary" size="sm" onClick={() => setSectionDialog(true)}>
            <FolderPlus className="size-4" /> Create First Section
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {sections.map((sec, si) => {
            const secRules = rules.filter((r) => r.sectionId === sec.id).sort((a, b) => a.order - b.order);
            const done = secRules.filter((r) => r.checked).length;
            return (
              <section key={sec.id} className="card card-hover p-5">
                <div className="group mb-2.5 flex items-center gap-2">
                  <span className="num grid size-6 shrink-0 place-items-center rounded-md bg-primary-soft text-[11px] font-bold text-primary">{si + 1}</span>
                  {renameTarget === sec.id ? (
                    <span className="flex flex-1 items-center gap-1.5">
                      <Input value={renameVal} onChange={(e) => setRenameVal(e.target.value)} className="h-8 text-sm" autoFocus />
                      <Button size="sm" variant="primary" onClick={() => { renameSection(sec.id, renameVal.trim() || sec.name); setRenameTarget(null); }}>
                        <Check className="size-3.5" />
                      </Button>
                    </span>
                  ) : (
                    <>
                      <h2 className="flex-1 text-sm font-semibold">{sec.name}</h2>
                      <span className="num text-[11px] text-faint-foreground">{done}/{secRules.length}</span>
                      <span className="hidden gap-1 group-hover:flex">
                        <button onClick={() => { setRenameTarget(sec.id); setRenameVal(sec.name); }} aria-label="Rename section" className="grid size-6 cursor-pointer place-items-center rounded-md text-faint-foreground hover:text-primary">
                          <Pencil className="size-3" />
                        </button>
                        {confirmDeleteSec === sec.id ? (
                          <button onClick={() => { deleteSection(sec.id); setConfirmDeleteSec(null); }} className="cursor-pointer rounded-md bg-loss-soft px-1.5 text-[10px] font-semibold text-loss">
                            Sure?
                          </button>
                        ) : (
                          <button onClick={() => setConfirmDeleteSec(sec.id)} aria-label="Delete section" className="grid size-6 cursor-pointer place-items-center rounded-md text-faint-foreground hover:text-loss">
                            <Trash2 className="size-3" />
                          </button>
                        )}
                      </span>
                    </>
                  )}
                </div>

                <ul className="space-y-1.5">
                  {secRules.map((r, ri) => (
                    <li key={r.id} className="group/rule flex items-center gap-2">
                      <button
                        onClick={() => updateRule(r.id, { checked: !r.checked })}
                        className={cn(
                          "flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-all duration-200",
                          r.checked ? "border-profit/30 bg-profit-soft" : "border-border bg-surface-2 hover:border-border-strong",
                          movedId === r.id && "rule-moved border-primary/50"
                        )}
                      >
                        <span className={cn("grid size-[18px] shrink-0 place-items-center rounded border transition-colors", r.checked ? "border-profit bg-profit text-white" : "border-border-strong")}>
                          {r.checked && <Check className="size-3" />}
                        </span>
                        {editRule === r.id ? (
                          <Input
                            value={editVal}
                            onChange={(e) => setEditVal(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") { updateRule(r.id, { text: editVal.trim() || r.text }); setEditRule(null); }
                              if (e.key === "Escape") setEditRule(null);
                            }}
                            className="h-7 flex-1 text-xs"
                            autoFocus
                          />
                        ) : (
                          <span className="min-w-0 flex-1 text-[13px] leading-snug">{r.text}</span>
                        )}
                      </button>
                      <span className="flex shrink-0 flex-col gap-0.5 opacity-0 transition-opacity group-hover/rule:opacity-100">
                        <button onClick={() => animateMove(r.id, -1)} disabled={ri === 0} aria-label="Move rule up" className="grid size-5 cursor-pointer place-items-center rounded text-faint-foreground hover:text-primary disabled:opacity-30">
                          <ChevronUp className="size-3.5" />
                        </button>
                        <button onClick={() => animateMove(r.id, 1)} disabled={ri === secRules.length - 1} aria-label="Move rule down" className="grid size-5 cursor-pointer place-items-center rounded text-faint-foreground hover:text-primary disabled:opacity-30">
                          <ChevronDown className="size-3.5" />
                        </button>
                      </span>
                      <span className="flex shrink-0 flex-col gap-0.5 opacity-0 transition-opacity group-hover/rule:opacity-100">
                        <button onClick={() => { setEditRule(r.id); setEditVal(r.text); }} aria-label="Edit rule" className="grid size-5 cursor-pointer place-items-center rounded text-faint-foreground hover:text-primary">
                          <Pencil className="size-3" />
                        </button>
                        <button onClick={() => deleteRule(r.id)} aria-label="Delete rule" className="grid size-5 cursor-pointer place-items-center rounded text-faint-foreground hover:text-loss">
                          <Trash2 className="size-3" />
                        </button>
                      </span>
                    </li>
                  ))}
                  {secRules.length === 0 && <li className="py-2 text-center text-xs text-faint-foreground">No rules yet — use “+ Add Rule”.</li>}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {sectionDialog && (
        <SectionDialog
          count={sections.length}
          onClose={() => setSectionDialog(false)}
          onSave={(name, pos) => { addSection(name, pos); setSectionDialog(false); }}
        />
      )}
      {ruleDialog && (
        <RuleDialog
          sections={sections}
          onClose={() => setRuleDialog(false)}
          onSave={(sectionId, texts) => { addRules(sectionId, texts); setRuleDialog(false); }}
        />
      )}
    </div>
  );
}

function SectionDialog({ count, onClose, onSave }: { count: number; onClose: () => void; onSave: (name: string, pos: number) => void }) {
  const [name, setName] = React.useState("");
  const [pos, setPos] = React.useState(count);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Add section">
      <div className="card w-full max-w-sm p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">New Section</h3>
          <button onClick={onClose} aria-label="Close" className="grid size-7 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-surface-2"><X className="size-4" /></button>
        </div>
        <div className="space-y-3">
          <Field label="Section Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Entry Criteria" autoFocus />
          </Field>
          <Field label="Position">
            <Select value={pos} onChange={(e) => setPos(+e.target.value)}>
              {Array.from({ length: count + 1 }, (_, i) => (
                <option key={i} value={i}>{i + 1}{i === count ? " (last)" : ""}</option>
              ))}
            </Select>
          </Field>
          <div className="flex gap-2 pt-1">
            <Button variant="secondary" size="sm" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button variant="primary" size="sm" className="flex-1" disabled={!name.trim()} onClick={() => onSave(name.trim(), pos)}>
              <Check className="size-3.5" /> Create
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function RuleDialog({
  sections,
  onClose,
  onSave,
}: {
  sections: { id: string; name: string }[];
  onClose: () => void;
  onSave: (sectionId: string, texts: string[]) => void;
}) {
  const [texts, setTexts] = React.useState<string[]>([""]);
  const [sectionId, setSectionId] = React.useState(sections[0]?.id ?? "");
  const valid = texts.some((t) => t.trim());
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Add rules">
      <div className="card w-full max-w-md p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Add Rules</h3>
          <button onClick={onClose} aria-label="Close" className="grid size-7 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-surface-2"><X className="size-4" /></button>
        </div>
        <div className="space-y-2">
          {texts.map((t, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <Input
                value={t}
                onChange={(e) => setTexts((arr) => arr.map((x, j) => (j === i ? e.target.value : x)))}
                placeholder={`Rule ${i + 1}`}
                autoFocus={i === texts.length - 1}
              />
              {texts.length > 1 && (
                <button onClick={() => setTexts((arr) => arr.filter((_, j) => j !== i))} aria-label={`Remove rule ${i + 1}`} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-faint-foreground hover:text-loss">
                  <X className="size-4" />
                </button>
              )}
            </div>
          ))}
          <button onClick={() => setTexts((arr) => [...arr, ""])} className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-primary hover:underline">
            <Plus className="size-3.5" /> Add another rule
          </button>
          <Field label="Section" className="pt-1">
            <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </Select>
          </Field>
          <div className="flex gap-2 pt-1">
            <Button variant="secondary" size="sm" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button variant="primary" size="sm" className="flex-1" disabled={!valid || !sectionId} onClick={() => onSave(sectionId, texts.map((t) => t.trim()).filter(Boolean))}>
              <Check className="size-3.5" /> Add {texts.filter((t) => t.trim()).length || ""} Rule{texts.filter((t) => t.trim()).length !== 1 ? "s" : ""}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
