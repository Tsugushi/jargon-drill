import { describe, expect, it } from "vitest";
import termsFile from "@/data/terms.json";
import { CATEGORY_IDS } from "@/data/categories";
import { validateTerms, validateTermsFile } from "@/data/validate";
import type { Term } from "@/data/types";

describe("src/data/terms.json", () => {
  it("検証ルール V-1〜V-7 を満たす", () => {
    const r = validateTermsFile(termsFile);
    expect(r.errors).toEqual([]);
  });

  it("8カテゴリすべてに用語がある", () => {
    const cats = new Set((termsFile.terms as Term[]).map((t) => t.category));
    expect([...cats].sort()).toEqual([...CATEGORY_IDS].sort());
  });

  it("カテゴリ順 → id 順に並んでいる", () => {
    const terms = termsFile.terms as Term[];
    const order = (t: Term) => CATEGORY_IDS.indexOf(t.category);
    for (let i = 1; i < terms.length; i++) {
      const a = terms[i - 1];
      const b = terms[i];
      expect(order(a) < order(b) || (order(a) === order(b) && a.id < b.id)).toBe(true);
    }
  });
});

const base = (over: Partial<Term>): Term => ({
  id: "x",
  term: "x",
  meaningJa: "意味",
  nuanceJa: "ニュアンス",
  exampleEn: "Example sentence for testing purposes only.",
  exampleJa: "例文",
  category: "meeting",
  important: false,
  ...over,
});

const four = (cat: Term["category"] = "meeting") =>
  ["a", "b", "c", "d"].map((id) => base({ id, term: id, meaningJa: `意味${id}`, category: cat }));

describe("validateTerms", () => {
  it("正しいデータはエラーなし", () => {
    expect(validateTerms(four()).errors).toEqual([]);
  });

  it("V-2: id の形式と重複を検出する", () => {
    const terms = [...four(), base({ id: "Bad_ID", meaningJa: "別" }), base({ id: "a", meaningJa: "重複" })];
    const { errors } = validateTerms(terms);
    expect(errors.some((e) => e.includes("Bad_ID"))).toBe(true);
    expect(errors.some((e) => e.startsWith("V-2 [a]"))).toBe(true);
  });

  it("V-3: カテゴリ8に一般的な意味がないとエラー", () => {
    const terms = four("business-usage");
    expect(validateTerms(terms).errors.filter((e) => e.startsWith("V-3"))).toHaveLength(4);
  });

  it("V-4: 存在しない除外先・自分自身を検出する", () => {
    const terms = four();
    terms[0].distractorExclusions = ["zzz", "a"];
    const { errors } = validateTerms(terms);
    expect(errors.some((e) => e.includes("zzz"))).toBe(true);
    expect(errors.some((e) => e.includes("自分自身"))).toBe(true);
  });

  it("V-5: 全体4語未満はエラー、カテゴリ4語未満は警告", () => {
    expect(validateTerms(four().slice(0, 3)).errors.some((e) => e.startsWith("V-5"))).toBe(true);
    const mixed = [...four(), base({ id: "e", meaningJa: "意味e", category: "idioms" })];
    expect(validateTerms(mixed).warnings.some((w) => w.includes("idioms"))).toBe(true);
  });

  it("V-6: 同カテゴリの意味の重複はエラー、カテゴリ違いは警告", () => {
    const same = [...four(), base({ id: "e", meaningJa: "意味a" })];
    expect(validateTerms(same).errors.some((e) => e.startsWith("V-6"))).toBe(true);
    const cross = [...four(), base({ id: "e", meaningJa: "意味a", category: "idioms" })];
    const r = validateTerms(cross);
    expect(r.errors.some((e) => e.startsWith("V-6"))).toBe(false);
    expect(r.warnings.some((w) => w.startsWith("V-6"))).toBe(true);
  });

  it("V-7: 除外を登録しすぎて誤答候補が3件未満ならエラー", () => {
    const terms = four();
    terms[0].distractorExclusions = ["b"];
    expect(validateTerms(terms).errors.some((e) => e.startsWith("V-7 [a]"))).toBe(true);
  });
});
