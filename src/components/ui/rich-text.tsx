"use client";

import * as React from "react";
import { Bold, Underline, List, ListOrdered, CheckSquare, RemoveFormatting } from "lucide-react";
import { cn } from "@/lib/utils";

/** Minimal rich-text editor: bold, underline, bullets, numbers, checklist. Stores HTML. */
export function RichTextEditor({
  value,
  onChange,
  placeholder,
  minHeight = 96,
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [empty, setEmpty] = React.useState(!value);

  React.useEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) {
      ref.current.innerHTML = value || "";
      setEmpty(!value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function exec(cmd: string, arg?: string) {
    ref.current?.focus();
    document.execCommand(cmd, false, arg);
    emit();
  }

  function insertChecklist() {
    ref.current?.focus();
    document.execCommand("insertHTML", false, `<div>☐&nbsp;</div>`);
    emit();
  }

  function emit() {
    if (!ref.current) return;
    const html = ref.current.innerHTML;
    setEmpty(!ref.current.textContent?.trim());
    onChange(html === "<br>" ? "" : html);
  }

  const btn = "grid size-7 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface hover:text-foreground";

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface-2 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/20">
      <div className="flex items-center gap-0.5 border-b border-border bg-surface-2 px-1.5 py-1">
        <button type="button" onClick={() => exec("bold")} className={btn} aria-label="Bold" title="Bold"><Bold className="size-3.5" /></button>
        <button type="button" onClick={() => exec("underline")} className={btn} aria-label="Underline" title="Underline"><Underline className="size-3.5" /></button>
        <span className="mx-1 h-4 w-px bg-border" />
        <button type="button" onClick={() => exec("insertUnorderedList")} className={btn} aria-label="Bulleted list" title="Bulleted list"><List className="size-3.5" /></button>
        <button type="button" onClick={() => exec("insertOrderedList")} className={btn} aria-label="Numbered list" title="Numbered list"><ListOrdered className="size-3.5" /></button>
        <button type="button" onClick={insertChecklist} className={btn} aria-label="Checklist item" title="Checklist item"><CheckSquare className="size-3.5" /></button>
        <span className="mx-1 h-4 w-px bg-border" />
        <button type="button" onClick={() => exec("removeFormat")} className={btn} aria-label="Clear formatting" title="Clear formatting"><RemoveFormatting className="size-3.5" /></button>
      </div>
      <div className="relative">
        {empty && placeholder && (
          <span className="pointer-events-none absolute left-3 top-2.5 text-sm text-faint-foreground">{placeholder}</span>
        )}
        <div
          ref={ref}
          contentEditable
          role="textbox"
          aria-multiline="true"
          onInput={emit}
          className={cn(
            "prose-sm w-full px-3 py-2.5 text-sm text-foreground outline-none",
            "[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_b]:font-semibold [&_strong]:font-semibold"
          )}
          style={{ minHeight }}
        />
      </div>
    </div>
  );
}

export function RichTextView({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={cn(
        "text-[13px] leading-relaxed text-muted-foreground [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_b]:font-semibold [&_strong]:font-semibold [&_u]:underline",
        className
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
