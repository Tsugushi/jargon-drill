import { describe, expect, it } from "vitest";
import { buildTermsFile, mapPagesToTerms, RELATION_LIMIT, type NotionPage } from "./notion-mapper";
import { termPage } from "./test-fixtures";

const rt = (s: string) => ({ type: "rich_text", rich_text: s ? [{ plain_text: s }] : [] });

function page(
  pageId: string,
  o: { id: string; status?: string; category?: string; important?: boolean; general?: string; related?: string; exclusions?: string[] },
): NotionPage {
  return {
    id: pageId,
    properties: {
      用語: { type: "title", title: [{ plain_text: o.id.replace(/-/g, " ") }] },
      ID: rt(o.id),
      ビジネスでの意味: rt(`意味 ${o.id}`),
      一般的な意味: rt(o.general ?? ""),
      "ニュアンス・注意点": rt("ニュアンス"),
      例文: rt("An example sentence."),
      例文の和訳: rt("例文の和訳。"),
      カテゴリ: { type: "select", select: { name: o.category ?? "会議・ディスカッション" } },
      重要: { type: "checkbox", checkbox: o.important ?? false },
      地域差: rt(""),
      "類義語・関連表現": rt(o.related ?? ""),
      誤答除外: { type: "relation", relation: (o.exclusions ?? []).map((id) => ({ id })) },
      ステータス: { type: "select", select: { name: o.status ?? "確認済み" } },
    },
  };
}

describe("mapPagesToTerms", () => {
  it("確認済みだけを Term に変換し、カテゴリ名をIDにする", () => {
    const { terms } = mapPagesToTerms([
      page("p1", { id: "drive", category: "普通の単語のビジネス用法", important: true, general: "運転する" }),
      page("p2", { id: "draft-one", status: "下書き" }),
    ]);
    expect(terms).toHaveLength(1);
    expect(terms[0]).toMatchObject({
      id: "drive",
      term: "drive",
      category: "business-usage",
      important: true,
      generalMeaningJa: "運転する",
    });
    expect(terms[0]).not.toHaveProperty("regionalNoteJa");
  });

  it("関連表現をカンマ区切りで配列にする", () => {
    const { terms } = mapPagesToTerms([page("p1", { id: "a", related: "follow up, revisit、check in" })]);
    expect(terms[0].related).toEqual(["follow up", "revisit", "check in"]);
  });

  it("誤答除外のリレーションを用語IDに変換する（ハイフン有無を区別しない）", () => {
    const { terms } = mapPagesToTerms([
      page("aaaa-1111", { id: "align", exclusions: ["bbbb1111"] }),
      page("bbbb-1111", { id: "sync-up" }),
    ]);
    expect(terms.find((t) => t.id === "align")?.distractorExclusions).toEqual(["sync-up"]);
  });

  it("確認済みでない相手への誤答除外は取り除いて警告する", () => {
    const { terms, warnings } = mapPagesToTerms([
      page("p1", { id: "align", exclusions: ["p2"] }),
      page("p2", { id: "sync-up", status: "下書き" }),
    ]);
    expect(terms[0].distractorExclusions).toBeUndefined();
    expect(warnings[0]).toContain("sync-up");
  });

  it("カテゴリ順 → id 順に並べる", () => {
    const { terms } = mapPagesToTerms([
      page("p1", { id: "zeta", category: "資料・成果物" }),
      page("p2", { id: "beta" }),
      page("p3", { id: "alpha" }),
    ]);
    expect(terms.map((t) => t.id)).toEqual(["alpha", "beta", "zeta"]);
  });
});

describe("mapPagesToTerms の警告", () => {
  it("不明なカテゴリの用語は書き出さずに警告する", () => {
    const { terms, warnings } = mapPagesToTerms([page("p1", { id: "a", category: "存在しないカテゴリ" })]);
    expect(terms).toEqual([]);
    expect(warnings[0]).toContain("存在しないカテゴリ");
  });

  it(`誤答除外が${RELATION_LIMIT}件以上なら取りこぼしの可能性を警告する`, () => {
    const many = Array.from({ length: RELATION_LIMIT }, (_, i) => `x${i}`);
    const { warnings } = mapPagesToTerms([page("p1", { id: "a", exclusions: many })]);
    expect(warnings.some((w) => w.includes(`${RELATION_LIMIT}件以上`))).toBe(true);
  });
});

describe("mapPagesToTerms の難易度（Ph2.0）", () => {
  it("表示名を難易度IDにする。空欄は難易度なし", () => {
    const { terms, warnings } = mapPagesToTerms([
      termPage("t-a", "a", { difficulty: "初級" }),
      termPage("t-b", "b", { difficulty: "超上級" }),
      termPage("t-c", "c"),
    ]);
    expect(terms.map((t) => [t.id, t.difficulty])).toEqual([
      ["a", "beginner"],
      ["b", "expert"],
      ["c", undefined],
    ]);
    expect("difficulty" in terms[2]).toBe(false);
    expect(warnings).toEqual([]);
  });

  it("不明な表示名は難易度なしとして警告する", () => {
    const { terms, warnings } = mapPagesToTerms([termPage("t-a", "a", { difficulty: "達人" })]);
    expect(terms[0].difficulty).toBeUndefined();
    expect(warnings[0]).toContain("不明な難易度「達人」");
  });

  it("カテゴリ「システム設計・開発」をカテゴリ9のIDにする", () => {
    const { terms } = mapPagesToTerms([termPage("t-a", "a", { category: "システム設計・開発" })]);
    expect(terms[0].category).toBe("system-dev");
  });
});

describe("buildTermsFile", () => {
  const four = ["a", "b", "c", "d"].map((id, i) => page(`p${i}`, { id }));

  it("検証エラーがあれば file を返さない（書き出さない）", () => {
    const r = buildTermsFile(four.slice(0, 2), null, "2026-12-01T00:00:00.000Z");
    expect(r.file).toBeNull();
    expect(r.errors.some((e) => e.startsWith("V-5"))).toBe(true);
  });

  it("前回と内容が同じなら generatedAt を維持し changed=false", () => {
    const first = buildTermsFile(four, null, "2026-12-01T00:00:00.000Z");
    expect(first.changed).toBe(true);
    const again = buildTermsFile(four, first.file, "2026-12-02T00:00:00.000Z");
    expect(again.changed).toBe(false);
    expect(again.file?.generatedAt).toBe("2026-12-01T00:00:00.000Z");
  });

  it("内容が変われば generatedAt を更新する", () => {
    const first = buildTermsFile(four, null, "2026-12-01T00:00:00.000Z");
    const more = [...four, page("p9", { id: "e" })];
    const r = buildTermsFile(more, first.file, "2026-12-02T00:00:00.000Z");
    expect(r.changed).toBe(true);
    expect(r.file?.generatedAt).toBe("2026-12-02T00:00:00.000Z");
  });
});
