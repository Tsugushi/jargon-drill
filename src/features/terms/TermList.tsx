"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CATEGORIES, DIFFICULTIES, HAS_DIFFICULTY, TERMS, type CategoryId, type Difficulty, type Term } from "@/data";
import { RateToggle } from "@/features/speech/SpeakButton";
import { TermRow } from "./TermRow";
import type { SynonymLink } from "./TermExplanation";
import { StarIcon } from "@/components/ui/StarIcon";

const normalize = (s: string) => s.trim().toLowerCase();

export function matchesQuery(term: Term, query: string): boolean {
  const q = normalize(query);
  if (!q) return true;
  return [term.term, term.meaningJa, term.exampleEn, term.exampleJa, term.generalMeaningJa ?? ""].some((f) =>
    f.toLowerCase().includes(q),
  );
}

// 用語が0語のカテゴリ（Ph2.0 の公開前のカテゴリ9）はチップを出さない
const VISIBLE_CATEGORIES = CATEGORIES.filter((c) => TERMS.some((t) => t.category === c.id));

/** S-6 用語一覧 */
export function TermList({ synonymsByTerm = {} }: { synonymsByTerm?: Record<string, SynonymLink[]> }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [level, setLevel] = useState<Difficulty | "all">("all");
  const [starOnly, setStarOnly] = useState(false);
  const [hash, setHash] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 検索欄はサーバーで描画済みのため、React が動き出す前に入力された文字は state に届かない
  // （ST で WebKit にて検出：表示は「deck」なのに一覧が絞り込まれない）。動き出した時点で入力欄の値を取り込む
  useLayoutEffect(() => {
    const typed = inputRef.current?.value ?? "";
    if (typed) setQuery(typed);
  }, []);

  // #term-id で開いたときは、その用語を展開して表示する
  useEffect(() => {
    const read = () => setHash(decodeURIComponent(window.location.hash.slice(1)) || null);
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  useEffect(() => {
    if (hash) document.getElementById(hash)?.scrollIntoView();
  }, [hash]);

  const filtered = TERMS.filter(
    (t) =>
      (category === "all" || t.category === category) &&
      (level === "all" || t.difficulty === level) &&
      (!starOnly || t.important) &&
      matchesQuery(t, query),
  );

  const chip = (active: boolean) =>
    `min-h-10 rounded-xl border-2 px-3.5 text-sm ${
      active ? "border-primary bg-surface-tint font-bold text-on-tint" : "border-line bg-surface text-ink hover:border-primary"
    }`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">用語一覧（{TERMS.length}語）</h1>
        <RateToggle />
      </div>
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="英語・日本語で検索"
        aria-label="用語を検索"
        className="h-12 w-full rounded-2xl border-2 border-line bg-surface px-4 placeholder:text-muted focus:border-primary"
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label="絞り込み">
        <button type="button" aria-pressed={category === "all"} onClick={() => setCategory("all")} className={chip(category === "all")}>
          すべて
        </button>
        {VISIBLE_CATEGORIES.map((c) => (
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
        <button type="button" aria-pressed={starOnly} aria-label="重要表現のみ" onClick={() => setStarOnly((v) => !v)} className={chip(starOnly)}>
          <StarIcon filled className="mr-1 text-on-accent-soft" />のみ
        </button>
      </div>
      {/* 難易度の絞り込み（Ph2.0。1つ選択）。全用語に難易度が付くまでは出さない */}
      {HAS_DIFFICULTY ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="難易度で絞り込む">
          <span className="text-[13px] font-bold text-muted">難易度</span>
          <button type="button" aria-pressed={level === "all"} onClick={() => setLevel("all")} className={chip(level === "all")}>
            すべて
          </button>
          {DIFFICULTIES.map((d) => (
            <button key={d.id} type="button" aria-pressed={level === d.id} onClick={() => setLevel(d.id)} className={chip(level === d.id)}>
              {d.name}
            </button>
          ))}
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-muted">該当する用語がありません</p>
      ) : (
        CATEGORIES.map((c) => {
          const items = filtered.filter((t) => t.category === c.id).sort((a, b) => a.term.localeCompare(b.term));
          if (!items.length) return null;
          return (
            <section key={c.id} aria-label={c.name}>
              <h2 className="sticky top-14 z-10 bg-bg py-2 text-[13px] font-bold text-muted">
                {c.name}（{items.length}）
              </h2>
              <ul className="rounded-2xl border-2 border-line bg-surface px-4">
                {items.map((t) => (
                  <TermRow
                    key={t.id + (hash === t.id ? "-open" : "")}
                    term={t}
                    anchor
                    synonymLinks={synonymsByTerm[t.id]}
                    defaultOpen={hash === t.id}
                    showDifficulty
                    prefix={<span role={t.important ? "img" : undefined} className="w-4 shrink-0 text-on-accent-soft" aria-label={t.important ? "重要表現" : undefined}>{t.important ? <StarIcon filled /> : null}</span>}
                  />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
