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
    `min-h-11 flex-1 rounded-xl px-3 text-sm font-bold ${active ? "bg-primary text-on-primary" : "text-muted hover:text-ink"}`;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">見直し</h1>
        <RateToggle />
      </div>
      <div role="tablist" aria-label="見直しの種類" className="flex gap-1 rounded-2xl border-2 border-line bg-surface p-1">
        <button role="tab" type="button" aria-selected={tab === "review"} onClick={() => select("review")} className={tabClass(tab === "review")}>
          復習リスト（{hydrated ? reviewIds.length : "–"}）
        </button>
        <button role="tab" type="button" aria-selected={tab === "bookmarks"} onClick={() => select("bookmarks")} className={tabClass(tab === "bookmarks")}>
          ブックマーク（{hydrated ? bookmarkIds.length : "–"}）
        </button>
      </div>

      <div role="tabpanel" className="space-y-4">
        {!hydrated ? (
          <p className="py-8 text-center text-muted">読み込んでいます…</p>
        ) : terms.length === 0 ? (
          <p className="py-8 text-center text-muted">
            {tab === "review"
              ? "復習する用語はありません。クイズで間違えた用語がここに入ります。"
              : "ブックマークはまだありません。解説や用語一覧の星のボタンで登録できます。"}
          </p>
        ) : (
          <>
            {tab === "review" ? (
              <p className="text-sm text-muted">
                間違えた用語です。{REQUIRED_STREAK}回続けて正解するとリストから外れます。
              </p>
            ) : null}
            <Link
              href={`/quiz?src=${tab === "review" ? "review" : "bookmarks"}&n=20`}
              className="press flex min-h-13 items-center justify-center rounded-2xl bg-accent font-bold text-on-accent shadow-[0_4px_0_var(--accent-strong)]"
            >
              {tab === "review" ? "復習を始める" : "ブックマークから出題"}（{Math.min(terms.length, 20)}問）
            </Link>
            <ul className="rounded-2xl border-2 border-line bg-surface px-4">
              {terms.map((t) => {
                const streak = progress.review[t.id]?.streak ?? 0;
                return (
                  <TermRow
                    key={t.id}
                    term={t}
                    suffix={
                      tab === "review" ? (
                        <span className="shrink-0 text-sm tracking-widest text-primary" aria-label={`連続正解 ${streak}/${REQUIRED_STREAK}`}>
                          {"●".repeat(streak)}
                          <span className="text-line">{"○".repeat(REQUIRED_STREAK - streak)}</span>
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
    <span className="ml-1 rounded-full bg-accent px-1.5 text-xs font-bold text-on-accent" aria-label={`復習 ${reviewIds.length}語`}>
      {reviewIds.length}
    </span>
  );
}

export function StorageNotice() {
  const { hydrated, storageStatus } = useProgress();
  if (!hydrated || storageStatus === "ok") return null;
  return (
    <p role="status" className="bg-accent-soft px-4 py-2 text-center text-sm text-on-accent-soft">
      この端末では学習履歴を保存できません（このページを閉じると履歴は消えます）
    </p>
  );
}
