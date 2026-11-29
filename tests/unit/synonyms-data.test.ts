import { describe, expect, it } from "vitest";
import { getTerm } from "@/data";
import { getSynonymGroup, groupExpressions, groupsByTerm, SYNONYM_GROUPS, toMemberView } from "@/data/synonyms";
import { matchesSynonym, type SynonymCard } from "@/features/synonyms/SynonymList";

describe("類義語の表示用データ（features/synonyms.md）", () => {
  it("すべての表現が、表記・例文・和訳をそろえて表示できる（収録語は用語データの表記を使う）", () => {
    for (const g of SYNONYM_GROUPS) {
      g.members.forEach((m, i) => {
        const v = toMemberView(m, i);
        expect(v, `${g.id} #${i + 1}`).not.toBeNull();
        if (m.termId) expect(v!.expression).toBe(getTerm(m.termId)!.term);
      });
    }
  });

  it("IDでグループを引ける。ないIDは undefined", () => {
    const first = SYNONYM_GROUPS[0];
    expect(getSynonymGroup(first.id)).toBe(first);
    expect(getSynonymGroup("no-such-group")).toBeUndefined();
  });

  it("用語 → 所属グループの対応は、グループの収録語と一致する", () => {
    const map = groupsByTerm();
    for (const g of SYNONYM_GROUPS) {
      for (const m of g.members) if (m.termId) expect(map[m.termId]).toContainEqual({ id: g.id, themeJa: g.themeJa });
    }
  });

  it("一覧の検索：テーマ・共通の意味・表現（英語、大文字小文字を区別しない）で絞り込む", () => {
    const g = getSynonymGroup("talk-later")!;
    const card: SynonymCard = { id: g.id, themeJa: g.themeJa, commonMeaningJa: g.commonMeaningJa, category: g.category, expressions: groupExpressions(g) };
    expect(matchesSynonym(card, "")).toBe(true);
    expect(matchesSynonym(card, "改めて")).toBe(true);
    expect(matchesSynonym(card, "CIRCLE")).toBe(true);
    expect(matchesSynonym(card, "zzz")).toBe(false);
  });
});
