// クイズ画面が使う用語データ（data-model.md 2.7、ADR 0007 の改訂）。
// 初回は出題用の索引だけを読み、解説は loadTermDetails() で後から読む。全用語（@/data）はここから読み込まない。
import quizFile from "./term-quiz.json";
import synonymExclusionsFile from "./synonym-exclusions.json";
import type { ExclusionPair } from "./exclusions";
import type { QuizTerm, TermDetail, TermDetailsFile } from "./types";

export const QUIZ_TERMS: readonly QuizTerm[] = quizFile.terms as QuizTerm[];

/**
 * 同じ類義語グループの収録語の組（data-model.md 6.4）。出題エンジンが誤答除外に使う。
 * グループの本文（説明・例文）はクイズの画面に含めないよう、組だけの小さなファイルから読む。
 */
export const SYNONYM_EXCLUSION_PAIRS: readonly ExclusionPair[] = synonymExclusionsFile.pairs as unknown as ExclusionPair[];

export type TermDetails = Readonly<Record<string, TermDetail>>;

let pending: Promise<TermDetails> | null = null;

/** 解説を読み込む（別の JS ファイル。読み込み済みならすぐ返る）。失敗したら次の呼び出しでやり直す */
export function loadTermDetails(): Promise<TermDetails> {
  pending ??= import("./term-details.json").then(
    (m) => (m.default as TermDetailsFile).details,
    (e: unknown) => {
      pending = null;
      throw e;
    },
  );
  return pending;
}
