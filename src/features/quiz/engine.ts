// 出題・誤答選択・採点（docs/basic-design.md 6.2）。React に依存しない純粋関数だけを置く。
import type { CategoryId } from "@/data/categories";
import { SYNONYM_EXCLUSION_PAIRS } from "@/data";
import { buildExclusionMap, type ExclusionPair } from "@/data/exclusions";
import type { Term } from "@/data/types";
import { shuffle, type Rng } from "@/lib/random";

export const QUESTION_COUNTS = [5, 10, 20] as const;
export type QuestionCount = (typeof QUESTION_COUNTS)[number];
export type QuizSource = "all" | "review" | "bookmarks";

export type QuizSetup = {
  src: QuizSource;
  categories: CategoryId[]; // 空配列 = すべて（src=all のときだけ有効）
  importantOnly: boolean; // src=all のときだけ有効
  count: QuestionCount;
};

export const DEFAULT_SETUP: QuizSetup = { src: "all", categories: [], importantOnly: false, count: 10 };

export type Choice = { termId: string; text: string };
export type Question = { term: Term; choices: Choice[]; correctIndex: number };

/** 学習履歴のうち出題に必要な部分 */
export type PoolSource = { reviewIds: readonly string[]; bookmarkIds: readonly string[] };

export function selectPool(terms: readonly Term[], setup: QuizSetup, source: PoolSource): Term[] {
  if (setup.src === "review") {
    const ids = new Set(source.reviewIds);
    return terms.filter((t) => ids.has(t.id));
  }
  if (setup.src === "bookmarks") {
    const ids = new Set(source.bookmarkIds);
    return terms.filter((t) => ids.has(t.id));
  }
  const cats = new Set(setup.categories);
  return terms.filter(
    (t) => (cats.size === 0 || cats.has(t.category)) && (!setup.importantOnly || t.important),
  );
}

/**
 * 4択の選択肢を作る。誤答は同カテゴリ優先、足りなければ他カテゴリから補う。
 * 誤答除外の組と、意味の文字列が正解と同じ用語は使わない。3件そろわなければ null。
 */
export function buildChoices(
  term: Term,
  terms: readonly Term[],
  rng: Rng,
  exclusions: Map<string, Set<string>> = buildExclusionMap(terms),
): Question | null {
  const excluded = exclusions.get(term.id) ?? new Set<string>();
  const usable = (o: Term) => o.id !== term.id && !excluded.has(o.id) && o.meaningJa !== term.meaningJa;

  const picked: Term[] = [];
  const seenMeanings = new Set([term.meaningJa]);
  const take = (candidates: Term[]) => {
    for (const c of candidates) {
      if (picked.length >= 3) return;
      if (seenMeanings.has(c.meaningJa)) continue;
      seenMeanings.add(c.meaningJa);
      picked.push(c);
    }
  };
  take(shuffle(terms.filter((o) => usable(o) && o.category === term.category), rng));
  take(shuffle(terms.filter((o) => usable(o) && o.category !== term.category), rng));
  if (picked.length < 3) return null;

  const choices = shuffle(
    [term, ...picked].map((t) => ({ termId: t.id, text: t.meaningJa })),
    rng,
  );
  return { term, choices, correctIndex: choices.findIndex((c) => c.termId === term.id) };
}

export type QuizSet = {
  questions: Question[];
  poolSize: number; // 条件に合う用語の数
  skipped: string[]; // 4択を作れずに外した用語ID（本番データでは V-7 により発生しない）
};

/**
 * 用語リストからセットを作る（出題順はシャッフル）。
 * 誤答除外には、用語の除外リストに加えて、同じ類義語グループの組を使う（synonyms.md 7章）
 */
export function buildQuestions(
  pool: readonly Term[],
  allTerms: readonly Term[],
  count: number,
  rng: Rng,
  synonymPairs: readonly ExclusionPair[] = SYNONYM_EXCLUSION_PAIRS,
): QuizSet {
  const exclusions = buildExclusionMap(allTerms, synonymPairs);
  const questions: Question[] = [];
  const skipped: string[] = [];
  for (const term of shuffle(pool, rng)) {
    if (questions.length >= count) break;
    const q = buildChoices(term, allTerms, rng, exclusions);
    if (q) questions.push(q);
    else skipped.push(term.id);
  }
  if (skipped.length && process.env.NODE_ENV !== "production") {
    console.warn(`4択を作れない用語をセットから外しました: ${skipped.join(", ")}`);
  }
  return { questions, poolSize: pool.length, skipped };
}

export function buildQuizSet(
  terms: readonly Term[],
  setup: QuizSetup,
  source: PoolSource,
  rng: Rng,
): QuizSet {
  return buildQuestions(selectPool(terms, setup, source), terms, setup.count, rng);
}

export type AnswerRecord = { termId: string; chosenIndex: number; correct: boolean };

export function isCorrect(q: Question, chosenIndex: number): boolean {
  return chosenIndex === q.correctIndex;
}
