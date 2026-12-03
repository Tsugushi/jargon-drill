import termsFile from "./terms.json";
import synonymExclusionsFile from "./synonym-exclusions.json";
import type { ExclusionPair } from "./exclusions";
import type { Term, TermFacet } from "./types";

export type { Term, TermFacet } from "./types";
export { CATEGORIES, CATEGORY_IDS, getCategory, isCategoryId, type CategoryId } from "./categories";
export { DIFFICULTIES, DIFFICULTY_IDS, difficultyName, type Difficulty } from "./difficulty";

/** 確認済みの全用語（ビルド時に埋め込まれる。実行時に通信しない） */
export const TERMS: readonly Term[] = termsFile.terms as Term[];

/**
 * 同じ類義語グループの収録語の組（data-model.md 6.4）。出題エンジンが誤答除外に使う。
 * グループの本文（説明・例文）はクイズの画面に含めないよう、組だけの小さなファイルから読む。
 */
export const SYNONYM_EXCLUSION_PAIRS: readonly ExclusionPair[] = synonymExclusionsFile.pairs as unknown as ExclusionPair[];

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
