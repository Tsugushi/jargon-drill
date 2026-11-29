// 類義語グループ（docs/data-model.md 6章、features/synonyms.md）。
// 類義語の画面と用語一覧のサーバー側だけで読み込む。クイズの画面には含めない（組は synonym-exclusions.json）
import synonymsFile from "./synonyms.json";
import { getTerm } from "./index";
import type { Formality, SynonymGroup, SynonymMember, Term } from "./types";

export const SYNONYM_GROUPS: readonly SynonymGroup[] = synonymsFile.groups as SynonymGroup[];

const byId = new Map(SYNONYM_GROUPS.map((g) => [g.id, g]));
export function getSynonymGroup(id: string): SynonymGroup | undefined {
  return byId.get(id);
}

export const FORMALITY_LABEL: Record<Formality, string> = {
  casual: "くだけた",
  neutral: "ふつう",
  formal: "かしこまった",
};

/** 画面に出す表現。収録語は用語データの表記と例文を使う（features/synonyms.md 5章） */
export type SynonymMemberView = {
  key: string;
  expression: string;
  term?: Term; // 収録語のとき
  formality: Formality;
  usageJa: string;
  exampleEn: string;
  exampleJa: string;
};

export function toMemberView(member: SynonymMember, index: number): SynonymMemberView | null {
  const term = member.termId ? getTerm(member.termId) : undefined;
  const expression = term?.term ?? member.expression;
  const exampleEn = member.exampleEn ?? term?.exampleEn;
  const exampleJa = member.exampleJa ?? term?.exampleJa;
  if (!expression || !exampleEn || !exampleJa) return null; // 検証（SY-4・SY-5）で起こらない
  return {
    key: member.termId ?? `x-${index}-${expression}`,
    expression,
    term,
    formality: member.formality,
    usageJa: member.usageJa,
    exampleEn,
    exampleJa,
  };
}

/** 表現（英語）の一覧。一覧のカードと検索に使う */
export function groupExpressions(group: SynonymGroup): string[] {
  return group.members.map((m, i) => toMemberView(m, i)?.expression ?? "").filter(Boolean);
}

/** 用語ID → その用語が入っている類義語グループ（用語一覧の「類義語：〇〇 ›」用） */
export function groupsByTerm(): Record<string, { id: string; themeJa: string }[]> {
  const map: Record<string, { id: string; themeJa: string }[]> = {};
  for (const g of SYNONYM_GROUPS) {
    for (const m of g.members) {
      if (!m.termId) continue;
      (map[m.termId] ??= []).push({ id: g.id, themeJa: g.themeJa });
    }
  }
  return map;
}
