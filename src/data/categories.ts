// カテゴリ定義（docs/data-model.md 1章）。IDは学習履歴やURLに使うため変更しない。
export const CATEGORY_IDS = [
  "meeting",
  "deliverables",
  "strategy",
  "project-management",
  "communication",
  "tech-data",
  "idioms",
  "business-usage",
  "system-dev", // Ph2.0
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export type Category = {
  id: CategoryId;
  name: string; // 表示名（Notionのセレクト名と同じ）
  shortName: string; // チップ用の短い表示名
};

export const CATEGORIES: readonly Category[] = [
  { id: "meeting", name: "会議・ディスカッション", shortName: "会議" },
  { id: "deliverables", name: "資料・成果物", shortName: "資料" },
  { id: "strategy", name: "戦略・コンサルティング", shortName: "戦略" },
  { id: "project-management", name: "プロジェクトマネジメント", shortName: "PM" },
  { id: "communication", name: "判断・合意形成・コミュニケーション", shortName: "合意形成" },
  { id: "tech-data", name: "IT・AI・データコンサルティング", shortName: "IT・AI・データ" },
  { id: "idioms", name: "頻出の慣用表現", shortName: "慣用表現" },
  { id: "business-usage", name: "普通の単語のビジネス用法", shortName: "普通の単語" },
  { id: "system-dev", name: "システム設計・開発", shortName: "開発" },
];

const byId = new Map(CATEGORIES.map((c) => [c.id, c]));
const byName = new Map(CATEGORIES.map((c) => [c.name, c]));

export function getCategory(id: CategoryId): Category {
  const c = byId.get(id);
  if (!c) throw new Error(`Unknown category: ${id}`);
  return c;
}

export function categoryIdFromName(name: string): CategoryId | undefined {
  return byName.get(name)?.id;
}

export function isCategoryId(value: string): value is CategoryId {
  return byId.has(value as CategoryId);
}
