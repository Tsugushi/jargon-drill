// Notion用語DBのページ → Term への変換（docs/data-model.md 3章）。副作用のない関数だけを置く。
import { categoryIdFromName, CATEGORY_IDS } from "../src/data/categories";
import { difficultyIdFromName } from "../src/data/difficulty";
import type { ExclusionPair } from "../src/data/exclusions";
import type { Term, TermsFile } from "../src/data/types";
import { validateTerms } from "../src/data/validate";

export const RELATION_LIMIT = 25;

// Notion API のプロパティ値のうち、ここで使う形だけを定義する
type RichText = { plain_text: string };
export type NotionProperty =
  | { type: "title"; title: RichText[] }
  | { type: "rich_text"; rich_text: RichText[] }
  | { type: "select"; select: { name: string } | null }
  | { type: "checkbox"; checkbox: boolean }
  | { type: "relation"; relation: { id: string }[] }
  | { type: "number"; number: number | null }
  | { type: string; [key: string]: unknown };

export type NotionPage = { id: string; properties: Record<string, NotionProperty> };

export const PROP = {
  term: "用語",
  id: "ID",
  meaning: "ビジネスでの意味",
  general: "一般的な意味",
  nuance: "ニュアンス・注意点",
  exampleEn: "例文",
  exampleJa: "例文の和訳",
  category: "カテゴリ",
  important: "重要",
  difficulty: "難易度", // Ph2.0
  regional: "地域差",
  related: "類義語・関連表現",
  exclusions: "誤答除外",
  status: "ステータス",
} as const;

export const PUBLISHED_STATUS = "確認済み";

export function text(p: NotionProperty | undefined): string {
  if (!p) return "";
  if (p.type === "title") return (p as { title: RichText[] }).title.map((t) => t.plain_text).join("").trim();
  if (p.type === "rich_text")
    return (p as { rich_text: RichText[] }).rich_text.map((t) => t.plain_text).join("").trim();
  return "";
}

export function selectName(p: NotionProperty | undefined): string {
  return p?.type === "select" ? ((p as { select: { name: string } | null }).select?.name ?? "") : "";
}

export function checkbox(p: NotionProperty | undefined): boolean {
  return p?.type === "checkbox" ? Boolean((p as { checkbox: boolean }).checkbox) : false;
}

export function relationIds(p: NotionProperty | undefined): string[] {
  return p?.type === "relation" ? (p as { relation: { id: string }[] }).relation.map((r) => r.id) : [];
}

export function numberValue(p: NotionProperty | undefined): number | null {
  return p?.type === "number" ? ((p as { number: number | null }).number ?? null) : null;
}

export const normalizeId = (id: string) => id.replace(/-/g, "");

export function statusOf(page: NotionPage): string {
  return selectName(page.properties[PROP.status]);
}

export type MapResult = { terms: Term[]; warnings: string[] };

/**
 * 確認済みのページだけを Term に変換する。
 * 誤答除外の相手が出力対象外（下書き・確認待ち）の場合は、取り除いて警告を返す（V-4 の運用ルール）。
 */
export function mapPagesToTerms(pages: readonly NotionPage[]): MapResult {
  const warnings: string[] = [];
  const published = pages.filter((p) => statusOf(p) === PUBLISHED_STATUS);

  const termIdByPageId = new Map<string, string>();
  for (const p of published) termIdByPageId.set(normalizeId(p.id), text(p.properties[PROP.id]));
  const anyTermIdByPageId = new Map<string, string>();
  for (const p of pages) anyTermIdByPageId.set(normalizeId(p.id), text(p.properties[PROP.id]));

  const terms: Term[] = [];
  for (const p of published) {
    const props = p.properties;
    const id = text(props[PROP.id]);
    const categoryName = selectName(props[PROP.category]);
    const category = categoryIdFromName(categoryName);
    if (!category) {
      warnings.push(`[${id}] 不明なカテゴリ「${categoryName}」のため、この用語は書き出しません`);
      continue;
    }

    const relations = relationIds(props[PROP.exclusions]);
    // Notion API はページのリレーションを最大25件までしか返さない
    if (relations.length >= RELATION_LIMIT) {
      warnings.push(`[${id}] 誤答除外が${RELATION_LIMIT}件以上あり、一部を取得できていない可能性があります`);
    }
    const exclusions: string[] = [];
    for (const rel of relations) {
      const target = termIdByPageId.get(normalizeId(rel));
      if (target) exclusions.push(target);
      else
        warnings.push(
          `[${id}] 誤答除外の相手 ${anyTermIdByPageId.get(normalizeId(rel)) ?? rel} は確認済みでないため除外しました`,
        );
    }

    const related = text(props[PROP.related])
      .split(/[,、]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const term: Term = {
      id,
      term: text(props[PROP.term]),
      meaningJa: text(props[PROP.meaning]),
      nuanceJa: text(props[PROP.nuance]),
      exampleEn: text(props[PROP.exampleEn]),
      exampleJa: text(props[PROP.exampleJa]),
      category,
      important: checkbox(props[PROP.important]),
    };
    // 難易度（Ph2.0）：空欄は「なし」（移行期間。V-10）。不明な表示名は書き出さずに警告する
    const difficultyLabel = selectName(props[PROP.difficulty]);
    if (difficultyLabel) {
      const difficulty = difficultyIdFromName(difficultyLabel);
      if (difficulty) term.difficulty = difficulty;
      else warnings.push(`[${id}] 不明な難易度「${difficultyLabel}」のため、難易度なしとして扱います`);
    }
    const general = text(props[PROP.general]);
    if (general) term.generalMeaningJa = general;
    const regional = text(props[PROP.regional]);
    if (regional) term.regionalNoteJa = regional;
    if (related.length) term.related = related;
    if (exclusions.length) term.distractorExclusions = [...new Set(exclusions)].sort();
    terms.push(term);
  }

  return { terms: sortTerms(terms), warnings };
}

export type SyncResult = {
  file: TermsFile | null; // 検証エラーがあれば null（書き出さない）
  changed: boolean; // 前回から用語の内容が変わったか
  errors: string[];
  warnings: string[];
};

/**
 * 同期の判定部分（書き出し以外）。検証エラーがあれば file=null。
 * 用語の内容が前回と同じなら generatedAt を維持し、無駄な差分を出さない。
 */
export function buildTermsFile(
  pages: readonly NotionPage[],
  previous: TermsFile | null,
  now: string,
  synonymPairs: readonly ExclusionPair[] = [],
): SyncResult {
  const { terms, warnings } = mapPagesToTerms(pages);
  const v = validateTerms(terms, synonymPairs);
  const allWarnings = [...warnings, ...v.warnings];
  if (v.errors.length) return { file: null, changed: false, errors: v.errors, warnings: allWarnings };
  const changed = !previous || JSON.stringify(previous.terms) !== JSON.stringify(terms);
  const generatedAt = changed || !previous ? now : previous.generatedAt;
  return { file: { schemaVersion: 1, generatedAt, terms }, changed, errors: [], warnings: allWarnings };
}

/** カテゴリ順 → id 順（差分を読みやすくするため） */
export function sortTerms(terms: Term[]): Term[] {
  const order = new Map(CATEGORY_IDS.map((c, i) => [c, i]));
  return [...terms].sort(
    (a, b) => (order.get(a.category) ?? 99) - (order.get(b.category) ?? 99) || a.id.localeCompare(b.id),
  );
}
