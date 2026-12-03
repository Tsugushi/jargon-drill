import { describe, expect, it } from "vitest";
import { buildFacets, TERMS } from "@/data";
import type { Term } from "@/data/types";
import { buildChoices, buildQuestions, buildQuizSet, selectPool, DEFAULT_SETUP } from "@/features/quiz/engine";
import { seededRng } from "@/lib/random";

const t = (id: string, over: Partial<Term> = {}): Term => ({
  id,
  term: id,
  meaningJa: `意味-${id}`,
  nuanceJa: "n",
  exampleEn: "e",
  exampleJa: "j",
  category: "meeting",
  important: false,
  ...over,
});

const none = { reviewIds: [], bookmarkIds: [] };

describe("selectPool", () => {
  it("カテゴリ（複数）と★で絞り込む。カテゴリ空配列はすべて", () => {
    expect(selectPool(TERMS, DEFAULT_SETUP, none)).toHaveLength(TERMS.length);
    const two = selectPool(TERMS, { ...DEFAULT_SETUP, categories: ["meeting", "idioms"] }, none);
    expect(two.every((x) => x.category === "meeting" || x.category === "idioms")).toBe(true);
    expect(two).toHaveLength(TERMS.filter((x) => x.category === "meeting" || x.category === "idioms").length);
    const star = selectPool(TERMS, { ...DEFAULT_SETUP, importantOnly: true }, none);
    expect(star.every((x) => x.important)).toBe(true);
    expect(star).toHaveLength(TERMS.filter((x) => x.important).length);
  });

  it("難易度（Ph2.0）で絞り込む。空配列はすべて。難易度のない用語は絞らない", () => {
    const terms = [
      t("a", { difficulty: "beginner" }),
      t("b", { difficulty: "expert", important: true }),
      t("c", { difficulty: "advanced", category: "idioms" }),
      t("d"),
    ];
    const ids = (setup: Partial<typeof DEFAULT_SETUP>) =>
      selectPool(terms, { ...DEFAULT_SETUP, ...setup }, none).map((x) => x.id);
    expect(ids({})).toEqual(["a", "b", "c", "d"]);
    expect(ids({ levels: ["beginner", "expert"] })).toEqual(["a", "b", "d"]);
    expect(ids({ levels: ["advanced"], categories: ["idioms"] })).toEqual(["c"]);
    expect(ids({ levels: ["expert", "beginner"], importantOnly: true })).toEqual(["b"]);
  });

  it("索引（TermFacet）でも同じ数になる（ホームの「対象 ◯語」と出題数の一致）", () => {
    const facets = buildFacets(TERMS);
    for (const setup of [DEFAULT_SETUP, { ...DEFAULT_SETUP, categories: ["meeting" as const], importantOnly: true }]) {
      expect(selectPool(facets, setup, none)).toHaveLength(selectPool(TERMS, setup, none).length);
    }
    expect(Object.keys(facets[0]).sort()).toEqual(
      TERMS[0].difficulty ? ["category", "difficulty", "id", "important"] : ["category", "id", "important"],
    );
  });

  it("src=review / bookmarks は履歴の用語だけ（カテゴリ・難易度・★の条件は無視）", () => {
    const setup = {
      ...DEFAULT_SETUP,
      src: "review" as const,
      categories: ["idioms" as const],
      levels: ["expert" as const],
      importantOnly: true,
    };
    const pool = selectPool(TERMS, setup, { reviewIds: ["deck", "drive"], bookmarkIds: ["align"] });
    expect(pool.map((x) => x.id).sort()).toEqual(["deck", "drive"]);
    const bm = selectPool(TERMS, { ...DEFAULT_SETUP, src: "bookmarks" }, { reviewIds: [], bookmarkIds: ["align"] });
    expect(bm.map((x) => x.id)).toEqual(["align"]);
  });
});

