// Notion 類義語グループDB・類義語の表現DB → SynonymGroup への変換（docs/data-model.md 6.3）。
// 副作用のない関数だけを置く。
import { CATEGORY_IDS, categoryIdFromName } from "../src/data/categories";
import type { Formality, SynonymGroup, SynonymMember, Term } from "../src/data/types";
import {
  normalizeId,
  numberValue,
  PROP,
  PUBLISHED_STATUS,
  relationIds,
  selectName,
  statusOf,
  text,
  type NotionPage,
} from "./notion-mapper";

export const GROUP_PROP = {
  theme: "テーマ",
  id: "ID",
  commonMeaning: "共通の意味",
  tip: "使い分けのポイント",
  category: "カテゴリ",
} as const;

export const MEMBER_PROP = {
  expression: "表現",
  group: "グループ",
  term: "用語",
  order: "並び順",
  formality: "丁寧さ",
  usage: "使い分け",
  exampleEn: "例文",
  exampleJa: "例文の和訳",
} as const;

export const FORMALITY_BY_NAME: Record<string, Formality> = {
  くだけた: "casual",
  ふつう: "neutral",
  かしこまった: "formal",
};

export type SynonymMapResult = { groups: SynonymGroup[]; errors: string[]; warnings: string[] };

/**
 * 確認済みのグループと、その表現を変換する。
 * termPages は用語DBの全ページ（ステータスを問わない）、terms は確認済みの用語。
 */
export function mapSynonymPages(
  groupPages: readonly NotionPage[],
  memberPages: readonly NotionPage[],
  termPages: readonly NotionPage[],
  terms: readonly Term[],
): SynonymMapResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const published = new Set(terms.map((t) => t.id));
  const termIdByPage = new Map(termPages.map((p) => [normalizeId(p.id), text(p.properties[PROP.id])]));

  // 表現は、表現側の「グループ」リレーションで所属を決める（グループ側のリレーションは25件までしか返らないため）
  const membersByGroup = new Map<string, { order: number | null; member: SynonymMember; label: string }[]>();
  for (const p of memberPages) {
    const props = p.properties;
    const name = text(props[MEMBER_PROP.expression]);
    const groupRefs = relationIds(props[MEMBER_PROP.group]);
    if (groupRefs.length !== 1) {
      warnings.push(`[表現 ${name || p.id}] グループが ${groupRefs.length} 件指定されているため無視しました（1件だけ指定してください）`);
      continue;
    }
    const key = normalizeId(groupRefs[0]);
    const label = name || p.id;
    const termRefs = relationIds(props[MEMBER_PROP.term]);
    const member: SynonymMember = {
      formality: FORMALITY_BY_NAME[selectName(props[MEMBER_PROP.formality])] ?? ("" as Formality),
      usageJa: text(props[MEMBER_PROP.usage]),
    };
    if (termRefs.length > 1) errors.push(`SY-4 [表現 ${label}] 用語が ${termRefs.length} 件指定されています（1件だけ）`);
    if (termRefs.length >= 1) {
      const termId = termIdByPage.get(normalizeId(termRefs[0])) ?? "";
      member.termId = termId;
      if (!published.has(termId)) errors.push(`SY-4 [表現 ${label}] 用語 ${termId || termRefs[0]} が確認済みではありません`);
    } else if (name) {
      member.expression = name;
    }
    const exampleEn = text(props[MEMBER_PROP.exampleEn]);
    const exampleJa = text(props[MEMBER_PROP.exampleJa]);
    if (exampleEn) member.exampleEn = exampleEn;
    if (exampleJa) member.exampleJa = exampleJa;
    if (!membersByGroup.has(key)) membersByGroup.set(key, []);
    membersByGroup.get(key)!.push({ order: numberValue(props[MEMBER_PROP.order]), member, label });
  }

  const groups: SynonymGroup[] = [];
  for (const p of groupPages) {
    if (statusOf(p) !== PUBLISHED_STATUS) continue;
    const props = p.properties;
    const id = text(props[GROUP_PROP.id]);
    const label = id || p.id;
    const categoryName = selectName(props[GROUP_PROP.category]);
    const category = categoryIdFromName(categoryName);
    if (!category) {
      errors.push(`SY-1 [${label}] 不明なカテゴリ「${categoryName}」です`);
      continue;
    }
    const entries = membersByGroup.get(normalizeId(p.id)) ?? [];
    const orders = entries.map((e) => e.order);
    if (orders.some((o) => o === null)) errors.push(`SY-3 [${label}] 並び順が入っていない表現があります`);
    if (new Set(orders).size !== orders.length) errors.push(`SY-3 [${label}] 並び順が重複しています`);
    for (const e of entries) if (!e.member.formality) errors.push(`SY-1 [${label}] 表現 ${e.label} の丁寧さが入っていません`);
    entries.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    const group: SynonymGroup = {
      id,
      themeJa: text(props[GROUP_PROP.theme]),
      commonMeaningJa: text(props[GROUP_PROP.commonMeaning]),
      category,
      members: entries.map((e) => e.member),
    };
    const tip = text(props[GROUP_PROP.tip]);
    if (tip) group.tipJa = tip;
    groups.push(group);
  }
  return { groups: sortGroups(groups), errors, warnings };
}

/** カテゴリ順 → テーマ順（差分を読みやすくするため） */
export function sortGroups(groups: SynonymGroup[]): SynonymGroup[] {
  const order = new Map(CATEGORY_IDS.map((c, i) => [c, i]));
  return [...groups].sort(
    (a, b) => (order.get(a.category) ?? 99) - (order.get(b.category) ?? 99) || a.themeJa.localeCompare(b.themeJa, "ja"),
  );
}
