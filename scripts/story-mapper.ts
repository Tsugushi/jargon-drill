// Notion ストーリーDBのページと本文ブロック → Story への変換（docs/data-model.md 5章、features/stories.md 4章）。
// 副作用のない関数だけを置く。
import { categoryIdFromName } from "../src/data/categories";
import type { Story, StoryBlock, StoryInline, Term } from "../src/data/types";
import { numberValue, PUBLISHED_STATUS, selectName, statusOf, text, type NotionPage } from "./notion-mapper";

export const STORY_PROP = {
  title: "タイトル",
  id: "ID",
  number: "番号",
  category: "カテゴリ",
  setup: "場面設定",
} as const;

/** ページ本文のブロックのうち、変換に使う形だけ（type と、rich_text をつないだ文字列） */
export type NotionBlock = { type: string; text: string };
export type StoryPage = { page: NotionPage; blocks: NotionBlock[] };

const MARK = /\[\[([^[\]|]*)(?:\|([^[\]]*))?\]\]/g;

/** `[[用語ID]]` `[[用語ID|表記]]` を含む文字列を、テキストと用語の並びに変換する */
export function parseInlines(source: string, termById: ReadonlyMap<string, Term>, errors: string[], label: string): StoryInline[] {
  const inlines: StoryInline[] = [];
  let last = 0;
  const pushText = (s: string) => {
    if (!s) return;
    if (s.includes("[[") || s.includes("]]")) errors.push(`SR-5 [${label}] 用語の記法が閉じていません: ${s.trim().slice(0, 40)}`);
    inlines.push({ kind: "text", text: s });
  };
  for (const m of source.matchAll(MARK)) {
    pushText(source.slice(last, m.index));
    last = m.index + m[0].length;
    const id = m[1].trim();
    const term = termById.get(id);
    if (!term) {
      errors.push(`SR-5 [${label}] [[${id}]] は確認済みの用語にありません`);
      continue;
    }
    inlines.push({ kind: "term", termId: id, text: m[2]?.trim() || term.term });
  }
  pushText(source.slice(last));
  return inlines;
}

/** 本文ブロック → 本文とオチ（SR-3・SR-4・SR-5） */
export function parseStoryBlocks(blocks: readonly NotionBlock[], termById: ReadonlyMap<string, Term>, label: string) {
  const errors: string[] = [];
  const body: StoryBlock[] = [];
  const punchline: StoryBlock[] = [];
  let dividers = 0;
  for (const b of blocks) {
    const target = dividers === 0 ? body : punchline;
    if (b.type === "divider") {
      dividers++;
      continue;
    }
    if (b.type === "paragraph") {
      if (!b.text.trim()) continue; // 空の段落は無視する
      target.push({ kind: "para", inlines: parseInlines(b.text.trim(), termById, errors, label) });
      continue;
    }
    if (b.type === "quote") {
      const lines = b.text.split("\n").map((l) => l.trim()).filter(Boolean);
      const first = lines[0] ?? "";
      const sep = first.includes("：") ? first.indexOf("：") : first.indexOf(":");
      const speaker = sep > 0 ? first.slice(0, sep).trim() : "";
      const en = sep > 0 ? first.slice(sep + 1).trim() : "";
      if (lines.length !== 2 || !speaker || !en) {
        errors.push(`SR-4 [${label}] 台詞は「話し手：英文」と和訳の2行で書いてください: ${b.text.slice(0, 40)}`);
        continue;
      }
      target.push({ kind: "line", speaker, en: parseInlines(en, termById, errors, label), ja: lines[1] });
      continue;
    }
    errors.push(`SR-3 [${label}] 使えないブロック（${b.type}）があります。段落・引用・区切り線だけを使ってください`);
  }
  if (dividers !== 1) errors.push(`SR-3 [${label}] 区切り線は1本だけ必要です（${dividers}本）`);

  const termIds: string[] = [];
  for (const blk of [...body, ...punchline]) {
    for (const inl of blk.kind === "para" ? blk.inlines : blk.en) {
      if (inl.kind === "term" && !termIds.includes(inl.termId)) termIds.push(inl.termId);
    }
  }
  return { body, punchline, termIds, errors };
}

export type StoryMapResult = { stories: Story[]; errors: string[]; warnings: string[] };

/** 確認済みのストーリーだけを変換する。terms は確認済みの用語（記法の参照先） */
export function mapStoryPages(pages: readonly StoryPage[], terms: readonly Term[]): StoryMapResult {
  const termById = new Map(terms.map((t) => [t.id, t]));
  const errors: string[] = [];
  const stories: Story[] = [];
  for (const { page, blocks } of pages) {
    if (statusOf(page) !== PUBLISHED_STATUS) continue;
    const props = page.properties;
    const id = text(props[STORY_PROP.id]);
    const label = id || page.id;
    const categoryName = selectName(props[STORY_PROP.category]);
    const category = categoryIdFromName(categoryName);
    if (!category) {
      errors.push(`SR-1 [${label}] 不明なカテゴリ「${categoryName}」です`);
      continue;
    }
    const parsed = parseStoryBlocks(blocks, termById, label);
    errors.push(...parsed.errors);
    stories.push({
      id,
      number: numberValue(props[STORY_PROP.number]) ?? 0,
      title: text(props[STORY_PROP.title]),
      category,
      setupJa: text(props[STORY_PROP.setup]),
      body: parsed.body,
      punchline: parsed.punchline,
      termIds: parsed.termIds,
    });
  }
  stories.sort((a, b) => a.number - b.number || a.id.localeCompare(b.id));
  return { stories, errors, warnings: [] };
}