describe("buildChoices", () => {
  it("正解1＋誤答3の4択で、選択肢の文字列が重複しない", () => {
    for (let seed = 0; seed < 50; seed++) {
      for (const term of TERMS.slice(0, 20)) {
        const q = buildChoices(term, TERMS, seededRng(seed))!;
        expect(q.choices).toHaveLength(4);
        expect(new Set(q.choices.map((c) => c.text)).size).toBe(4);
        expect(q.choices[q.correctIndex].termId).toBe(term.id);
      }
    }
  });

  it("誤答は同じカテゴリから選ぶ（足りていれば）", () => {
    const deck = TERMS.find((x) => x.id === "deck")!;
    const q = buildChoices(deck, TERMS, seededRng(1))!;
    const cats = q.choices.map((c) => TERMS.find((x) => x.id === c.termId)!.category);
    expect(cats.every((c) => c === "deliverables")).toBe(true);
  });

  it("誤答除外の組は双方向に使わない", () => {
    for (let seed = 0; seed < 200; seed++) {
      const align = TERMS.find((x) => x.id === "align")!;
      const syncUp = TERMS.find((x) => x.id === "sync-up")!;
      expect(buildChoices(align, TERMS, seededRng(seed))!.choices.map((c) => c.termId)).not.toContain("sync-up");
      // sync-up 側には除外を登録していないが、双方向に効く
      expect(buildChoices(syncUp, TERMS, seededRng(seed))!.choices.map((c) => c.termId)).not.toContain("align");
    }
  });

  it("同カテゴリで足りなければ他カテゴリから補う", () => {
    const terms = [t("a"), t("b"), t("c", { category: "idioms" }), t("d", { category: "idioms" })];
    const q = buildChoices(terms[0], terms, seededRng(3))!;
    expect(q.choices.map((c) => c.termId).sort()).toEqual(["a", "b", "c", "d"]);
  });

  it("意味の文字列が正解と同じ用語は使わない。候補が3件未満なら null", () => {
    const terms = [t("a"), t("b", { meaningJa: "意味-a" }), t("c"), t("d")];
    expect(buildChoices(terms[0], terms, seededRng(1))).toBeNull();
  });
});

describe("buildQuizSet / buildQuestions", () => {
  it("問題数どおりに作り、出題する用語は重複しない", () => {
    const set = buildQuizSet(TERMS, { ...DEFAULT_SETUP, count: 20 }, none, seededRng(42));
    expect(set.questions).toHaveLength(20);
    expect(new Set(set.questions.map((q) => q.term.id)).size).toBe(20);
    expect(set.poolSize).toBe(TERMS.length);
  });

  it("対象が問題数より少なければ全件を出題する", () => {
    const set = buildQuizSet(TERMS, { ...DEFAULT_SETUP, src: "review", count: 10 }, { reviewIds: ["deck", "drive", "own"], bookmarkIds: [] }, seededRng(1));
    expect(set.questions).toHaveLength(3);
    expect(set.poolSize).toBe(3);
  });

  it("対象0件なら空", () => {
    expect(buildQuizSet(TERMS, { ...DEFAULT_SETUP, src: "bookmarks" }, none, seededRng(1)).questions).toEqual([]);
  });

  it("同じシードなら同じセットになる（テストで結果を固定できる）", () => {
    const a = buildQuizSet(TERMS, DEFAULT_SETUP, none, seededRng(7));
    const b = buildQuizSet(TERMS, DEFAULT_SETUP, none, seededRng(7));
    expect(a.questions.map((q) => q.choices.map((c) => c.termId))).toEqual(b.questions.map((q) => q.choices.map((c) => c.termId)));
  });

  it("4択を作れない用語はセットから外して次の用語で補う", () => {
    // a は b・c を誤答除外 → a の誤答候補は d・e の2件だけ（他の用語は3件以上ある）
    const terms = [t("a", { distractorExclusions: ["b", "c"] }), t("b"), t("c"), t("d"), t("e")];
    const set = buildQuestions(terms, terms, 5, seededRng(2));
    expect(set.skipped).toEqual(["a"]);
    expect(set.questions.map((q) => q.term.id).sort()).toEqual(["b", "c", "d", "e"]);
  });
});

describe("類義語グループの組を誤答除外に使う（synonyms.md 7章）", () => {
  it("同じグループの収録語は、同じ問題の選択肢に並ばない", () => {
    const pairs = [["circle-back", "take-it-offline"]] as const;
    const pool = TERMS.filter((t) => t.id === "circle-back" || t.id === "take-it-offline");
    for (let seed = 1; seed <= 50; seed++) {
      const set = buildQuestions(pool, TERMS, 2, seededRng(seed), pairs);
      for (const q of set.questions) {
        const ids = q.choices.map((c) => c.termId);
        expect(ids.includes("circle-back") && ids.includes("take-it-offline")).toBe(false);
      }
    }
  });
});
