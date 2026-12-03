// 用語・ストーリー・類義語をまとめて組み立て、検証する（ADR 0006）。副作用のない関数だけを置く。
// 1件でもエラーがあれば、どのファイルも書き出さない（files = null）。
import { deriveSynonymPairs } from "../src/data/exclusions";
import { splitTerms } from "../src/data/term-split";
import type { StoriesFile, Story, QuizTermsFile, SynonymExclusionsFile, SynonymGroup, SynonymsFile, TermDetailsFile, TermsFile } from "../src/data/types";
import { validateStories, validateSynonyms, type ContentOptions } from "../src/data/validate-content";
import { buildTermsFile, mapPagesToTerms, type NotionPage } from "./notion-mapper";
import { mapStoryPages, type StoryPage } from "./story-mapper";
import { mapSynonymPages } from "./synonym-mapper";

export type ContentInput = {
  termPages: NotionPage[];
  /** null = 環境変数が未設定で取得しなかった（既存の stories.json をそのまま使う） */
  storyPages: StoryPage[] | null;
  /** null = 環境変数が未設定で取得しなかった（既存の synonyms.json をそのまま使う） */
  synonymPages: { groupPages: NotionPage[]; memberPages: NotionPage[] } | null;
};

export type PreviousFiles = {
  terms: TermsFile | null;
  stories: StoriesFile | null;
  synonyms: SynonymsFile | null;
};

export type ContentFiles = {
  terms: TermsFile;
  stories: StoriesFile;
  synonyms: SynonymsFile;
  exclusions: SynonymExclusionsFile;
  /** terms.json から作る出題用の索引と解説（data-model.md 2.7） */
  quizTerms: QuizTermsFile;
  termDetails: TermDetailsFile;
};

export type ContentResult = {
  files: ContentFiles | null;
  changed: { terms: boolean; stories: boolean; synonyms: boolean };
  counts: { terms: number; stories: number; groups: number; pairs: number };
  errors: string[];
  warnings: string[];
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** 画面を公開したコンテンツは requireAtLeastOne: true（SR-8・SY-8：静的生成に1件以上必要） */
export type BuildOptions = { stories?: ContentOptions; synonyms?: ContentOptions };

export function buildContent(
  input: ContentInput,
  previous: PreviousFiles,
  now: string,
  opts: BuildOptions = {},
): ContentResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. 類義語（用語の V-7 に組が必要なので先に作る）。参照先は確認済みの用語
  const publishedTerms = mapPagesToTerms(input.termPages).terms;

  let groups: SynonymGroup[];
  if (input.synonymPages) {
    const r = mapSynonymPages(input.synonymPages.groupPages, input.synonymPages.memberPages, input.termPages, publishedTerms);
    groups = r.groups;
    errors.push(...r.errors);
    warnings.push(...r.warnings);
  } else {
    groups = previous.synonyms?.groups ?? [];
    warnings.push("類義語のデータソースIDが未設定のため、既存の synonyms.json をそのまま使います");
  }
  const pairs = deriveSynonymPairs(groups);

  // 2. 用語（類義語の組も誤答除外に含めて V-7 を確認する＝SY-7）
  const termsResult = buildTermsFile(input.termPages, previous.terms, now, pairs);
  errors.push(...termsResult.errors);
  warnings.push(...termsResult.warnings);
  const terms = publishedTerms;

  // 3. ストーリー
  let stories: Story[];
  if (input.storyPages) {
    const r = mapStoryPages(input.storyPages, terms);
    stories = r.stories;
    errors.push(...r.errors);
    warnings.push(...r.warnings);
  } else {
    stories = previous.stories?.stories ?? [];
    warnings.push("ストーリーのデータソースIDが未設定のため、既存の stories.json をそのまま使います");
  }

  // 4. 用語を参照する検証（既存ファイルを使う場合も、用語の変更で参照が切れていないか確認する）
  const vs = validateStories(stories, terms, opts.stories);
  const vg = validateSynonyms(groups, terms, opts.synonyms);
  errors.push(...vs.errors, ...vg.errors);
  warnings.push(...vs.warnings, ...vg.warnings);

  const changed = {
    terms: termsResult.changed,
    stories: !previous.stories || !same(previous.stories.stories, stories),
    synonyms: !previous.synonyms || !same(previous.synonyms.groups, groups),
  };
  const counts = { terms: terms.length, stories: stories.length, groups: groups.length, pairs: pairs.length };
  const uniqueErrors = [...new Set(errors)];
  if (uniqueErrors.length || !termsResult.file) {
    return { files: null, changed, counts, errors: uniqueErrors, warnings: [...new Set(warnings)] };
  }

  const split = splitTerms(termsResult.file.terms);
  // 内容が前回と同じなら generatedAt を維持し、無駄な差分を出さない
  const files: ContentFiles = {
    terms: termsResult.file,
    stories: {
      schemaVersion: 1,
      generatedAt: changed.stories || !previous.stories ? now : previous.stories.generatedAt,
      stories,
    },
    synonyms: {
      schemaVersion: 1,
      generatedAt: changed.synonyms || !previous.synonyms ? now : previous.synonyms.generatedAt,
      groups,
    },
    exclusions: { schemaVersion: 1, pairs },
    quizTerms: split.quiz,
    termDetails: split.details,
  };
  return { files, changed, counts, errors: [], warnings: [...new Set(warnings)] };
}
