"use client";

import { useState } from "react";
import type { QuizTerm, Term } from "@/data/types";
import { DifficultyLabel } from "@/components/ui/DifficultyLabel";
import { TermExplanation, type SynonymLink } from "./TermExplanation";

/** 押すと解説を展開する1行（結果の振り返り・見直し・用語一覧で共用） */
export function TermRow({
  term,
  defaultOpen = false,
  prefix,
  suffix,
  anchor = false,
  synonymLinks,
  showDifficulty = false,
  detailError,
}: {
  /** QuizTerm のときは解説が読み込み中（クイズの振り返り。ADR 0007 の改訂） */
  term: Term | QuizTerm;
  detailError?: boolean;
  defaultOpen?: boolean;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  anchor?: boolean;
  synonymLinks?: SynonymLink[];
  /** 用語一覧の行だけに難易度ラベルを出す（screens.md S-6） */
  showDifficulty?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = `term-panel-${term.id}`;
  return (
    <li id={anchor ? term.id : undefined} className="scroll-mt-20 border-b-2 border-line last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-13 w-full items-center gap-3 py-2 text-left"
      >
        {prefix}
        <span className="font-bold" lang="en">
          {term.term}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm text-muted">{term.meaningJa}</span>
        {showDifficulty ? <DifficultyLabel level={term.difficulty} /> : null}
        {suffix}
        <span aria-hidden="true" className={`text-muted transition-transform ${open ? "rotate-180" : ""}`}>
          ▾
        </span>
      </button>
      {open ? (
        <div id={panelId} className="pb-4">
          <TermExplanation term={term} showHeader synonymLinks={synonymLinks} detailError={detailError} />
        </div>
      ) : null}
    </li>
  );
}
