import { describe, expect, it } from "vitest";
import termsFile from "@/data/terms.json";
import { CATEGORY_IDS } from "@/data/categories";
import { TARGET_TERM_COUNT, validateTerms, validateTermsFile } from "@/data/validate";
import { DIFFICULTY_IDS, type Difficulty } from "@/data/difficulty";
import type { QuizTerm, Term, TermDetail } from "@/data/types";
import quizFile from "@/data/term-quiz.json";
import detailsFile from "@/data/term-details.json";
import { joinTerm, splitTerms } from "@/data/term-split";

describe("src/data/terms.json", () => {
  it("検証ルール V-1〜V-10 を満たす", () => {
    const r = validateTermsFile(termsFile);
    expect(r.errors).toEqual([]);
  });

  it("カテゴリ1〜9すべてに用語がある", () => {
    const cats = new Set((termsFile.terms as Term[]).map((t) => t.category));
    for (const c of CATEGORY_IDS) expect(cats.has(c)).toBe(true);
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

describe("validateTerms（Ph2.0：難易度）", () => {
  const withLevels = (levels: (Difficulty | undefined)[]) =>
    levels.map((difficulty, i) =>
      base({ id: `t${i}`, term: `t${i}`, meaningJa: `意味${i}`, ...(difficulty ? { difficulty } : {}) }),
    );
  // 目安の割合（25/35/25/15%）どおりに 500語へ難易度を付ける
  const ideal = (): Difficulty[] => [
    ...Array<Difficulty>(125).fill("beginner"),
    ...Array<Difficulty>(175).fill("intermediate"),
    ...Array<Difficulty>(125).fill("advanced"),
    ...Array<Difficulty>(75).fill("expert"),
  ];

  it("V-8: 4つ以外の難易度はエラー", () => {
    const terms = withLevels(["beginner", "beginner", "beginner", "beginner"]);
    (terms[0] as { difficulty: string }).difficulty = "master";
    expect(validateTerms(terms).errors.some((e) => e.includes("V-8"))).toBe(true);
  });

  it("V-10: 一部の用語にだけ難易度があるとエラー。全用語・0語ならエラーなし", () => {
    expect(validateTerms(withLevels(["beginner", undefined, "expert", undefined])).errors).toEqual([
      expect.stringContaining("V-10"),
    ]);
    expect(validateTerms(withLevels([undefined, undefined, undefined, undefined])).errors).toEqual([]);
    expect(validateTerms(withLevels(["beginner", "intermediate", "advanced", "expert"])).errors).toEqual([]);
  });

  it(`V-9: 全用語に難易度があるとき、語数が${TARGET_TERM_COUNT}でない・割合が10ポイント以上ずれると警告`, () => {
    const ok = validateTerms(withLevels(ideal()));
    expect(ok.errors).toEqual([]);
    expect(ok.warnings.filter((w) => w.startsWith("V-9"))).toEqual([]);

    // 超上級を 75 → 0 にして初級に寄せる（初級 40% / 超上級 0%）
    const skewed = ideal().map((d) => (d === "expert" ? "beginner" : d));
    const w = validateTerms(withLevels(skewed)).warnings.filter((x) => x.startsWith("V-9"));
    expect(w).toHaveLength(2);
    expect(w.join()).toContain("初級");
    expect(w.join()).toContain("超上級");

    const small = validateTerms(withLevels(["beginner", "intermediate", "intermediate", "advanced"]));
    expect(small.warnings.some((x) => x.includes(`目標 ${TARGET_TERM_COUNT} 語`))).toBe(true);
    // 難易度がない（移行期間）ときは V-9 を出さない
    expect(validateTerms(withLevels([undefined, undefined, undefined, undefined])).warnings.some((x) => x.startsWith("V-9"))).toBe(false);
  });

  it("DIFFICULTY_IDS は易しい順", () => {
    expect(DIFFICULTY_IDS).toEqual(["beginner", "intermediate", "advanced", "expert"]);
  });
});

// ST-L08（data-model.md 2.7）：出題用の索引と解説は terms.json から作ったものと一致する（同期し忘れ・手での編集を検出）
describe("src/data/term-quiz.json・term-details.json", () => {
  it("terms.json を分けた結果と一致し、合わせると terms.json に戻る", () => {
    const terms = termsFile.terms as Term[];
    const { quiz, details } = splitTerms(terms);
    expect(quizFile).toEqual(quiz);
    expect(detailsFile).toEqual(details);
    expect((quizFile.terms as QuizTerm[]).map((q) => joinTerm(q, (detailsFile.details as Record<string, TermDetail>)[q.id]))).toEqual(terms);
  });

  it("出題用の索引に解説の項目が入っていない", () => {
    for (const q of quizFile.terms) expect(Object.keys(q).every((k) => !["nuanceJa", "exampleEn", "exampleJa"].includes(k))).toBe(true);
  });
});
