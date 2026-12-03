"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { getCategory } from "@/data/categories";
import { loadTermDetails, QUIZ_TERMS, type TermDetails } from "@/data/quiz-terms";
import { joinTerm } from "@/data/term-split";
import type { QuizTerm, Term } from "@/data/types";
import { progressStore } from "@/features/progress/store";
import { useProgress } from "@/features/progress/useProgress";
import type { ReviewChange } from "@/features/progress/review";
import { SpeakButton } from "@/features/speech/SpeakButton";
import { BookmarkToggle } from "@/features/terms/BookmarkToggle";
import { TermExplanation } from "@/features/terms/TermExplanation";
import { TermRow } from "@/features/terms/TermRow";
import { buildQuestions, buildQuizSet, type QuizSet, type QuizSetup } from "./engine";
import { parseSetup } from "./query";
import { DifficultyLabel } from "@/components/ui/DifficultyLabel";
import { StarIcon } from "@/components/ui/StarIcon";

const noopSubscribe = () => () => {};
const RESULT_ENTER_GUARD_MS = 500;
const DETAILS_DELAY_MS = 300;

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

  if (!isClient) return <p className="py-16 text-center text-muted">準備しています…</p>;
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
      QUIZ_TERMS.filter((t) => ids.has(t.id)),
      QUIZ_TERMS,
      onlyIds.length,
      Math.random,
    );
  }
  // セット作成時点の学習履歴で出題元を決める（回答で履歴が変わってもセットは作り直さない）
  const p = progressStore.getSnapshot();
  return buildQuizSet(
    QUIZ_TERMS,
    setup,
    { reviewIds: Object.keys(p.review), bookmarkIds: Object.keys(p.bookmarks) },
    Math.random,
  );
}

/**
 * 解説（ADR 0007 の改訂、data-model.md 2.7）。最初の問題を描画した直後に読み込み始める。
 * 届く前に回答したときは、正誤と意味だけを先に出す（screens.md S-3「解説の読み込み」）
 */
