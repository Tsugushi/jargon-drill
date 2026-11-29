"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { getCategory, TERMS, type Term } from "@/data";
import { progressStore } from "@/features/progress/store";
import { useProgress } from "@/features/progress/useProgress";
import type { ReviewChange } from "@/features/progress/review";
import { SpeakButton } from "@/features/speech/SpeakButton";
import { BookmarkToggle } from "@/features/terms/BookmarkToggle";
import { TermExplanation } from "@/features/terms/TermExplanation";
import { TermRow } from "@/features/terms/TermRow";
import { buildQuestions, buildQuizSet, type QuizSet, type QuizSetup } from "./engine";
import { parseSetup } from "./query";
import { StarIcon } from "@/components/ui/StarIcon";

const noopSubscribe = () => () => {};
const RESULT_ENTER_GUARD_MS = 500;

/**
 * /quiz の本体。URLクエリの条件でセットを作り、出題→解説→結果を1ページ内で切り替える。
 *
 * Cache Components 有効時、Next.js は移動したページを破棄せず <Activity> で状態ごと保持する。
 * そのままだと「ホームへ → スタート」で前回の結果画面が再表示されるため、
 * 新しく開いた（push/replace）ときに変わる bfcacheId をキーにして状態を作り直す。
 * ブラウザの戻る/進むでは bfcacheId が変わらないので、直前の画面はそのまま復元される。
 */
export function QuizRunner() {
  const { bfcacheId } = useRouter();
  return <QuizRunnerInner key={bfcacheId} />;
}

function QuizRunnerInner() {
  const params = useSearchParams();
  const setup = parseSetup(params);
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [run, setRun] = useState<{ key: number; onlyIds?: string[] }>({ key: 0 });

  if (!isClient) return <p className="py-16 text-center text-zinc-600 dark:text-zinc-400">準備しています…</p>;
  return (
    <QuizSession
      key={run.key}
      setup={setup}
      onlyIds={run.onlyIds}
      onRestart={(onlyIds) => setRun((r) => ({ key: r.key + 1, onlyIds }))}
    />
  );
}

function createSet(setup: QuizSetup, onlyIds?: string[]): QuizSet {
  if (onlyIds) {
    const ids = new Set(onlyIds);
    return buildQuestions(
      TERMS.filter((t) => ids.has(t.id)),
      TERMS,
      onlyIds.length,
      Math.random,
    );
  }
  // セット作成時点の学習履歴で出題元を決める（回答で履歴が変わってもセットは作り直さない）
  const p = progressStore.getSnapshot();
  return buildQuizSet(
    TERMS,
    setup,
    { reviewIds: Object.keys(p.review), bookmarkIds: Object.keys(p.bookmarks) },
    Math.random,
  );
}

type Phase = "question" | "answered" | "result";
type Answer = { chosen: number; correct: boolean; change: ReviewChange };

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest("button, a, input, textarea, select, [contenteditable='true']"));
}

