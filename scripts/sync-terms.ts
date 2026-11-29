// Notion用語DB → src/data/terms.json（ADR 0003）
// 使い方: .env.local に NOTION_TOKEN と NOTION_TERMS_DATA_SOURCE_ID を設定して `npm run sync:terms`
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Client, collectPaginatedAPI, isFullPage } from "@notionhq/client";
import type { TermsFile } from "../src/data/types";
import { buildTermsFile, type NotionPage } from "./notion-mapper";

const OUT = resolve(import.meta.dirname, "../src/data/terms.json");

async function main() {
  const token = process.env.NOTION_TOKEN;
  const dataSourceId = process.env.NOTION_TERMS_DATA_SOURCE_ID;
  if (!token || !dataSourceId) {
    console.error("NOTION_TOKEN と NOTION_TERMS_DATA_SOURCE_ID を .env.local に設定してください（docs/setup.md D章）");
    process.exit(1);
  }

  const notion = new Client({ auth: token });
  const results = await collectPaginatedAPI(notion.dataSources.query, { data_source_id: dataSourceId });
  const pages = results.filter(isFullPage) as unknown as NotionPage[];
  let previous: TermsFile | null = null;
  if (existsSync(OUT)) {
    try {
      previous = JSON.parse(readFileSync(OUT, "utf8"));
    } catch {
      console.warn("警告: 既存の terms.json を読めなかったため、新規生成します");
    }
  }

  const { file, changed, errors, warnings } = buildTermsFile(pages, previous, new Date().toISOString());
  for (const w of warnings) console.warn(`警告: ${w}`);
  if (!file) {
    for (const e of errors) console.error(`エラー: ${e}`);
    console.error(`\n${errors.length} 件のエラーがあるため terms.json を書き出しませんでした`);
    process.exit(1);
  }
  if (!changed) {
    console.log(`変更はありません（確認済み ${file.terms.length} 語）`);
    return;
  }
  writeFileSync(OUT, JSON.stringify(file, null, 2) + "\n", "utf8");
  console.log(`取得 ${pages.length} 件 / 確認済み ${file.terms.length} 語を書き出しました: ${OUT}`);
  console.log("次: git switch -c content/<内容> → コミット → PR");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
