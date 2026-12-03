import { describe, expect, it } from "vitest";
import termsFile from "@/data/terms.json";
import storiesFile from "@/data/stories.json";
import synonymsFile from "@/data/synonyms.json";
import exclusionsFile from "@/data/synonym-exclusions.json";
import { deriveSynonymPairs } from "@/data/exclusions";
import { readingMinutes, storyTextLength } from "@/data/story-text";
import type { Story, SynonymGroup, Term } from "@/data/types";
import { TARGET_TERM_COUNT, validateTerms, validateTermsFile } from "@/data/validate";
import {
  validateStories,
  validateStoriesFile,
  validateSynonyms,
  validateSynonymExclusionsFile,
  validateSynonymsFile,
} from "@/data/validate-content";

const terms = termsFile.terms as Term[];
const groups = synonymsFile.groups as unknown as SynonymGroup[];

// 画面を公開したコンテンツは requireAtLeastOne: true（SR-8・SY-8）
describe("src/data のストーリー・類義語（data-model.md 5〜6章）", () => {
  it("stories.json が SR-1〜SR-8 を満たす", () => {
    expect(validateStoriesFile(storiesFile, terms, { requireAtLeastOne: true }).errors).toEqual([]);
  });

  it("synonyms.json が SY-1〜SY-9 を満たす", () => {
    expect(validateSynonymsFile(synonymsFile, terms, { requireAtLeastOne: true }).errors).toEqual([]);
  });

  it("synonym-exclusions.json が synonyms.json から導いた組と一致する", () => {
    expect(validateSynonymExclusionsFile(exclusionsFile, groups).errors).toEqual([]);
  });

  it("類義語の組を誤答除外に加えても V-7 を満たす（SY-7）", () => {
    expect(validateTermsFile(termsFile, deriveSynonymPairs(groups)).errors).toEqual([]);
  });
});

const line = (en: string, ja: string) => ({ kind: "line" as const, speaker: "高橋", en: [{ kind: "text" as const, text: en }], ja });
const p = (...ids: string[]) => ({
  kind: "para" as const,
  inlines: ids.flatMap((id) => [{ kind: "term" as const, termId: id, text: id }, { kind: "text" as const, text: "。" }]),
});
const filler = (n: number) => ({ kind: "para" as const, inlines: [{ kind: "text" as const, text: "あ".repeat(n) }] });
const story = (over: Partial<Story> = {}): Story => ({
  id: "s",
  number: 1,
  title: "t",
  category: "meeting",
  setupJa: "場面",
  body: [p("circle-back", "deck"), line("Hello.", "こんにちは。"), filler(500)],
  punchline: [p("strawman", "socialize"), filler(300)],
  termIds: ["circle-back", "deck", "strawman", "socialize"],
  ...over,
});

// ST-CD02（st-plan.md 11.2）：配信する用語データが Ph2.0 の形になっている。V-9 の警告は出ない（割合が目安から10ポイント以内）
describe("ST-CD02 用語データ（Ph2.0）", () => {
  it("500語・全用語に難易度・カテゴリ9が100語で、V-9 の警告がない", () => {
    expect(terms).toHaveLength(TARGET_TERM_COUNT);
    expect(terms.every((t) => t.difficulty)).toBe(true);
    expect(terms.filter((t) => t.category === "system-dev")).toHaveLength(100);
    expect(validateTerms(terms).warnings.filter((w) => w.startsWith("V-9"))).toEqual([]);
  });
});

