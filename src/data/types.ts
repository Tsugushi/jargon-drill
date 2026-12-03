import type { CategoryId } from "./categories";
import type { Difficulty } from "./difficulty";

// 用語（docs/data-model.md 2.1）
export type Term = {
  id: string;
  term: string;
  meaningJa: string;
  generalMeaningJa?: string;
  nuanceJa: string;
  exampleEn: string;
  exampleJa: string;
  category: CategoryId;
  important: boolean;
  difficulty?: Difficulty; // Ph2.0。公開までの移行期間は省略可（data-model.md V-10）
  regionalNoteJa?: string;
  related?: string[];
  distractorExclusions?: string[];
};

/** 用語の索引（data-model.md 2.5）。ホームはこれだけを読み、全用語は読まない（ADR 0007） */
export type TermFacet = Pick<Term, "id" | "category" | "important" | "difficulty">;

/** 出題用の索引（data-model.md 2.7）。クイズ画面は初回にこれだけを読む（ADR 0007 の改訂） */
export type QuizTerm = Pick<Term, "id" | "term" | "meaningJa" | "category" | "important" | "difficulty" | "distractorExclusions">;

/** 解説（data-model.md 2.7）。クイズ画面は最初の問題を表示した直後に読む */
export type TermDetail = Pick<Term, "nuanceJa" | "exampleEn" | "exampleJa" | "generalMeaningJa" | "regionalNoteJa" | "related">;

export type QuizTermsFile = { terms: QuizTerm[] };
export type TermDetailsFile = { details: Record<string, TermDetail> };

export type TermsFile = {
  schemaVersion: 1;
  generatedAt: string;
  terms: Term[];
};

// ストーリー（docs/data-model.md 5.1・F-15）
export type StoryInline =
  | { kind: "text"; text: string }
  | { kind: "term"; termId: string; text: string }; // text は表示する表記

export type StoryBlock =
  | { kind: "para"; inlines: StoryInline[] } // 地の文の段落
  | { kind: "line"; speaker: string; en: StoryInline[]; ja: string }; // 台詞（英文と和訳）

export type Story = {
  id: string;
  number: number;
  title: string;
  category: CategoryId;
  setupJa: string;
  body: StoryBlock[]; // 区切り線の前
  punchline: StoryBlock[]; // 区切り線の後ろ（オチ）
  termIds: string[]; // 登場する用語ID（初出の順、重複なし）
};

export type StoriesFile = {
  schemaVersion: 1;
  generatedAt: string;
  stories: Story[];
};

// 類義語グループ（docs/data-model.md 6.1・F-16）
export const FORMALITIES = ["casual", "neutral", "formal"] as const;
export type Formality = (typeof FORMALITIES)[number]; // くだけた／ふつう／かしこまった

export type SynonymMember = {
  termId?: string; // 収録語の用語ID
  expression?: string; // 収録外の表現（termId とどちらか一方だけ）
  formality: Formality;
  usageJa: string;
  exampleEn?: string; // 収録外は必須
  exampleJa?: string; // exampleEn と対で書く
};

export type SynonymGroup = {
  id: string;
  themeJa: string;
  commonMeaningJa: string;
  tipJa?: string;
  category: CategoryId;
  members: SynonymMember[]; // 2〜5、表示順
};

export type SynonymsFile = {
  schemaVersion: 1;
  generatedAt: string;
  groups: SynonymGroup[];
};

/** 同じ類義語グループの収録語の組（data-model.md 6.4）。各組は辞書順、全体も辞書順 */
export type SynonymExclusionsFile = {
  schemaVersion: 1;
  pairs: [string, string][];
};
