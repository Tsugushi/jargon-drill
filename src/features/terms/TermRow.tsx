"use client";

import { useState } from "react";
import type { Term } from "@/data";
import { TermExplanation } from "./TermExplanation";

/** 押すと解説を展開する1行（結果の振り返り・見直し・用語一覧で共用） */
export function TermRow({
  term,
  defaultOpen = false,
  prefix,
  suffix,
  anchor = false,
}: {
  term: Term;
  defaultOpen?: boolean;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  anchor?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = `term-panel-${term.id}`;
  return (
    <li id={anchor ? term.id : undefined} className="scroll-mt-20 border-b border-zinc-200 dark:border-zinc-800">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-12 w-full items-center gap-3 py-2 text-left"
      >
        {prefix}
        <span className="font-semibold" lang="en">
          {term.term}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm text-zinc-600 dark:text-zinc-400">{term.meaningJa}</span>
        {suffix}
        <span aria-hidden="true" className={`text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`}>
          ▾
        </span>
      </button>
      {open ? (
        <div id={panelId} className="pb-4">
          <TermExplanation term={term} showHeader />
        </div>
      ) : null}
    </li>
  );
}