function useTermDetails() {
  const [state, setState] = useState<{ details: TermDetails | null; error: boolean }>({ details: null, error: false });
  const load = useCallback(() => {
    loadTermDetails().then(
      (details) => {
        // 読み込みが終わったことを E2E・ST が確かめる目印（ST-R01 はこの後の通信を数える）
        document.documentElement.dataset.termDetails = "ready";
        setState({ details, error: false });
      },
      () => setState((s) => ({ ...s, error: true })),
    );
  }, []);
  // 最初の問題が画面に出てから読み込みを始める（出題の見出しの描画＝LCP と回線を取り合わない）。
  // 描画の確定（presentation）は次のフレームの処理より後になるため、少し待つ。利用者が問題を読む時間より十分短い
  useEffect(() => {
    let timer = 0;
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(load, DETAILS_DELAY_MS);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [load]);
  const withDetail = (t: QuizTerm): Term | QuizTerm => {
    const d = state.details?.[t.id];
    return d ? joinTerm(t, d) : t;
  };
  // 読み込めなかったときは、次に回答したとき・結果画面を開いたときにやり直す。その間は「読み込んでいます…」に戻す
  const retry = () => {
    if (!state.error) return;
    setState((s) => ({ ...s, error: false }));
    load();
  };
  return { withDetail, error: state.error, retry };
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
  const details = useTermDetails();

  const nextRef = useRef<HTMLButtonElement>(null);
  const questionHeadingRef = useRef<HTMLHeadingElement>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);

  const total = quiz.questions.length;
  const q = quiz.questions[index];

  const choose = (i: number) => {
    if (phase !== "question" || !q) return;
    const correct = i === q.correctIndex;
    const change = record(q.term.id, correct); // 同期で保存（通信なし）
    details.retry();
    setAnswers((a) => [...a, { chosen: i, correct, change }]);
    setPhase("answered");
  };

  const next = () => {
    if (phase !== "answered") return;
    if (index + 1 >= total) {
      details.retry(); // 振り返りに解説を出す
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

  // 出題・解説中はサイトのヘッダーとナビを隠し、結果（と出題できないとき）は戻す（visual-design.md 7.1）。
  // 別の画面へ移ると Activity の後片付けで外れる
  const showChrome = total === 0 || phase === "result";
  useLayoutEffect(() => {
    if (!showChrome) return;
    const root = document.documentElement;
    root.dataset.quizPhase = "result";
    return () => {
      delete root.dataset.quizPhase;
    };
  }, [showChrome]);

  if (total === 0) return <EmptyQuiz setup={setup} />;

  if (phase === "result") {
    return (
      <ResultView
        quiz={quiz}
        answers={answers}
        details={details}
        headingRef={resultHeadingRef}
        onRetryAll={() => onRestart()}
        onRetryWrong={(ids) => onRestart(ids)}
      />
    );
  }

  const current = answers[index];
  const category = getCategory(q.term.category);
  const progressed = index + (phase === "answered" ? 1 : 0);
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <Link href="/" prefetch={false} className="-ml-1 flex min-h-11 items-center rounded-lg px-1 text-sm font-bold text-muted hover:text-ink">
            × 中断
          </Link>
          <div className="h-3.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div className="h-full rounded-full bg-primary transition-[width] duration-150" style={{ width: `${(progressed / total) * 100}%` }} />
          </div>
          <span aria-live="off" className="text-[15px] font-bold tabular-nums">
            {index + 1} / {total}
          </span>
        </div>
        {index === 0 && quiz.poolSize < setup.count && !onlyIds ? (
          <p className="text-sm text-muted">
            対象が{quiz.poolSize}語のため{total}問で出題します
          </p>
        ) : null}
      </div>

      <div className="space-y-2 rounded-[20px] border-2 border-line bg-surface px-4 py-5 text-center shadow-[0_4px_0_var(--border)]">
        <p className="text-xs font-bold text-muted">
          {category.name}
          {q.term.important ? (
            <span role="img" className="ml-1 text-on-accent-soft" aria-label="重要表現">
              <StarIcon filled />
            </span>
          ) : null}
          <DifficultyLabel level={q.term.difficulty} className="ml-2 align-middle" />
        </p>
        <div className="flex items-center justify-center gap-3">
          <h1 ref={questionHeadingRef} tabIndex={-1} className="text-[32px] leading-tight font-bold tracking-tight outline-none" lang="en">
            {q.term.term}
          </h1>
          <SpeakButton text={q.term.term} label={q.term.term} />
        </div>
        <p className="text-sm text-muted">ビジネスでの意味は？</p>
      </div>

      {/* 選択肢：幅360px以上は2×2のタイル、未満は1列（visual-design.md 7.4）。
          正誤表示に動きを付けない（R-1：回答と同じ描画で色・記号・解説を出す） */}
      <ol className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2" aria-label="選択肢">
        {q.choices.map((c, i) => {
          const isAnswer = i === q.correctIndex;
          const isChosen = current?.chosen === i;
          let tone = "press border-line bg-surface shadow-[0_4px_0_var(--border)] hover:border-primary";
          let mark: string | null = null;
          if (phase === "answered") {
            if (isAnswer) {
              tone = "border-correct-border bg-correct-bg font-bold text-correct-text shadow-[0_4px_0_var(--correct-border)]";
              mark = "○ 正解！";
            } else if (isChosen) {
              tone = "border-wrong-border bg-wrong-bg text-wrong-text shadow-[0_4px_0_var(--wrong-border)]";
              mark = "× あなたの回答";
            } else {
              tone = "border-line bg-surface text-muted";
            }
          }
          return (
            <li key={c.termId}>
              <button
                type="button"
                onClick={() => choose(i)}
                aria-disabled={phase !== "question"}
                className={`flex h-full min-h-[76px] w-full flex-col items-start gap-1 rounded-[14px] border-2 px-3 py-2.5 text-left text-[15px] leading-snug ${tone}`}
              >
                <span className="flex w-full items-center justify-between gap-2 text-xs font-bold">
                  <span className="flex h-6 min-w-6 items-center justify-center rounded-md border-2 border-current px-1 tabular-nums">{i + 1}</span>
                  {mark ? <span>{mark}</span> : null}
                </span>
                <span>{c.text}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div aria-live="polite" className="sr-only">
        {phase === "answered" ? (current?.correct ? "正解" : `不正解。正解は ${q.choices[q.correctIndex].text}`) : ""}
      </div>

      {phase === "answered" ? (
        <section className="space-y-4 rounded-2xl border-2 border-line bg-surface p-4" aria-label="解説">
          <div className="flex items-center justify-between">
            <p className={`text-lg font-bold ${current?.correct ? "text-correct-text" : "text-wrong-text"}`}>
              {current?.correct ? "○ 正解" : "× 不正解"}
            </p>
            <BookmarkToggle termId={q.term.id} term={q.term.term} />
          </div>
          <TermExplanation term={details.withDetail(q.term)} detailError={details.error} />
          <button
            ref={nextRef}
            type="button"
            onClick={next}
            className="press h-14 w-full rounded-2xl bg-primary text-lg font-bold text-on-primary shadow-[0_5px_0_var(--primary-strong)]"
          >
            {index + 1 >= total ? "結果を見る" : "次へ"}
            <span className="ml-2 hidden text-sm font-medium sm:inline">（Enter）</span>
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
      <Link
        href="/"
        prefetch={false}
        className="press inline-flex min-h-12 items-center rounded-2xl bg-primary px-6 font-bold text-on-primary shadow-[0_4px_0_var(--primary-strong)]"
      >
        ホームへ
      </Link>
    </div>
  );
}

function ResultView({
  quiz,
  answers,
  details,
  headingRef,
  onRetryAll,
  onRetryWrong,
}: {
  quiz: QuizSet;
  answers: Answer[];
  details: ReturnType<typeof useTermDetails>;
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
    <div className="space-y-5">
      <div className="space-y-1 rounded-[20px] bg-primary p-6 text-center text-on-primary shadow-[0_6px_0_var(--primary-strong)]">
        <h1 ref={headingRef} tabIndex={-1} className="text-sm font-bold tracking-wider text-on-primary-muted outline-none">
          結果
        </h1>
        <p className="text-5xl font-bold tabular-nums">
          {correctCount} / {total}
        </p>
        <p className="font-bold">正答率 {Math.round((correctCount / total) * 100)}%</p>
        {added || graduated ? (
          <p className="text-sm text-on-primary-muted">
            復習リストに{added}語追加、{graduated}語卒業しました
          </p>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {wrongIds.length ? (
          <button
            type="button"
            onClick={() => onRetryWrong(wrongIds)}
            className="press min-h-13 rounded-2xl border-2 border-primary bg-surface font-bold text-on-tint shadow-[0_4px_0_var(--primary-strong)]"
          >
            間違えた{wrongIds.length}問だけもう一度
          </button>
        ) : null}
        <button
          type="button"
          onClick={onRetryAll}
          className={`press min-h-13 rounded-2xl bg-accent font-bold text-on-accent shadow-[0_4px_0_var(--accent-strong)] ${wrongIds.length ? "" : "sm:col-span-2"}`}
        >
          同じ条件でもう一度<span className="ml-2 hidden text-sm font-medium sm:inline">（Enter）</span>
        </button>
      </div>

      <section aria-label="振り返り" className="space-y-1 rounded-2xl border-2 border-line bg-surface px-4 pt-3">
        <h2 className="text-[13px] font-bold text-muted">振り返り</h2>
        <ul>
          {quiz.questions.map((q, i) => (
            <ResultRow key={q.term.id} term={details.withDetail(q.term)} detailError={details.error} correct={Boolean(answers[i]?.correct)} />
          ))}
        </ul>
      </section>

      <p className="text-center">
        <Link href="/" prefetch={false} className="inline-flex min-h-11 items-center font-bold text-on-tint underline underline-offset-4">
          ホームへ
        </Link>
      </p>
    </div>
  );
}

function ResultRow({ term, correct, detailError }: { term: Term | QuizTerm; correct: boolean; detailError: boolean }) {
  return (
    <TermRow
      term={term}
      detailError={detailError}
      defaultOpen={!correct}
      prefix={
        <span
          className={`w-6 shrink-0 text-center font-bold ${correct ? "text-correct-text" : "text-wrong-text"}`}
          aria-label={correct ? "正解" : "不正解"}
        >
          {correct ? "○" : "×"}
        </span>
      }
    />
  );
}