function QuizSession({
  setup,
  onlyIds,
  onRestart,
}: {
  setup: QuizSetup;
  onlyIds?: string[];
  onRestart: (onlyIds?: string[]) => void;
}) {
  const [quiz] = useState(() => createSet(setup, onlyIds));
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("question");
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [resultAt, setResultAt] = useState(0);
  const { answer: record } = useProgress();

  const nextRef = useRef<HTMLButtonElement>(null);
  const questionHeadingRef = useRef<HTMLHeadingElement>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);

  const total = quiz.questions.length;
  const q = quiz.questions[index];

  const choose = (i: number) => {
    if (phase !== "question" || !q) return;
    const correct = i === q.correctIndex;
    const change = record(q.term.id, correct); // 同期で保存（通信なし）
    setAnswers((a) => [...a, { chosen: i, correct, change }]);
    setPhase("answered");
  };

  const next = () => {
    if (phase !== "answered") return;
    if (index + 1 >= total) {
      setResultAt(performance.now());
      setPhase("result");
    } else {
      setIndex(index + 1);
      setPhase("question");
    }
  };

  // フォーカス管理：回答後は「次へ」、次の問題・結果では見出しへ
  useEffect(() => {
    if (phase === "answered") nextRef.current?.focus();
    else if (phase === "question" && index > 0) questionHeadingRef.current?.focus();
    else if (phase === "result") resultHeadingRef.current?.focus();
  }, [phase, index]);

  // キーボード操作（screens.md 4章）。描画前に登録し、問題が表示された直後のキー入力も取りこぼさない（ST で検出）
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t instanceof HTMLElement && t.closest("input, textarea, select, [contenteditable='true']")) return;
      if (phase === "question" && ["1", "2", "3", "4"].includes(e.key)) {
        const i = Number(e.key) - 1;
        if (q && i < q.choices.length) {
          e.preventDefault();
          choose(i);
        }
        return;
      }
      if (e.key !== "Enter") return;
      // フォーカス中のボタン・リンクはブラウザ標準の動作に任せる（二重実行防止）
      if (isInteractiveTarget(t)) return;
      if (phase === "answered") {
        e.preventDefault();
        next();
      } else if (phase === "result" && performance.now() - resultAt >= RESULT_ENTER_GUARD_MS) {
        e.preventDefault();
        onRestart();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (total === 0) return <EmptyQuiz setup={setup} />;

  if (phase === "result") {
    return (
      <ResultView
        quiz={quiz}
        answers={answers}
        headingRef={resultHeadingRef}
        onRetryAll={() => onRestart()}
        onRetryWrong={(ids) => onRestart(ids)}
      />
    );
  }

  const current = answers[index];
  const category = getCategory(q.term.category);
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-zinc-600 dark:text-zinc-400">
          <Link href="/" prefetch={false} className="rounded px-1 py-1 hover:underline">
            × 中断
          </Link>
          <span aria-live="off">
            {index + 1} / {total}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800" aria-hidden="true">
          <div className="h-full bg-sky-600 transition-[width]" style={{ width: `${((index + (phase === "answered" ? 1 : 0)) / total) * 100}%` }} />
        </div>
        {index === 0 && quiz.poolSize < setup.count && !onlyIds ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            対象が{quiz.poolSize}語のため{total}問で出題します
          </p>
        ) : null}
      </div>

      <div className="space-y-2 text-center">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {category.name}
          {q.term.important ? <span role="img" className="ml-1 text-amber-600 dark:text-amber-400" aria-label="重要表現"><StarIcon filled /></span> : null}
        </p>
        <div className="flex items-center justify-center gap-3">
          <h1 ref={questionHeadingRef} tabIndex={-1} className="text-3xl font-bold tracking-tight outline-none" lang="en">
            {q.term.term}
          </h1>
          <SpeakButton text={q.term.term} label={q.term.term} />
        </div>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">ビジネスでの意味は？</p>
      </div>

      <ol className="space-y-2" aria-label="選択肢">
        {q.choices.map((c, i) => {
          const isAnswer = i === q.correctIndex;
          const isChosen = current?.chosen === i;
          let tone = "border-zinc-300 bg-white hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800";
          let mark: string | null = null;
          if (phase === "answered") {
            if (isAnswer) {
              tone = "border-emerald-600 bg-emerald-50 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-50";
              mark = "○ 正解";
            } else if (isChosen) {
              tone = "border-rose-600 bg-rose-50 text-rose-950 dark:bg-rose-950 dark:text-rose-50";
              mark = "× あなたの回答";
            } else {
              tone = "border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400";
            }
          }
          return (
            <li key={c.termId}>
              <button
                type="button"
                onClick={() => choose(i)}
                aria-disabled={phase !== "question"}
                className={`flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition-colors ${tone}`}
              >
                <kbd className="hidden h-6 w-6 shrink-0 items-center justify-center rounded border border-current text-xs sm:inline-flex">
                  {i + 1}
                </kbd>
                <span className="sm:hidden shrink-0 text-sm">{i + 1}</span>
                <span className="flex-1">{c.text}</span>
                {mark ? <span className="shrink-0 text-sm font-semibold">{mark}</span> : null}
              </button>
            </li>
          );
        })}
      </ol>

      <div aria-live="polite" className="sr-only">
        {phase === "answered" ? (current?.correct ? "正解" : `不正解。正解は ${q.choices[q.correctIndex].text}`) : ""}
      </div>

      {phase === "answered" ? (
        <section className="space-y-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800" aria-label="解説">
          <div className="flex items-center justify-between">
            <p className={`text-lg font-bold ${current?.correct ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`}>
              {current?.correct ? "○ 正解" : "× 不正解"}
            </p>
            <BookmarkToggle termId={q.term.id} term={q.term.term} />
          </div>
          <TermExplanation term={q.term} />
          <button
            ref={nextRef}
            type="button"
            onClick={next}
            className="h-12 w-full rounded-xl bg-zinc-900 font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            {index + 1 >= total ? "結果を見る" : "次へ"}
            <span className="ml-2 hidden text-sm opacity-70 sm:inline">（Enter）</span>
          </button>
        </section>
      ) : null}
    </div>
  );
}

