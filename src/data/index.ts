import termsFile from "./terms.json";
import synonymExclusionsFile from "./synonym-exclusions.json";
import type { ExclusionPair } from "./exclusions";
import type { Term } from "./types";

export type { Term } from "./types";
export { CATEGORIES, CATEGORY_IDS, getCategory, isCategoryId, type CategoryId } from "./categories";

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
