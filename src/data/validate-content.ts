// ストーリー・類義語グループの検証（docs/data-model.md 5.4 の SR-1〜8、6.5 の SY-1〜9）。
// 同期スクリプトとユニットテストからのみ使う（zod はアプリの実行時バンドルに含めない）。
import { z } from "zod";
import { CATEGORY_IDS } from "./categories";
import { deriveSynonymPairs } from "./exclusions";
import { storyTextLength } from "./story-text";
import { FORMALITIES, type StoriesFile, type Story, type SynonymExclusionsFile, type SynonymGroup, type SynonymsFile, type Term } from "./types";
import type { ValidationResult } from "./validate";

const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const nonEmpty = z.string().trim().min(1);

export const STORY_TERMS_MIN = 4;
export const STORY_TERMS_MAX = 6;
export const STORY_CHARS_MIN = 800;
export const STORY_CHARS_MAX = 1200;
export const GROUP_MEMBERS_MIN = 2;
export const GROUP_MEMBERS_MAX = 5;

const inlineSchema = z.union([
  z.object({ kind: z.literal("text"), text: z.string().min(1) }),
  z.object({ kind: z.literal("term"), termId: z.string().regex(ID_PATTERN), text: nonEmpty }),
]);
const blockSchema = z.union([
  z.object({ kind: z.literal("para"), inlines: z.array(inlineSchema).min(1) }),
  z.object({ kind: z.literal("line"), speaker: nonEmpty, en: z.array(inlineSchema).min(1), ja: nonEmpty }),
]);
const storySchema = z.object({
  id: z.string().regex(ID_PATTERN, "SR-2: id は小文字英数字とハイフンのみ"),
  number: z.number().int().min(1, "SR-2: 番号は1以上の整数"),
  title: nonEmpty,
  category: z.enum(CATEGORY_IDS),
  setupJa: nonEmpty,
  body: z.array(blockSchema).min(1, "SR-1: 本文が空です"),
  punchline: z.array(blockSchema).min(1, "SR-1: オチ（区切り線の後ろ）が空です"),
  termIds: z.array(z.string()),
});
const storiesFileSchema = z.object({ schemaVersion: z.literal(1), generatedAt: z.string(), stories: z.array(storySchema) });

const memberSchema = z.object({
  termId: z.string().regex(ID_PATTERN).optional(),
  expression: nonEmpty.optional(),
  formality: z.enum(FORMALITIES),
  usageJa: nonEmpty,
  exampleEn: nonEmpty.optional(),
  exampleJa: nonEmpty.optional(),
});
const groupSchema = z.object({
  id: z.string().regex(ID_PATTERN, "SY-2: id は小文字英数字とハイフンのみ"),
  themeJa: nonEmpty,
  commonMeaningJa: nonEmpty,
  tipJa: nonEmpty.optional(),
  category: z.enum(CATEGORY_IDS),
  members: z.array(memberSchema),
});
const synonymsFileSchema = z.object({ schemaVersion: z.literal(1), generatedAt: z.string(), groups: z.array(groupSchema) });
const exclusionsFileSchema = z.object({
  schemaVersion: z.literal(1),
  pairs: z.array(z.tuple([z.string(), z.string()])),
});

export type ContentOptions = {
  /** 画面を公開した後は true（SR-8・SY-8：静的生成に1件以上必要） */
  requireAtLeastOne?: boolean;
};

const schemaIssues = (r: z.ZodSafeParseResult<unknown>, label: string, prefix: string) =>
  r.success ? [] : r.error.issues.map((i) => `${prefix} [${label}] ${i.path.join(".")}: ${i.message}`);

/** SR-1〜SR-8。terms は確認済みの用語（記法の参照先） */
export function validateStories(stories: readonly Story[], terms: readonly Term[], opts: ContentOptions = {}): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const termIds = new Set(terms.map((t) => t.id));

  stories.forEach((s, i) => errors.push(...schemaIssues(storySchema.safeParse(s), s?.id ?? String(i), "SR-1/SR-2")));

  const ids = new Set<string>();
  const numbers = new Set<number>();
  for (const s of stories) {
    if (ids.has(s.id)) errors.push(`SR-2 [${s.id}] id が重複しています`);
    if (numbers.has(s.number)) errors.push(`SR-2 [${s.id}] 番号 ${s.number} が重複しています`);
    ids.add(s.id);
    numbers.add(s.number);

    const used: string[] = [];
    for (const b of [...s.body, ...s.punchline]) {
      const inlines = b.kind === "para" ? b.inlines : b.en;
      for (const inl of inlines) if (inl.kind === "term" && !used.includes(inl.termId)) used.push(inl.termId);
    }
    for (const id of used) if (!termIds.has(id)) errors.push(`SR-5 [${s.id}] 用語 ${id} は確認済みの用語にありません`);
    if (JSON.stringify(used) !== JSON.stringify(s.termIds)) errors.push(`SR-5 [${s.id}] termIds が本文の記法と一致しません`);
    if (used.length < STORY_TERMS_MIN || used.length > STORY_TERMS_MAX)
      errors.push(`SR-6 [${s.id}] 登場する用語が ${used.length} 語です（${STORY_TERMS_MIN}〜${STORY_TERMS_MAX}語）`);

    const chars = storyTextLength(s);
    if (chars < STORY_CHARS_MIN || chars > STORY_CHARS_MAX)
      warnings.push(`SR-7 [${s.id}] 本文とオチが ${chars} 字です（目安 ${STORY_CHARS_MIN}〜${STORY_CHARS_MAX}字）`);
    if (![...s.body, ...s.punchline].some((b) => b.kind === "line")) warnings.push(`SR-7 [${s.id}] 台詞がありません`);
  }

  if (stories.length === 0) {
    const msg = "SR-8 確認済みのストーリーが1話もありません";
    if (opts.requireAtLeastOne) errors.push(msg);
    else warnings.push(msg);
  }
  return { errors, warnings };
}

