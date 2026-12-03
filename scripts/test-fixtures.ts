// スクリプトのユニットテスト用の Notion ページ（API の形のうち変換に使う部分だけ）
import type { NotionPage } from "./notion-mapper";
import type { NotionBlock, StoryPage } from "./story-mapper";

export const rt = (s: string) => ({ type: "rich_text", rich_text: s ? [{ plain_text: s }] : [] });
const title = (s: string) => ({ type: "title", title: s ? [{ plain_text: s }] : [] });
const select = (name: string | null) => ({ type: "select", select: name ? { name } : null });
const relation = (ids: string[]) => ({ type: "relation", relation: ids.map((id) => ({ id })) });
const num = (n: number | null) => ({ type: "number", number: n });

/** 用語ページ。意味は用語ごとに異なる文字列にする（V-6 に引っかからないように） */
export function termPage(
  pageId: string,
  id: string,
  o: { status?: string; category?: string; difficulty?: string } = {},
): NotionPage {
  return {
    id: pageId,
    properties: {
      用語: title(id.replace(/-/g, " ")),
      ID: rt(id),
      ビジネスでの意味: rt(`意味 ${id}`),
      一般的な意味: rt(""),
      "ニュアンス・注意点": rt("ニュアンス"),
      例文: rt("An example sentence."),
      例文の和訳: rt("例文の和訳。"),
      カテゴリ: select(o.category ?? "会議・ディスカッション"),
      重要: { type: "checkbox", checkbox: false },
      難易度: select(o.difficulty ?? null),
      地域差: rt(""),
      "類義語・関連表現": rt(""),
      誤答除外: relation([]),
      ステータス: select(o.status ?? "確認済み"),
    },
  };
}

/** a〜h の8語（会議カテゴリ）。ページIDは "t-<id>" */
export const TERM_IDS = ["a", "b", "c", "d", "e", "f", "g", "h"];
export const termPages = (): NotionPage[] => TERM_IDS.map((id) => termPage(`t-${id}`, id));

export const para = (text: string): NotionBlock => ({ type: "paragraph", text });
export const quote = (text: string): NotionBlock => ({ type: "quote", text });
export const divider: NotionBlock = { type: "divider", text: "" };

/** 4語（a〜d）を使う、規約どおりのストーリー本文 */
export const validBlocks = (): NotionBlock[] => [
  para("佐藤は [[a]] を使った。" + "あ".repeat(200)),
  quote("高橋：Let's [[b]] and [[c|see]] it.\nやってみよう。"),
  para("[[d]] の説明。" + "い".repeat(300)),
  divider,
  para("オチ。" + "う".repeat(300)),
];

export function storyPage(
  pageId: string,
  o: { id: string; number: number; status?: string; category?: string; blocks?: NotionBlock[] },
): StoryPage {
  return {
    page: {
      id: pageId,
      properties: {
        タイトル: title(`タイトル ${o.id}`),
        ID: rt(o.id),
        番号: num(o.number),
        カテゴリ: select(o.category ?? "資料・成果物"),
        場面設定: rt("場面設定。"),
        ステータス: select(o.status ?? "確認済み"),
      },
    },
    blocks: o.blocks ?? validBlocks(),
  };
}

export function groupPage(pageId: string, o: { id: string; status?: string; category?: string; tip?: string }): NotionPage {
  return {
    id: pageId,
    properties: {
      テーマ: title(`テーマ ${o.id}`),
      ID: rt(o.id),
      共通の意味: rt("共通の意味"),
      使い分けのポイント: rt(o.tip ?? ""),
      カテゴリ: select(o.category ?? "会議・ディスカッション"),
      ステータス: select(o.status ?? "確認済み"),
    },
  };
}

export function memberPage(
  pageId: string,
  o: { group: string | string[]; name: string; term?: string; order: number | null; formality?: string; example?: [string, string] },
): NotionPage {
  return {
    id: pageId,
    properties: {
      表現: title(o.name),
      グループ: relation(Array.isArray(o.group) ? o.group : [o.group]),
      用語: relation(o.term ? [o.term] : []),
      並び順: num(o.order),
      丁寧さ: select(o.formality ?? "ふつう"),
      使い分け: rt(`使い分け ${o.name}`),
      例文: rt(o.example?.[0] ?? ""),
      例文の和訳: rt(o.example?.[1] ?? ""),
    },
  };
}
