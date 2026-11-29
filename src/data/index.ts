import termsFile from "./terms.json";
import type { Term } from "./types";

export type { Term } from "./types";
export { CATEGORIES, CATEGORY_IDS, getCategory, isCategoryId, type CategoryId } from "./categories";

/** 確認済みの全用語（ビルド時に埋め込まれる。実行時に通信しない） */
export const TERMS: readonly Term[] = termsFile.terms as Term[];

const byId = new Map(TERMS.map((t) => [t.id, t]));
export function getTerm(id: string): Term | undefined {
  return byId.get(id);
}
