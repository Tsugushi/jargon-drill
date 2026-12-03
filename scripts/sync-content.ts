// Notion → src/data/*.json（用語・ストーリー・類義語をまとめて同期する。ADR 0003・0006）
// 使い方: .env.local に NOTION_TOKEN と各データソースIDを設定して `npm run sync:content`（`sync:terms` も同じ）
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Client, collectPaginatedAPI, isFullBlock, isFullPage } from "@notionhq/client";
import type { StoriesFile, SynonymsFile, TermsFile } from "../src/data/types";
import { buildContent, type ContentFiles } from "./content-builder";
import type { NotionPage } from "./notion-mapper";
import type { NotionBlock, StoryPage } from "./story-mapper";

const DATA = resolve(import.meta.dirname, "../src/data");
const OUT = {
  terms: resolve(DATA, "terms.json"),
  stories: resolve(DATA, "stories.json"),
  synonyms: resolve(DATA, "synonyms.json"),
  exclusions: resolve(DATA, "synonym-exclusions.json"),
  quizTerms: resolve(DATA, "term-quiz.json"),
  termDetails: resolve(DATA, "term-details.json"),
} as const;

function readJson<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    console.warn(`警告: ${path} を読めなかったため、新規生成します`);
    return null;
  }
}

async function queryAll(notion: Client, dataSourceId: string): Promise<NotionPage[]> {
  const results = await collectPaginatedAPI(notion.dataSources.query, { data_source_id: dataSourceId });
  return results.filter(isFullPage) as unknown as NotionPage[];
}

/** ページ本文のブロックを、変換に使う形（type と rich_text の文字列）にする */
async function fetchBlocks(notion: Client, pageId: string): Promise<NotionBlock[]> {
  const results = await collectPaginatedAPI(notion.blocks.children.list, { block_id: pageId });
  return results.filter(isFullBlock).map((b) => {
    const content = (b as unknown as Record<string, unknown>)[b.type] as { rich_text?: { plain_text: string }[] } | undefined;
    return { type: b.type, text: (content?.rich_text ?? []).map((t) => t.plain_text).join("") };
  });
}

async function main() {
  const env = process.env;
  const token = env.NOTION_TOKEN;
  const termsDs = env.NOTION_TERMS_DATA_SOURCE_ID;
  if (!token || !termsDs) {
    console.error("NOTION_TOKEN と NOTION_TERMS_DATA_SOURCE_ID を .env.local に設定してください（docs/setup.md D章）");
    process.exit(1);
  }
  const notion = new Client({ auth: token });

  const termPages = await queryAll(notion, termsDs);

  let storyPages: StoryPage[] | null = null;
  if (env.NOTION_STORIES_DATA_SOURCE_ID) {
    const pages = await queryAll(notion, env.NOTION_STORIES_DATA_SOURCE_ID);
    storyPages = [];
    for (const page of pages) {
      // 本文の取得はページごとにAPIを呼ぶため、確認済みのページだけにする
      const status = (page.properties["ステータス"] as { select?: { name: string } | null } | undefined)?.select?.name;
      storyPages.push({ page, blocks: status === "確認済み" ? await fetchBlocks(notion, page.id) : [] });
    }
  }

  let synonymPages: { groupPages: NotionPage[]; memberPages: NotionPage[] } | null = null;
  if (env.NOTION_SYNONYM_GROUPS_DATA_SOURCE_ID && env.NOTION_SYNONYM_MEMBERS_DATA_SOURCE_ID) {
    synonymPages = {
      groupPages: await queryAll(notion, env.NOTION_SYNONYM_GROUPS_DATA_SOURCE_ID),
      memberPages: await queryAll(notion, env.NOTION_SYNONYM_MEMBERS_DATA_SOURCE_ID),
    };
  }

  const previous = {
    terms: readJson<TermsFile>(OUT.terms),
    stories: readJson<StoriesFile>(OUT.stories),
    synonyms: readJson<SynonymsFile>(OUT.synonyms),
  };
  // 画面を公開したコンテンツは、0件になると静的生成できないためエラーにする（SR-8・SY-8）
  const result = buildContent({ termPages, storyPages, synonymPages }, previous, new Date().toISOString(), {
    stories: { requireAtLeastOne: true },
    synonyms: { requireAtLeastOne: true },
  });

  for (const w of result.warnings) console.warn(`警告: ${w}`);
  if (!result.files) {
    for (const e of result.errors) console.error(`エラー: ${e}`);
    console.error(`\n${result.errors.length} 件のエラーがあるため、どのファイルも書き出しませんでした`);
    process.exit(1);
  }

  const { changed, counts } = result;
  if (!changed.terms && !changed.stories && !changed.synonyms) {
    console.log(`変更はありません（用語 ${counts.terms} 語・ストーリー ${counts.stories} 話・類義語 ${counts.groups} グループ）`);
    return;
  }
  const write = (path: string, data: ContentFiles[keyof ContentFiles]) =>
    writeFileSync(path, JSON.stringify(data, null, 2) + "\n", "utf8");
  write(OUT.terms, result.files.terms);
  write(OUT.stories, result.files.stories);
  write(OUT.synonyms, result.files.synonyms);
  write(OUT.exclusions, result.files.exclusions);
  write(OUT.quizTerms, result.files.quizTerms);
  write(OUT.termDetails, result.files.termDetails);
  console.log(
    `書き出しました: 用語 ${counts.terms} 語・ストーリー ${counts.stories} 話・類義語 ${counts.groups} グループ（誤答除外の組 ${counts.pairs}）`,
  );
  console.log("次: git switch -c content/<内容> → npm run check → コミット → PR");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
