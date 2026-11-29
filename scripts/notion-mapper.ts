// Notion用語DBのページ → Term への変換（docs/data-model.md 3章）。副作用のない関数だけを置く。
import { categoryIdFromName, CATEGORY_IDS } from "../src/data/categories";
import type { Term } from "../src/data/types";

// Notion API のプロパティ値のうち、ここで使う形だけを定義する
type RichText = { plain_text: string };
export type NotionProperty =
  | { type: "title"; title: RichText[] }
  | { type: "rich_text"; rich_text: RichText[] }
  | { type: "select"; select: { name: string } | null }
  | { type: "checkbox"; checkbox: boolean }
  | { type: "relation"; relation: { id: string }[] }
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
  regional: "地域差",
  related: "類義語・関連表現",
  exclusions: "誤答除外",
  status: "ステータス",
} as const;

export const PUBLISHED_STATUS = "確認済み";

function text(p: NotionProperty | undefined): string {
  if (!p) return "";
  if (p.type === "title") return (p as { title: RichText[] }).title.map((t) => t.plain_text).join("").trim();
  if (p.type === "rich_text")
    return (p as { rich_text: RichText[] }).rich_text.map((t) => t.plain_text).join("").trim();
  return "";
}

function selectName(p: NotionProperty | undefined): string {
  return p?.type === "select" ? ((p as { select: { name: string } | null }).select?.name ?? "") : "";
}

function checkbox(p: NotionProperty | undefined): boolean {
  return p?.type === "checkbox" ? Boolean((p as { checkbox: boolean }).checkbox) : false;
}

function relationIds(p: NotionProperty | undefined): string[] {
  return p?.type === "relation" ? (p as { relation: { id: string }[] }).relation.map((r) => r.id) : [];
}

const normalizeId = (id: string) => id.replace(/-/g, "");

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

  const terms: Term[] = published.map((p) => {
    const props = p.properties;
    const id = text(props[PROP.id]);
    const categoryName = selectName(props[PROP.category]);
    const category = categoryIdFromName(categoryName);
    if (!category) warnings.push(`[${id}] 不明なカテゴリ: ${categoryName}`);

    const exclusions: string[] = [];
    for (const rel of relationIds(props[PROP.exclusions])) {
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
      category: category ?? (categoryName as (typeof CATEGORY_IDS)[number]),
      important: checkbox(props[PROP.important]),
    };
    const general = text(props[PROP.general]);
    if (general) term.generalMeaningJa = general;
    const regional = text(props[PROP.regional]);
    if (regional) term.regionalNoteJa = regional;
    if (related.length) term.related = related;
    if (exclusions.length) term.distractorExclusions = [...new Set(exclusions)].sort();
    return term;
  });

  return { terms: sortTerms(terms), warnings };
}

/** カテゴリ順 → id 順（差分を読みやすくするため） */
export function sortTerms(terms: Term[]): Term[] {
  const order = new Map(CATEGORY_IDS.map((c, i) => [c, i]));
  return [...terms].sort(
    (a, b) => (order.get(a.category) ?? 99) - (order.get(b.category) ?? 99) || a.id.localeCompare(b.id),
  );
}
