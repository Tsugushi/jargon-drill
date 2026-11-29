import { describe, expect, it } from "vitest";
import { mapPagesToTerms } from "./notion-mapper";
import { mapStoryPages, parseInlines, parseStoryBlocks } from "./story-mapper";
import { divider, para, quote, storyPage, termPages, validBlocks } from "./test-fixtures";

const terms = mapPagesToTerms(termPages()).terms;
const termById = new Map(terms.map((t) => [t.id, t]));

describe("parseInlines（[[用語ID]] の記法）", () => {
  it("テキストと用語に分ける。表記を省いたら用語の term を使う", () => {
    const errors: string[] = [];
    expect(parseInlines("前 [[a]] 中 [[b|bee]] 後", termById, errors, "s")).toEqual([
      { kind: "text", text: "前 " },
      { kind: "term", termId: "a", text: "a" },
      { kind: "text", text: " 中 " },
      { kind: "term", termId: "b", text: "bee" },
      { kind: "text", text: " 後" },
    ]);
    expect(errors).toEqual([]);
  });

  it("SR-5: 確認済みでない用語・閉じていない記法はエラー", () => {
    const errors: string[] = [];
    parseInlines("[[zzz]] と [[a", termById, errors, "s");
    expect(errors).toHaveLength(2);
    expect(errors[0]).toContain("zzz");
    expect(errors[1]).toContain("閉じていません");
  });
});

describe("parseStoryBlocks", () => {
  it("段落・台詞・区切り線を本文とオチに分け、登場する用語を初出順に集める", () => {
    const r = parseStoryBlocks(validBlocks(), termById, "s");
    expect(r.errors).toEqual([]);
    expect(r.body.map((b) => b.kind)).toEqual(["para", "line", "para"]);
    expect(r.punchline.map((b) => b.kind)).toEqual(["para"]);
    expect(r.termIds).toEqual(["a", "b", "c", "d"]);
    expect(r.body[1]).toMatchObject({ kind: "line", speaker: "高橋", ja: "やってみよう。" });
  });

  it("空の段落は無視する。半角コロンの話し手も受け付ける", () => {
    const r = parseStoryBlocks([para(""), quote("Sato: Hi [[a]].\nこんにちは。"), divider, para("オチ")], termById, "s");
    expect(r.errors).toEqual([]);
    expect(r.body).toHaveLength(1);
    expect(r.body[0]).toMatchObject({ speaker: "Sato", ja: "こんにちは。" });
  });

  it("SR-3: 使えないブロックと、区切り線が1本でないことを検出する", () => {
    const r = parseStoryBlocks([{ type: "heading_2", text: "見出し" }, para("本文"), divider, para("オチ"), divider], termById, "s");
    expect(r.errors.some((e) => e.startsWith("SR-3") && e.includes("heading_2"))).toBe(true);
    expect(r.errors.some((e) => e.includes("2本"))).toBe(true);
  });

  it("SR-4: 台詞が2行でない・話し手がない場合はエラー", () => {
    const r = parseStoryBlocks([quote("Only English line."), quote("高橋：A\nB\nC"), divider, para("オチ")], termById, "s");
    expect(r.errors.filter((e) => e.startsWith("SR-4"))).toHaveLength(2);
  });
});

describe("mapStoryPages", () => {
  it("確認済みだけを変換し、番号順に並べ、カテゴリ名をIDにする", () => {
    const r = mapStoryPages(
      [
        storyPage("p2", { id: "second", number: 2 }),
        storyPage("p1", { id: "first", number: 1 }),
        storyPage("p3", { id: "draft", number: 3, status: "下書き", blocks: [] }),
      ],
      terms,
    );
    expect(r.errors).toEqual([]);
    expect(r.stories.map((s) => s.id)).toEqual(["first", "second"]);
    expect(r.stories[0]).toMatchObject({ category: "deliverables", title: "タイトル first", setupJa: "場面設定。" });
  });

  it("不明なカテゴリはエラー", () => {
    const r = mapStoryPages([storyPage("p1", { id: "x", number: 1, category: "なし" })], terms);
    expect(r.errors[0]).toContain("不明なカテゴリ");
  });
});
