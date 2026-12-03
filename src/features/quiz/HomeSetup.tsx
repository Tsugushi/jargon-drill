"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { CATEGORIES, type CategoryId } from "@/data/categories";
import { DIFFICULTIES, DIFFICULTY_IDS, normalizeLevels, type Difficulty } from "@/data/difficulty";
import type { TermFacet } from "@/data/types";
import { useProgress } from "@/features/progress/useProgress";
import { toQuery } from "./query";
import { DEFAULT_SETUP, QUESTION_COUNTS, selectPool, type QuizSetup } from "./setup";
import { StarIcon } from "@/components/ui/StarIcon";

type Draft = Pick<QuizSetup, "categories" | "levels" | "importantOnly" | "count">;

/**
 * S-1 ホーム（セット設定）。
 * 全用語ではなく索引（facets）だけを受け取って数える（ADR 0007）。
 * hasDifficulty が false（Ph2.0 の公開前）の間は、難易度の選択を出さない（basic-design.md 12章）
 */
export function HomeSetup({ facets, hasDifficulty }: { facets: readonly TermFacet[]; hasDifficulty: boolean }) {
  const router = useRouter();
  const { progress, hydrated, reviewIds, saveSetup } = useProgress();
  // 未操作の間は前回の条件（なければ既定値）を表示する
  const [draft, setDraft] = useState<Draft | null>(null);
  const [levelNotice, setLevelNotice] = useState("");
  const last = progress.settings.lastSetup;
  const current: Draft = draft ?? (last ? { ...last, levels: last.levels ?? [] } : DEFAULT_SETUP);
  // 移行期間は難易度で絞らない（前回の条件に難易度が残っていても使わない）
  const levels = hasDifficulty ? normalizeLevels(current.levels) : [];
  const setup: QuizSetup = { src: "all", ...current, levels };
  const poolSize = selectPool(facets, setup, { reviewIds: [], bookmarkIds: [] }).length;
  const update = (d: Partial<Draft>) => setDraft({ ...current, ...d });

  const start = () => {
    if (poolSize === 0) return;
    saveSetup({
      categories: current.categories,
      importantOnly: current.importantOnly,
      count: current.count,
      ...(levels.length ? { levels } : {}),
    });
    router.push(`/quiz${toQuery(setup)}`);
  };

  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.repeat) return;
      const t = e.target;
      if (t instanceof HTMLElement && t.closest("button, a, input, textarea, select")) return;
      if (document.querySelector("dialog[open]")) return; // 「Jargonとは？」を開いている間は始めない
      e.preventDefault();
      start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const toggleCategory = (id: CategoryId) => {
    const set = new Set(current.categories);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    update({ categories: CATEGORIES.map((c) => c.id).filter((c) => set.has(c)) });
  };

  // 難易度：空配列＝すべて選択。最後の1つはオフにできない（screens.md S-1）
  const selectedLevels: readonly Difficulty[] = levels.length ? levels : DIFFICULTY_IDS;
  const toggleLevel = (id: Difficulty) => {
    const set = new Set(selectedLevels);
    if (set.has(id)) {
      if (set.size === 1) {
        setLevelNotice("難易度は1つ以上選んでください");
        return;
      }
      set.delete(id);
    } else set.add(id);
    setLevelNotice("");
    update({ levels: normalizeLevels([...set]) });
  };

  const countIn = (id: CategoryId) => facets.filter((t) => t.category === id).length;
  const levelCount = (id: Difficulty) => facets.filter((t) => t.difficulty === id).length;
  // 用語が0語のカテゴリは出さない（Ph2.0 の公開前のカテゴリ9）
  const categories = CATEGORIES.filter((c) => countIn(c.id) > 0);
  // 出題範囲のチップ（visual-design.md 7.3）
  const chip = (active: boolean) =>
    `min-h-10 rounded-xl border-2 px-3.5 text-sm transition-colors ${
      active ? "border-primary bg-surface-tint font-bold text-on-tint" : "border-line bg-surface text-ink hover:border-primary"
    }`;
  const focusRing = "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]";

  return (
    <div className="space-y-5">
      {/* ヒーローカード：開いたらすぐスタートできる（visual-design.md 7.2） */}
      <section
        aria-labelledby="home-title"
        className="space-y-3.5 rounded-[20px] bg-primary p-5 text-on-primary shadow-[0_6px_0_var(--primary-strong)]"
      >
        <p className="text-xs font-bold tracking-wider text-on-primary-muted">TODAY&apos;S ROUND · {facets.length}表現から出題</p>
        <h1 id="home-title" className="text-[22px] leading-snug font-bold min-[360px]:text-[25px]">
          {current.count}問で、
          <br />
          会議の英語をウォームアップ
        </h1>
        <fieldset>
          <legend className="sr-only">問題数</legend>
          <div className="grid grid-cols-3 gap-2">
            {QUESTION_COUNTS.map((n) => {
              const active = current.count === n;
              return (
                <label
                  key={n}
                  className={`relative flex min-h-11 cursor-pointer items-center justify-center rounded-xl border-2 text-base font-bold ${focusRing} ${
                    active ? "border-on-primary bg-on-primary text-primary" : "border-on-primary/45 text-on-primary hover:border-on-primary"
                  }`}
                >
                  <input
                    type="radio"
                    name="count"
                    value={n}
                    checked={active}
                    onChange={() => update({ count: n })}
                    className="absolute inset-0 cursor-pointer appearance-none opacity-0"
                  />
                  {n}問
                </label>
              );
            })}
          </div>
        </fieldset>
        <button
          type="button"
          onClick={start}
          disabled={poolSize === 0}
          className="press min-h-14 w-full rounded-[14px] bg-accent text-lg font-bold text-on-accent shadow-[0_4px_0_var(--accent-strong)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          スタート ▶<span className="ml-2 hidden text-sm font-medium sm:inline">（Enter）</span>
        </button>
        <p className="text-center text-sm text-on-primary-muted">
          {poolSize === 0 ? "条件に合う用語がありません" : `対象 ${poolSize}語`}
        </p>
      </section>

      <fieldset className="space-y-2.5">
        <legend className="mb-2.5 text-[13px] font-bold text-muted">出題範囲</legend>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => update({ categories: [] })}
            aria-pressed={current.categories.length === 0}
            className={chip(current.categories.length === 0)}
          >
            すべて
          </button>
          {categories.map((c) => {
            const active = current.categories.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                title={c.name}
                onClick={() => toggleCategory(c.id)}
                className={chip(active)}
              >
                {c.shortName}
                <span className={`ml-1 text-xs ${active ? "" : "text-muted"}`}>{countIn(c.id)}</span>
              </button>
            );
          })}
          <label className={`${chip(current.importantOnly)} ${focusRing} relative inline-flex cursor-pointer items-center`}>
            <input
              type="checkbox"
              checked={current.importantOnly}
              onChange={(e) => update({ importantOnly: e.target.checked })}
              className="absolute inset-0 cursor-pointer appearance-none opacity-0"
            />
            <StarIcon filled className="mr-1 text-on-accent-soft" />
            重要表現だけ
          </label>
        </div>
      </fieldset>

      {hasDifficulty ? (
        <fieldset className="space-y-2.5">
          <legend className="mb-2.5 text-[13px] font-bold text-muted">難易度（複数選べる）</legend>
          <div className="flex flex-wrap gap-2">
            {DIFFICULTIES.map((d) => {
              const active = selectedLevels.includes(d.id);
              return (
                <button key={d.id} type="button" aria-pressed={active} onClick={() => toggleLevel(d.id)} className={chip(active)}>
                  {d.name}
                  <span className={`ml-1 text-xs ${active ? "" : "text-muted"}`}>{levelCount(d.id)}</span>
                </button>
              );
            })}
          </div>
          <p aria-live="polite" className="text-xs text-muted">
            {levelNotice}
          </p>
        </fieldset>
      ) : null}

      {hydrated && reviewIds.length > 0 ? (
        <Link
          href="/quiz?src=review&n=20"
          className="press flex min-h-13 items-center justify-between rounded-2xl border-2 border-line bg-surface px-4 shadow-[0_4px_0_var(--border)]"
        >
          <span>復習する用語 {reviewIds.length}語</span>
          <span className="font-bold text-on-tint">復習を始める →</span>
        </Link>
      ) : null}
    </div>
  );
}
