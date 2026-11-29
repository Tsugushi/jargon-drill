import type { CategoryId } from "./categories";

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
  regionalNoteJa?: string;
  related?: string[];
  distractorExclusions?: string[];
};

export type TermsFile = {
  schemaVersion: 1;
  generatedAt: string;
  terms: Term[];
};
