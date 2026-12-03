// 学習履歴の型と更新ロジック（docs/data-model.md 4章、basic-design.md 6.3）。純粋関数のみ。
import type { CategoryId } from "@/data/categories";
import type { Difficulty } from "@/data/difficulty";
import type { QuestionCount } from "@/features/quiz/setup";

export type SpeechRate = "normal" | "slow";

export type ProgressV1 = {
  version: 1;
  review: Record<string, { streak: 0 | 1; addedAt: string }>;
  bookmarks: Record<string, { addedAt: string }>;
  stats: Record<string, { correct: number; wrong: number; lastAnsweredAt: string }>;
  settings: {
    speechRate: SpeechRate;
    lastSetup?: {
      categories: CategoryId[];
      importantOnly: boolean;
      count: QuestionCount;
      levels?: Difficulty[]; // Ph2.0。省略・空配列＝すべて（data-model.md 4.2）
    };
  };
};
export type Progress = ProgressV1;

export const REQUIRED_STREAK = 2;

export function emptyProgress(): Progress {
  return { version: 1, review: {}, bookmarks: {}, stats: {}, settings: { speechRate: "normal" } };
}

export type ReviewChange = "added" | "graduated" | "progressed" | "reset" | "none";

/**
 * 回答を記録する。どのモードで答えた結果も復習リストの判定に使う（D-4）。
 * - 不正解：復習リストに追加（または連続正解を0に戻す）
 * - 正解：復習リストにあれば連続正解+1、2になったら外す
 */
export function recordAnswer(
  p: Progress,
  termId: string,
  correct: boolean,
  now: string,
): { progress: Progress; change: ReviewChange } {
  const prevStat = p.stats[termId] ?? { correct: 0, wrong: 0, lastAnsweredAt: now };
  const stats = {
    ...p.stats,
    [termId]: {
      correct: prevStat.correct + (correct ? 1 : 0),
      wrong: prevStat.wrong + (correct ? 0 : 1),
      lastAnsweredAt: now,
    },
  };
  const review = { ...p.review };
  const inReview = review[termId];
  let change: ReviewChange = "none";

  if (!correct) {
    if (inReview) {
      change = inReview.streak > 0 ? "reset" : "none";
      review[termId] = { ...inReview, streak: 0 };
    } else {
      review[termId] = { streak: 0, addedAt: now };
      change = "added";
    }
  } else if (inReview) {
    const streak = inReview.streak + 1;
    if (streak >= REQUIRED_STREAK) {
      delete review[termId];
      change = "graduated";
    } else {
      review[termId] = { ...inReview, streak: streak as 0 | 1 };
      change = "progressed";
    }
  }
  return { progress: { ...p, stats, review }, change };
}

export function toggleBookmark(p: Progress, termId: string, now: string): Progress {
  const bookmarks = { ...p.bookmarks };
  if (bookmarks[termId]) delete bookmarks[termId];
  else bookmarks[termId] = { addedAt: now };
  return { ...p, bookmarks };
}

export function setSpeechRate(p: Progress, speechRate: SpeechRate): Progress {
  return { ...p, settings: { ...p.settings, speechRate } };
}

export function setLastSetup(p: Progress, lastSetup: NonNullable<Progress["settings"]["lastSetup"]>): Progress {
  return { ...p, settings: { ...p.settings, lastSetup } };
}

/** 存在する用語IDだけに絞った一覧（削除された用語のデータは消さずに無視する） */
export function existingIds(record: Record<string, unknown>, isKnown: (id: string) => boolean): string[] {
  return Object.keys(record).filter(isKnown);
}
