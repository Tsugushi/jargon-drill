"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { Term } from "@/data";
import { DifficultyLabel } from "@/components/ui/DifficultyLabel";
import { SpeakButton } from "@/features/speech/SpeakButton";
import { BookmarkToggle } from "./BookmarkToggle";

/** 例文の中の用語を太字にする（見つからなければそのまま） */
function highlight(sentence: string, term: string): ReactNode {
  const at = sentence.toLowerCase().indexOf(term.toLowerCase());
  if (at < 0) return sentence;
  return (
    <>
      {sentence.slice(0, at)}
      <b className="text-on-tint">{sentence.slice(at, at + term.length)}</b>
      {sentence.slice(at + term.length)}
    </>
  );
}

// 狭い画面（400px未満）ではラベルを上、内容を下に並べ、内容の列が細くならないようにする（#16）
const dt = "text-[13px] text-muted min-[400px]:text-[15px]";
const dd = "mb-1.5 min-[400px]:mb-0";

/** 解説ブロック（screens.md S-3、visual-design.md 7.5。クイズ・結果・見直し・用語一覧で共用） */
export type SynonymLink = { id: string; themeJa: string };

export function TermExplanation({
  term,
  showHeader = false,
  synonymLinks,
}: {
  term: Term;
  showHeader?: boolean;
  /** 用語一覧だけで渡す。クイズの解説には出さない（features/synonyms.md 3章） */
  synonymLinks?: SynonymLink[];
}) {
  return (
    <div className="space-y-3 text-[15px] leading-relaxed">
      {showHeader ? (
        <div className="flex items-center gap-2">
          <span className="text-xl font-bold" lang="en">
            {term.term}
          </span>
          <SpeakButton text={term.term} label={term.term} size="sm" />
          <DifficultyLabel level={term.difficulty} />
          <span className="flex-1" />
          <BookmarkToggle termId={term.id} term={term.term} />
        </div>
      ) : null}

      <dl className="grid grid-cols-1 min-[400px]:grid-cols-[5.5rem_1fr] min-[400px]:gap-x-3 min-[400px]:gap-y-2">
        {term.generalMeaningJa ? (
          <>
            <dt className={dt}>一般的には</dt>
            <dd className={dd}>{term.generalMeaningJa}</dd>
            <dt className={dt}>ビジネスでは</dt>
            <dd className={`${dd} font-bold`}>{term.meaningJa}</dd>
          </>
        ) : (
          <>
            <dt className={dt}>意味</dt>
            <dd className={`${dd} font-bold`}>{term.meaningJa}</dd>
          </>
        )}
        <dt className={dt}>ニュアンス</dt>
        <dd className={dd}>{term.nuanceJa}</dd>
        {term.regionalNoteJa ? (
          <>
            <dt className={dt}>地域差</dt>
            <dd className={dd}>{term.regionalNoteJa}</dd>
          </>
        ) : null}
        {term.related?.length ? (
          <>
            <dt className={dt}>関連</dt>
            <dd className={dd} lang="en">
              {term.related.join(", ")}
            </dd>
          </>
        ) : null}
      </dl>

      {/* 例文：淡い背景の中に英文 → 和訳、右に再生ボタン（visual-design.md 7.5） */}
      <div className="flex items-start gap-2 rounded-xl bg-bg p-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xs font-bold text-muted">例文</p>
          <p lang="en" className="font-medium">
            {highlight(term.exampleEn, term.term)}
          </p>
          <p className="text-sm text-muted">
            <span className="mr-1.5 text-xs font-bold">和訳</span>
            {term.exampleJa}
          </p>
        </div>
        <SpeakButton text={term.exampleEn} label="例文" size="sm" />
      </div>

      {synonymLinks?.length ? (
        // 用語一覧の行（li）の中に入るため、箇条書きにせず並べる
        <div className="flex flex-wrap gap-2">
          {synonymLinks.map((g) => (
            <Link
              key={g.id}
              href={`/synonyms/${g.id}`}
              prefetch={false}
              className="inline-flex min-h-10 items-center gap-1 rounded-xl border-2 border-line px-3 text-sm font-bold text-on-tint hover:border-primary"
            >
              類義語：{g.themeJa} ›
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
