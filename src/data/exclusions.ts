import type { Term } from "./types";

/** 誤答除外を双方向に展開したマップ（id → 除外する id の集合）。docs/data-model.md 2.4 */
export function buildExclusionMap(terms: readonly Term[]): Map<string, Set<string>> {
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
  return map;
}
