"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { CATEGORIES, type CategoryId } from "@/data";

export type SynonymCard = {
  id: string;
  themeJa: string;
  commonMeaningJa: string;
  category: CategoryId;
  expressions: string[];
};

const normalize = (s: string) => s.trim().toLowerCase();

/** テーマ・共通の意味・表現（英語）で絞り込む（features/synonyms.md S-9） */
export function matchesSynonym(card: SynonymCard, query: string): boolean {
  const q = normalize(query);
  if (!q) return true;
  return [card.themeJa, card.commonMeaningJa, ...card.expressions].some((f) => f.toLowerCase().includes(q));
}

/** S-9 類義語一覧 */
export function SynonymList({ cards }: { cards: SynonymCard[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const inputRef = useRef<HTMLInputElement>(null);

  // 検索欄はサーバーで描画済みのため、React が動き出す前に入力された文字を取り込む（用語一覧と同じ。#12）
  useLayoutEffect(() => {
    const typed = inputRef.current?.value ?? "";
    if (typed) setQuery(typed);
  }, []);

  const filtered = cards.filter((c) => (category === "all" || c.category === category) && matchesSynonym(c, query));

  const chip = (active: boolean) =>
    `min-h-10 rounded-xl border-2 px-3.5 text-sm ${
      active ? "border-primary bg-surface-tint font-bold text-on-tint" : "border-line bg-surface text-ink hover:border-primary"
    }`;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">類義語（{cards.length}グループ）</h1>
        <p className="text-sm text-muted">意味の近い表現を並べて、使い分けを確認します。</p>
      </div>
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="テーマ・意味・英語で検索"
        aria-label="類義語を検索"
        className="h-12 w-full rounded-2xl border-2 border-line bg-surface px-4 placeholder:text-muted focus:border-primary"
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label="カテゴリで絞り込む">
        <button type="button" aria-pressed={category === "all"} onClick={() => setCategory("all")} className={chip(category === "all")}>
          すべて
        </button>
        {CATEGORIES.filter((c) => cards.some((g) => g.category === c.id)).map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={category === c.id}
            onClick={() => setCategory(c.id)}
            className={chip(category === c.id)}
            title={c.name}
          >
            {c.shortName}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-muted">該当するグループがありません</p>
      ) : (
        <ul className="grid gap-3">
          {filtered.map((c) => (
            <li key={c.id}>
              <Link
                href={`/synonyms/${c.id}`}
                prefetch={false}
                className="press flex flex-col gap-1.5 rounded-2xl border-2 border-line bg-surface p-4 shadow-[0_4px_0_var(--border)] hover:border-primary"
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-base font-bold">{c.themeJa}</span>
                  <span className="shrink-0 text-xs text-muted">{c.expressions.length}表現</span>
                </span>
                <span className="text-sm text-muted">{c.commonMeaningJa}</span>
                <span className="text-sm font-medium text-on-tint" lang="en">
                  {c.expressions.join(" · ")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
