import type { QuizTerm, SynonymGroup } from "./types";

export type ExclusionPair = readonly [string, string];

/**
 * 誤答除外を双方向に展開したマップ（id → 除外する id の集合）。
 * 用語の distractorExclusions（data-model.md 2.4）と、類義語グループの組（6.4）を合わせて使う。
 */
export function buildExclusionMap(
  terms: readonly Pick<QuizTerm, "id" | "distractorExclusions">[],
  extraPairs: readonly ExclusionPair[] = [],
): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  const add = (a: string, b: string) => {
    if (!map.has(a)) map.set(a, new Set());
    map.get(a)!.add(b);
  };
  for (const t of terms) {
    for (const other of t.distractorExclusions ?? []) {
      add(t.id, other);
      add(other, t.id);
    }
  }
  for (const [a, b] of extraPairs) {
    add(a, b);
    add(b, a);
  }
  return map;
}

/** 類義語グループから、同じグループの収録語のすべての組を作る（data-model.md 6.4） */
export function deriveSynonymPairs(groups: readonly SynonymGroup[]): [string, string][] {
  const keys = new Set<string>();
  for (const g of groups) {
    const ids = [...new Set(g.members.map((m) => m.termId).filter((id): id is string => Boolean(id)))].sort();
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) keys.add(`${ids[i]}\u0000${ids[j]}`);
  }
  return [...keys].sort().map((k) => k.split("\u0000") as [string, string]);
}
