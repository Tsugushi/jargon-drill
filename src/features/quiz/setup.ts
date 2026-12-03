// セットの条件と出題元の絞り込み（docs/basic-design.md 6.2）。
// ホーム（S-1）も使うため、用語データ（@/data）を読み込まない。型と純粋関数だけを置く（ADR 0007）。
import type { CategoryId } from "@/data/categories";
import type { Difficulty } from "@/data/difficulty";
import type { TermFacet } from "@/data/types";

export const QUESTION_COUNTS = [5, 10, 20] as const;
export type QuestionCount = (typeof QUESTION_COUNTS)[number];
export type QuizSource = "all" | "review" | "bookmarks";

export type QuizSetup = {
  src: QuizSource;
  categories: CategoryId[]; // 空配列 = すべて（src=all のときだけ有効）
  levels: Difficulty[]; // 空配列 = すべての難易度（src=all のときだけ有効。Ph2.0）
  importantOnly: boolean; // src=all のときだけ有効
  count: QuestionCount;
};

export const DEFAULT_SETUP: QuizSetup = { src: "all", categories: [], levels: [], importantOnly: false, count: 10 };

/** 学習履歴のうち出題に必要な部分 */
export type PoolSource = { reviewIds: readonly string[]; bookmarkIds: readonly string[] };

/**
 * 出題元の用語を選ぶ。用語（Term）でも索引（TermFacet）でも同じ関数で数え、ホームの「対象 ◯語」と出題数を一致させる。
 * 難易度のない用語（Ph2.0 の公開前）は難易度では絞らない
 */
export function selectPool<T extends TermFacet>(terms: readonly T[], setup: QuizSetup, source: PoolSource): T[] {
  if (setup.src === "review") {
    const ids = new Set(source.reviewIds);
    return terms.filter((t) => ids.has(t.id));
  }
  if (setup.src === "bookmarks") {
    const ids = new Set(source.bookmarkIds);
    return terms.filter((t) => ids.has(t.id));
  }
  const cats = new Set(setup.categories);
  const levels = new Set(setup.levels);
  return terms.filter(
    (t) =>
      (cats.size === 0 || cats.has(t.category)) &&
      (levels.size === 0 || t.difficulty === undefined || levels.has(t.difficulty)) &&
      (!setup.importantOnly || t.important),
  );
}