function EmptyQuiz({ setup }: { setup: QuizSetup }) {
  const message =
    setup.src === "review"
      ? "復習する用語はありません。通常のクイズで間違えた用語がここに入ります。"
      : setup.src === "bookmarks"
        ? "ブックマークはまだありません。解説や用語一覧の星のボタンで登録できます。"
        : "条件に合う用語がありません。";
  return (
    <div className="space-y-6 py-12 text-center">
      <p>{message}</p>
      <Link href="/" prefetch={false} className="inline-block rounded-xl bg-zinc-900 px-6 py-3 font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">
        ホームへ
      </Link>
    </div>
  );
}

function ResultView({
  quiz,
  answers,
  headingRef,
  onRetryAll,
  onRetryWrong,
}: {
  quiz: QuizSet;
  answers: Answer[];
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onRetryAll: () => void;
  onRetryWrong: (ids: string[]) => void;
}) {
  const total = quiz.questions.length;
  const correctCount = answers.filter((a) => a.correct).length;
  const wrongIds = quiz.questions.filter((_, i) => !answers[i]?.correct).map((q) => q.term.id);
  const added = answers.filter((a) => a.change === "added").length;
  const graduated = answers.filter((a) => a.change === "graduated").length;

  return (
    <div className="space-y-6">
      <div className="space-y-1 text-center">
        <h1 ref={headingRef} tabIndex={-1} className="text-lg font-semibold outline-none">
          結果
        </h1>
        <p className="text-4xl font-bold">
          {correctCount} / {total}
        </p>
        <p className="text-zinc-600 dark:text-zinc-400">正答率 {Math.round((correctCount / total) * 100)}%</p>
        {added || graduated ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            復習リストに{added}語追加、{graduated}語卒業しました
          </p>
        ) : null}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {wrongIds.length ? (
          <button
            type="button"
            onClick={() => onRetryWrong(wrongIds)}
            className="h-12 rounded-xl border-2 border-zinc-900 font-semibold dark:border-zinc-100"
          >
            間違えた{wrongIds.length}問だけもう一度
          </button>
        ) : null}
        <button
          type="button"
          onClick={onRetryAll}
          className={`h-12 rounded-xl bg-zinc-900 font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900 ${wrongIds.length ? "" : "sm:col-span-2"}`}
        >
          同じ条件でもう一度<span className="ml-2 hidden text-sm opacity-70 sm:inline">（Enter）</span>
        </button>
      </div>

      <section aria-label="振り返り" className="space-y-2">
        <h2 className="font-semibold">振り返り</h2>
        <ul>
          {quiz.questions.map((q, i) => (
            <ResultRow key={q.term.id} term={q.term} correct={Boolean(answers[i]?.correct)} />
          ))}
        </ul>
      </section>

      <p className="text-center">
        <Link href="/" prefetch={false} className="underline">
          ホームへ
        </Link>
      </p>
    </div>
  );
}

function ResultRow({ term, correct }: { term: Term; correct: boolean }) {
  return (
    <TermRow
      term={term}
      defaultOpen={!correct}
      prefix={
        <span
          className={`w-6 shrink-0 text-center font-bold ${correct ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`}
          aria-label={correct ? "正解" : "不正解"}
        >
          {correct ? "○" : "×"}
        </span>
      }
    />
  );
}
