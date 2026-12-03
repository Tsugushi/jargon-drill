// 用語データを「出題用の索引」と「解説」に分ける／合わせる（data-model.md 2.7、ADR 0007 の改訂）
import type { QuizTerm, QuizTermsFile, Term, TermDetail, TermDetailsFile } from "./types";

/** 値がない省略可能な項目はキーごと出さない（terms.json と同じ形にする） */
function pick<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Pick<T, K> {
  const out = {} as Pick<T, K>;
  for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
  return out;
}

const QUIZ_KEYS = ["id", "term", "meaningJa", "category", "important", "difficulty", "distractorExclusions"] as const;
const DETAIL_KEYS = ["nuanceJa", "exampleEn", "exampleJa", "generalMeaningJa", "regionalNoteJa", "related"] as const;

export function splitTerms(terms: readonly Term[]): { quiz: QuizTermsFile; details: TermDetailsFile } {
  return {
    quiz: { terms: terms.map((t) => pick(t, QUIZ_KEYS) as QuizTerm) },
    details: { details: Object.fromEntries(terms.map((t) => [t.id, pick(t, DETAIL_KEYS) as TermDetail])) },
  };
}

export function joinTerm(q: QuizTerm, d: TermDetail): Term {
  return { ...q, ...d };
}
