"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getTerm } from "@/data";
import { RateToggle } from "@/features/speech/SpeakButton";
import { TermRow } from "@/features/terms/TermRow";
import { REQUIRED_STREAK } from "./review";
import { useProgress } from "./useProgress";

type Tab = "review" | "bookmarks";

/** S-5 見直し */
export function ReviewView() {
  const { progress, hydrated, reviewIds, bookmarkIds } = useProgress();
  const [tab, setTab] = useState<Tab>("review");

  useEffect(() => {
    const read = () => setTab(window.location.hash === "#bookmarks" ? "bookmarks" : "review");
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const select = (t: Tab) => {
    setTab(t);
    history.replaceState(null, "", t === "bookmarks" ? "#bookmarks" : "#review");
  };

  const ids = tab === "review" ? reviewIds : bookmarkIds;
  const terms = ids.map(getTerm).filter((t) => t !== undefined);

  const tabClass = (active: boolean) =>
    `min-h-11 flex-1 rounded-lg px-3 text-sm font-semibold ${active ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "text-zinc-600 dark:text-zinc-300"}`;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">見直し</h1>
        <RateToggle />
      </div>
      <div role="tablist" aria-label="見直しの種類" className="flex gap-1 rounded-xl border border-zinc-300 p-1 dark:border-zinc-700">
        <button role="tab" type="button" aria-selected={tab === "review"} onClick={() => select("review")} className={tabClass(tab === "review")}>
          復習リスト（{hydrated ? reviewIds.length : "–"}）
        </button>
        <button role="tab" type="button" aria-selected={tab === "bookmarks"} onClick={() => select("bookmarks")} className={tabClass(tab === "bookmarks")}>
          ブックマーク（{hydrated ? bookmarkIds.length : "–"}）
        </button>
      </div>

      <div role="tabpanel" className="space-y-4">
        {!hydrated ? (
          <p className="py-8 text-center text-zinc-600 dark:text-zinc-400">読み込んでいます…</p>
        ) : terms.length === 0 ? (
          <p className="py-8 text-center text-zinc-600 dark:text-zinc-400">
            {tab === "review"
              ? "復習する用語はありません。クイズで間違えた用語がここに入ります。"
              : "ブックマークはまだありません。解説や用語一覧の星のボタンで登録できます。"}
          </p>
        ) : (
          <>
            {tab === "review" ? (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                間違えた用語です。{REQUIRED_STREAK}回続けて正解するとリストから外れます。
              </p>
            ) : null}
            <Link
              href={`/quiz?src=${tab === "review" ? "review" : "bookmarks"}&n=20`}
              className="flex h-12 items-center justify-center rounded-xl bg-zinc-900 font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900"
            >
              {tab === "review" ? "復習を始める" : "ブックマークから出題"}（{Math.min(terms.length, 20)}問）
            </Link>
            <ul>
              {terms.map((t) => {
                const streak = progress.review[t.id]?.streak ?? 0;
                return (
                  <TermRow
                    key={t.id}
                    term={t}
                    suffix={
                      tab === "review" ? (
                        <span className="shrink-0 text-sm tracking-widest text-emerald-600" aria-label={`連続正解 ${streak}/${REQUIRED_STREAK}`}>
                          {"●".repeat(streak)}
                          <span className="text-zinc-300 dark:text-zinc-600">{"○".repeat(REQUIRED_STREAK - streak)}</span>
                        </span>
                      ) : null
                    }
                  />
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

export function ReviewBadge() {
  const { hydrated, reviewIds } = useProgress();
  if (!hydrated || reviewIds.length === 0) return null;
  return (
    <span className="ml-1 rounded-full bg-rose-600 px-1.5 text-xs font-semibold text-white" aria-label={`復習 ${reviewIds.length}語`}>
      {reviewIds.length}
    </span>
  );
}

export function StorageNotice() {
  const { hydrated, storageStatus } = useProgress();
  if (!hydrated || storageStatus === "ok") return null;
  return (
    <p role="status" className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
      この端末では学習履歴を保存できません（このページを閉じると履歴は消えます）
    </p>
  );
}