describe("validateStories", () => {
  it("規約どおりのストーリーはエラー・警告なし", () => {
    expect(validateStories([story()], terms)).toEqual({ errors: [], warnings: [] });
  });

  it("SR-2: id・番号の重複、SR-5: termIds の食い違い、SR-6: 用語の数", () => {
    const r = validateStories(
      [story(), story({ termIds: ["deck"] }), story({ id: "x", number: 2, body: [p("deck"), filler(900)], punchline: [filler(10)], termIds: ["deck"] })],
      terms,
    );
    expect(r.errors.some((e) => e.includes("id が重複"))).toBe(true);
    expect(r.errors.some((e) => e.includes("番号 1 が重複"))).toBe(true);
    expect(r.errors.some((e) => e.includes("termIds が本文の記法と一致しません"))).toBe(true);
    expect(r.errors.some((e) => e.startsWith("SR-6 [x]"))).toBe(true);
  });

  it("SR-7: 文字数が範囲外・台詞がない場合は警告にとどめる", () => {
    const r = validateStories([story({ body: [p("circle-back", "deck")], punchline: [p("strawman", "socialize")] })], terms);
    expect(r.errors).toEqual([]);
    expect(r.warnings.filter((w) => w.startsWith("SR-7"))).toHaveLength(2);
  });

  it("SR-8: 0話は警告。画面の公開後はエラー", () => {
    expect(validateStories([], terms).warnings[0]).toContain("SR-8");
    expect(validateStories([], terms, { requireAtLeastOne: true }).errors[0]).toContain("SR-8");
  });

  it("読む時間の目安は300字/分で切り上げる", () => {
    const s = story();
    expect(storyTextLength(s)).toBeGreaterThan(800);
    expect(readingMinutes(s)).toBe(Math.ceil(storyTextLength(s) / 300));
  });
});

const group = (over: Partial<SynonymGroup> = {}): SynonymGroup => ({
  id: "talk-later",
  themeJa: "あとで改めて話す",
  commonMeaningJa: "別の機会に話す",
  category: "meeting",
  members: [
    { termId: "circle-back", formality: "neutral", usageJa: "後で戻る" },
    { expression: "revisit", formality: "formal", usageJa: "見直す", exampleEn: "We can revisit it.", exampleJa: "見直せます。" },
  ],
  ...over,
});

describe("validateSynonyms", () => {
  it("規約どおりのグループはエラーなし", () => {
    expect(validateSynonyms([group()], terms).errors).toEqual([]);
  });

  it("SY-3〜SY-6 を検出する", () => {
    const r = validateSynonyms(
      [
        group({ members: [{ termId: "circle-back", formality: "neutral", usageJa: "u" }] }),
        group({
          id: "b",
          members: [
            { termId: "nope", formality: "neutral", usageJa: "u" },
            { expression: "x", formality: "neutral", usageJa: "u" },
            { termId: "deck", expression: "deck", formality: "neutral", usageJa: "u" },
            { expression: "x", formality: "neutral", usageJa: "u", exampleEn: "X.", exampleJa: "エックス。" },
            { termId: "strawman", formality: "neutral", usageJa: "u", exampleEn: "Only English." },
          ],
        }),
      ],
      terms,
    );
    expect(r.errors.some((e) => e.startsWith("SY-3 [talk-later]"))).toBe(true);
    expect(r.errors.some((e) => e.startsWith("SY-4") && e.includes("nope"))).toBe(true);
    expect(r.errors.some((e) => e.startsWith("SY-4") && e.includes("どちらか一方"))).toBe(true);
    expect(r.errors.some((e) => e.startsWith("SY-5") && e.includes("例文がありません"))).toBe(true);
    expect(r.errors.some((e) => e.startsWith("SY-5") && e.includes("対で"))).toBe(true);
    expect(r.errors.some((e) => e.startsWith("SY-6"))).toBe(true);
  });

  it("SY-9: 収録外の表現が収録語と同じ文字列なら警告", () => {
    const r = validateSynonyms(
      [group({ members: [{ expression: "Deck", formality: "neutral", usageJa: "u", exampleEn: "D.", exampleJa: "デ。" }, group().members[0]] })],
      terms,
    );
    expect(r.warnings.some((w) => w.startsWith("SY-9"))).toBe(true);
  });
});

describe("deriveSynonymPairs", () => {
  it("同じグループの収録語のすべての組を、辞書順・重複なしで作る（収録外は含めない）", () => {
    const g = (id: string, termIds: string[]) =>
      group({ id, members: termIds.map((termId) => ({ termId, formality: "neutral" as const, usageJa: "u" })) });
    expect(deriveSynonymPairs([g("x", ["c", "a", "b"]), g("y", ["b", "a"]), group()])).toEqual([
      ["a", "b"],
      ["a", "c"],
      ["b", "c"],
    ]);
  });
});
