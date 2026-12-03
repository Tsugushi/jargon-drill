import quizFile from "./term-quiz.json";
import detailsFile from "./term-details.json";
import { joinTerm } from "./term-split";
import type { QuizTerm, Term, TermDetail, TermFacet } from "./types";

export type { Term, TermFacet } from "./types";
export { CATEGORIES, CATEGORY_IDS, getCategory, isCategoryId, type CategoryId } from "./categories";
export { DIFFICULTIES, DIFFICULTY_IDS, difficultyName, type Difficulty } from "./difficulty";

export { SYNONYM_EXCLUSION_PAIRS } from "./quiz-terms";

/**
 * 確認済みの全用語（ビルド時に埋め込まれる。実行時に通信しない）。
 * 出題用の索引と解説の2ファイルを合わせて作る（data-model.md 2.7）。クイズ画面はこれを使わない
 */
const details = detailsFile.details as Record<string, TermDetail>;
export const TERMS: readonly Term[] = (quizFile.terms as QuizTerm[]).map((q) => joinTerm(q, details[q.id]));

const byId = new Map(TERMS.map((t) => [t.id, t]));
export function getTerm(id: string): Term | undefined {
  return byId.get(id);
}

/**
 * 全用語に難易度があるか（ビルド時のデータで決まる定数。basic-design.md 12章）。
 * false の間（Ph2.0 の公開前）は、難易度のチップ・絞り込みを出さない。公開後の後片付けPRで削除する
 */
export const HAS_DIFFICULTY: boolean = TERMS.length > 0 && TERMS.every((t) => t.difficulty !== undefined);

/** 用語の索引（data-model.md 2.5）。サーバー側で作ってホームに渡す */
export function buildFacets(terms: readonly Term[] = TERMS): TermFacet[] {
  return terms.map(({ id, category, important, difficulty }) =>
    difficulty ? { id, category, important, difficulty } : { id, category, important },
  );
}
