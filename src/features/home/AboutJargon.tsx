"use client";

import { useLayoutEffect, useRef } from "react";
import { getTerm, TERMS } from "@/data";

// 例に出す用語（意味は用語データから表示する）と、補足
const EXAMPLES: { id: string; note?: string }[] = [{ id: "circle-back" }, { id: "deck", note: "本来は「甲板」" }];

/**
 * 「Jargonとは？」の入口と説明シート（visual-design.md 7.6）。
 * ネイティブの <dialog>（showModal）を使い、背景の操作を止める・Esc で閉じる・入口にフォーカスを戻す。
 */
export function AboutJargon() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const entryRef = useRef<HTMLButtonElement>(null);

  // 別の画面へ移ったときに開いたまま残らないようにする（Activity で状態が保持されるため。CLAUDE.md）
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog?.close();
  }, []);

  const open = () => dialogRef.current?.showModal();
  const close = () => dialogRef.current?.close();

  return (
    <>
      <button
        ref={entryRef}
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        className="flex min-h-12 w-full items-center gap-2.5 rounded-[14px] border-2 border-dashed border-line px-3.5 text-left text-sm text-on-tint hover:bg-surface"
      >
        <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-tint font-bold">
          ?
        </span>
        <span className="flex-1">
          <b>Jargonとは？</b>
          <span className="text-muted">　はじめての方へ</span>
        </span>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="about-jargon-title"
        className="sheet"
        // 閉じたら入口にフォーカスを戻す（WebKit は自動で戻さないため明示する）
        onClose={() => entryRef.current?.focus()}
        // 背景（シートの外側）を押したら閉じる
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="space-y-4 rounded-t-3xl bg-surface px-5 pt-3 pb-7 text-ink">
          <span aria-hidden="true" className="mx-auto block h-1.5 w-10 rounded-full bg-line" />
          <div className="flex items-center justify-between">
            <h2 id="about-jargon-title" className="text-xl font-bold">
              Jargonとは？
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="閉じる"
              className="-mr-2.5 flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-surface-tint"
            >
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <p className="leading-[1.8]">
            Jargon（ジャーゴン）は、特定の業界や職場の中で通じる<b>業界用語・言い回し</b>
            のことです。外資系企業やコンサルの会議・資料・メールには、辞書の意味だけでは分からない表現がたくさん出てきます。
          </p>
          <ul className="grid grid-cols-2 gap-2.5">
            {EXAMPLES.map(({ id, note }) => {
              const term = getTerm(id);
              if (!term) return null;
              return (
                <li key={id} className="space-y-1 rounded-[14px] border-2 border-line bg-bg p-3">
                  <span className="block font-bold text-on-tint">{term.term}</span>
                  <span className="block text-[13px] leading-relaxed text-muted">
                    {term.meaningJa}
                    {note ? `（${note}）` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-sm leading-[1.7] text-muted">
            このサイトでは、コンサル・IT・AI・データ領域で頻出の{TERMS.length}表現を、<b className="text-ink">クイズ</b>・
            <b className="text-ink">ストーリー</b>・<b className="text-ink">類義語</b>の3つの方法で身につけます。
          </p>
          <button
            type="button"
            onClick={close}
            className="press min-h-13 w-full rounded-[14px] bg-primary text-base font-bold text-on-primary shadow-[0_4px_0_var(--primary-strong)]"
          >
            わかった
          </button>
        </div>
      </dialog>
    </>
  );
}
