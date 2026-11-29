"use client";

import type { Term } from "@/data";
import { SpeakButton } from "@/features/speech/SpeakButton";
import { BookmarkToggle } from "./BookmarkToggle";

/** 解説ブロック（screens.md S-3。クイズ・結果・見直し・用語一覧で共用） */
export function TermExplanation({ term, showHeader = false }: { term: Term; showHeader?: boolean }) {
  return (
    <div className="space-y-3 text-[15px] leading-relaxed">
      {showHeader ? (
        <div className="flex items-center gap-2">
          <span className="text-xl font-semibold" lang="en">
            {term.term}
          </span>
          <SpeakButton text={term.term} label={term.term} size="sm" />
          <span className="flex-1" />
          <BookmarkToggle termId={term.id} term={term.term} />
        </div>
      ) : null}

      <dl className="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-2">
        {term.generalMeaningJa ? (
          <>
            <dt className="text-muted">一般的には</dt>
            <dd>{term.generalMeaningJa}</dd>
            <dt className="text-muted">ビジネスでは</dt>
            <dd className="font-semibold">{term.meaningJa}</dd>
          </>
        ) : (
          <>
            <dt className="text-muted">意味</dt>
            <dd className="font-semibold">{term.meaningJa}</dd>
          </>
        )}
        <dt className="text-muted">ニュアンス</dt>
        <dd>{term.nuanceJa}</dd>
        <dt className="text-muted">例文</dt>
        <dd className="flex items-start gap-2">
          <span lang="en" className="flex-1">
            {term.exampleEn}
          </span>
          <SpeakButton text={term.exampleEn} label="例文" size="sm" />
        </dd>
        <dt className="text-muted">和訳</dt>
        <dd>{term.exampleJa}</dd>
        {term.regionalNoteJa ? (
          <>
            <dt className="text-muted">地域差</dt>
            <dd>{term.regionalNoteJa}</dd>
          </>
        ) : null}
        {term.related?.length ? (
          <>
            <dt className="text-muted">関連</dt>
            <dd lang="en">{term.related.join(", ")}</dd>
          </>
        ) : null}
      </dl>
    </div>
  );
}
