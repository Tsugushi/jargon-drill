"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { CATEGORIES, TERMS, type CategoryId } from "@/data";
import { useProgress } from "@/features/progress/useProgress";
import { DEFAULT_SETUP, QUESTION_COUNTS, selectPool, type QuizSetup } from "./engine";
import { toQuery } from "./query";
import { StarIcon } from "@/components/ui/StarIcon";

type Draft = Pick<QuizSetup, "categories" | "importantOnly" | "count">;

/** S-1 ホーム（セット設定） */
export function HomeSetup() {
  const router = useRouter();
  const { progress, hydrated, reviewIds, saveSetup } = useProgress();
  // 未操作の間は前回の条件（なければ既定値）を表示する
  const [draft, setDraft] = useState<Draft | null>(null);
  const current: Draft = draft ?? progress.settings.lastSetup ?? DEFAULT_SETUP;
  const setup: QuizSetup = { src: "all", ...current };
  const poolSize = selectPool(TERMS, setup, { reviewIds: [], bookmarkIds: [] }).length;
  const update = (d: Partial<Draft>) => setDraft({ ...current, ...d });

  const start = () => {
    if (poolSize === 0) return;
    saveSetup({ categories: current.categories, importantOnly: current.importantOnly, count: current.count });
    router.push(`/quiz${toQuery(setup)}`);
  };

  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.repeat) return;
      const t = e.target;
      if (t instanceof HTMLElement && t.closest("button, a, input, textarea, select")) return;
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

  const countIn = (id: CategoryId) => TERMS.filter((t) => t.category === id).length;
  const chip = (active: boolean) =>
    `min-h-11 rounded-full border px-4 text-sm transition-colors ${
      active
        ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
        : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
    }`;

  return (
    <div className="space-y-7">
      <p className="text-zinc-600 dark:text-zinc-400">会議前の5分で、Jargonをテンポよく。</p>

      <fieldset className="space-y-3">
        <div className="flex items-center justify-between">
          <legend className="font-semibold">カテゴリ</legend>
          <button
            type="button"
            onClick={() => update({ categories: [] })}
            aria-pressed={current.categories.length === 0}
            className={chip(current.categories.length === 0)}
          >
            すべて
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => {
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
                <span className="ml-1 text-xs">{countIn(c.id)}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          checked={current.importantOnly}
          onChange={(e) => update({ importantOnly: e.target.checked })}
          className="h-5 w-5 accent-zinc-900 dark:accent-zinc-100"
        />
        <span>
          <StarIcon filled className="mr-0.5 text-amber-600 dark:text-amber-400" />重要表現だけ
        </span>
      </label>

      <fieldset className="space-y-2">
        <legend className="font-semibold">問題数</legend>
        <div className="flex gap-2">
          {QUESTION_COUNTS.map((n) => (
            <label key={n} className={`${chip(current.count === n)} inline-flex cursor-pointer items-center`}>
              <input
                type="radio"
                name="count"
                value={n}
                checked={current.count === n}
                onChange={() => update({ count: n })}
                className="sr-only"
              />
              {n}問
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-2">
        <button
          type="button"
          onClick={start}
          disabled={poolSize === 0}
          className="h-14 w-full rounded-xl bg-zinc-900 text-lg font-semibold text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          スタート<span className="ml-2 hidden text-sm opacity-70 sm:inline">（Enter）</span>
        </button>
        <p className="text-center text-sm text-zinc-600 dark:text-zinc-400">
          {poolSize === 0 ? "条件に合う用語がありません" : `対象 ${poolSize}語`}
        </p>
      </div>

      {hydrated && reviewIds.length > 0 ? (
        <Link
          href="/quiz?src=review&n=20"
          className="flex min-h-12 items-center justify-between rounded-xl border border-zinc-300 px-4 dark:border-zinc-700"
        >
          <span>復習する用語 {reviewIds.length}語</span>
          <span className="font-semibold">復習を始める →</span>
        </Link>
      ) : null}
    </div>
  );
}
