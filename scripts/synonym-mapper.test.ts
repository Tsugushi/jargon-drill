import { describe, expect, it } from "vitest";
import { mapPagesToTerms } from "./notion-mapper";
import { mapSynonymPages } from "./synonym-mapper";
import { groupPage, memberPage, termPage, termPages } from "./test-fixtures";

const tPages = [...termPages(), termPage("t-draft", "draft-term", { status: "下書き" })];
const terms = mapPagesToTerms(tPages).terms;

describe("mapSynonymPages", () => {
  it("確認済みのグループだけを変換し、表現を並び順に並べる。収録語は用語IDで指す", () => {
    const r = mapSynonymPages(
      [groupPage("g1", { id: "talk-later", tip: "迷ったら a" }), groupPage("g2", { id: "draft-group", status: "下書き" })],
      [
        memberPage("m2", { group: "g1", name: "revisit", order: 2, formality: "かしこまった", example: ["We can revisit it.", "見直せます。"] }),
        memberPage("m1", { group: "g1", name: "a", term: "t-a", order: 1, formality: "くだけた" }),
        memberPage("m3", { group: "g2", name: "b", term: "t-b", order: 1 }),
      ],
      tPages,
      terms,
    );
    expect(r.errors).toEqual([]);
    expect(r.groups).toHaveLength(1);
    expect(r.groups[0]).toMatchObject({ id: "talk-later", category: "meeting", tipJa: "迷ったら a" });
    expect(r.groups[0].members).toEqual([
      { termId: "a", formality: "casual", usageJa: "使い分け a" },
      { expression: "revisit", formality: "formal", usageJa: "使い分け revisit", exampleEn: "We can revisit it.", exampleJa: "見直せます。" },
    ]);
  });

  it("SY-4: 確認済みでない用語を指す表現はエラー", () => {
    const r = mapSynonymPages(
      [groupPage("g1", { id: "g" })],
      [memberPage("m1", { group: "g1", name: "draft term", term: "t-draft", order: 1 })],
      tPages,
      terms,
    );
    expect(r.errors.some((e) => e.startsWith("SY-4") && e.includes("draft-term"))).toBe(true);
  });

  it("SY-3: 並び順の抜け・重複はエラー。グループが1件でない表現は警告して無視する", () => {
    const r = mapSynonymPages(
      [groupPage("g1", { id: "g" })],
      [
        memberPage("m1", { group: "g1", name: "x", order: 1 }),
        memberPage("m2", { group: "g1", name: "y", order: 1 }),
        memberPage("m3", { group: "g1", name: "z", order: null }),
        memberPage("m4", { group: ["g1", "g2"], name: "w", order: 4 }),
      ],
      tPages,
      terms,
    );
    expect(r.errors.some((e) => e.includes("並び順が重複"))).toBe(true);
    expect(r.errors.some((e) => e.includes("並び順が入っていない"))).toBe(true);
    expect(r.warnings.some((w) => w.includes("[表現 w]"))).toBe(true);
    expect(r.groups[0].members).toHaveLength(3);
  });

  it("丁寧さが未入力ならエラー", () => {
    const r = mapSynonymPages(
      [groupPage("g1", { id: "g" })],
      [memberPage("m1", { group: "g1", name: "x", order: 1, formality: "" })],
      tPages,
      terms,
    );
    expect(r.errors.some((e) => e.includes("丁寧さ"))).toBe(true);
  });
});