/** SY-1〜SY-6、SY-8、SY-9（SY-7 は validateTerms に組を渡して確認する） */
export function validateSynonyms(groups: readonly SynonymGroup[], terms: readonly Term[], opts: ContentOptions = {}): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const termIds = new Set(terms.map((t) => t.id));
  const termByText = new Map(terms.map((t) => [t.term.toLowerCase(), t.id]));

  groups.forEach((g, i) => errors.push(...schemaIssues(groupSchema.safeParse(g), g?.id ?? String(i), "SY-1/SY-2")));

  const ids = new Set<string>();
  for (const g of groups) {
    if (ids.has(g.id)) errors.push(`SY-2 [${g.id}] id が重複しています`);
    ids.add(g.id);
    const n = g.members.length;
    if (n < GROUP_MEMBERS_MIN || n > GROUP_MEMBERS_MAX)
      errors.push(`SY-3 [${g.id}] 表現が ${n} 個です（${GROUP_MEMBERS_MIN}〜${GROUP_MEMBERS_MAX}個）`);

    const seen = new Set<string>();
    g.members.forEach((m, i) => {
      const label = `${g.id} #${i + 1}`;
      if (Boolean(m.termId) === Boolean(m.expression))
        errors.push(`SY-4 [${label}] termId と expression のどちらか一方だけを持つ必要があります`);
      if (m.termId && !termIds.has(m.termId)) errors.push(`SY-4 [${label}] 用語 ${m.termId} は確認済みの用語にありません`);
      if (Boolean(m.exampleEn) !== Boolean(m.exampleJa)) errors.push(`SY-5 [${label}] 例文と和訳は対で書く必要があります`);
      if (m.expression && !m.exampleEn) errors.push(`SY-5 [${label}] 収録外の表現 ${m.expression} に例文がありません`);
      const key = m.termId ? `t:${m.termId}` : `e:${(m.expression ?? "").toLowerCase()}`;
      if (seen.has(key)) errors.push(`SY-6 [${label}] 同じ表現が2回入っています`);
      seen.add(key);
      const same = m.expression ? termByText.get(m.expression.toLowerCase()) : undefined;
      if (same) warnings.push(`SY-9 [${label}] 収録外の表現 ${m.expression} は収録語 ${same} と同じです（用語で指してください）`);
    });
  }

  if (groups.length === 0) {
    const msg = "SY-8 確認済みの類義語グループが1つもありません";
    if (opts.requireAtLeastOne) errors.push(msg);
    else warnings.push(msg);
  }
  return { errors, warnings };
}

const fileIssues = (r: z.ZodSafeParseResult<unknown>) =>
  r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);

export function validateStoriesFile(data: unknown, terms: readonly Term[], opts?: ContentOptions): ValidationResult {
  const r = storiesFileSchema.safeParse(data);
  if (!r.success) return { errors: fileIssues(r), warnings: [] };
  return validateStories((r.data as StoriesFile).stories, terms, opts);
}

export function validateSynonymsFile(data: unknown, terms: readonly Term[], opts?: ContentOptions): ValidationResult {
  const r = synonymsFileSchema.safeParse(data);
  if (!r.success) return { errors: fileIssues(r), warnings: [] };
  return validateSynonyms((r.data as SynonymsFile).groups, terms, opts);
}

/** synonym-exclusions.json が synonyms.json から導いた組と一致するか（手で編集されていないか） */
export function validateSynonymExclusionsFile(data: unknown, groups: readonly SynonymGroup[]): ValidationResult {
  const r = exclusionsFileSchema.safeParse(data);
  if (!r.success) return { errors: fileIssues(r), warnings: [] };
  const expected = deriveSynonymPairs(groups);
  const actual = (r.data as SynonymExclusionsFile).pairs;
  return JSON.stringify(actual) === JSON.stringify(expected)
    ? { errors: [], warnings: [] }
    : { errors: ["synonym-exclusions.json が synonyms.json から導いた組と一致しません（同期スクリプトで作り直してください）"], warnings: [] };
}
