# ADR 0003: 用語データは Notion から JSON に同期し、リポジトリで管理する

- 状態: 提案（基本設計 v0.1 / 2026-11-29）
- 関連: [データモデル](../data-model.md)、[コンテンツ規約](../content-guidelines.md)、方針 6章「クイズデータ」

## 背景

方針では「Notion用語DB → 同期スクリプトでJSON化しリポジトリに配置」と決まっている。同期をいつ・どこで実行するかを決める必要がある。

## 決定

- 同期スクリプト `scripts/sync-terms.ts` を**オーナーのPCで手動実行**する（`npm run sync:terms`）。※ v1.1 でストーリー・類義語と合わせて `scripts/sync-content.ts`（`npm run sync:content`）に統合した（ADR 0006）
  - Notion のトークンとデータソースIDは `.env.local`（`NOTION_TOKEN`、`NOTION_TERMS_DATA_SOURCE_ID`）に置き、コミットしない。
  - ステータスが「確認済み」の用語だけを取得し、[検証ルール](../data-model.md) V-1〜V-7 を満たさなければ書き出さずに終了する。
  - `src/data/terms.json` を書き出し、`content/〜` ブランチでPRを作る。
- **ビルド時・CI・実行時には Notion にアクセスしない。** CIは `terms.json` の検証（ユニットテスト）だけを行う。
- 初期データは `terms_source.txt`（約120表現）から AI が下書きを作って Notion に「下書き」として登録し、オーナーの確認後に「確認済み」にする。

## 理由

- 用語の変更が必ずPR（差分・CI・AIレビュー・人の承認）を通る。方針「用語コンテンツの追加・修正もPRで行う」と一致する。
- Notion の障害やトークンの期限切れで、デプロイやサイトが止まらない。
- Notion トークンを GitHub や Vercel に置かずに済む。

## 影響・トレードオフ

- 同期は手動のため、Notion を直しただけではサイトに反映されない（スクリプト実行とPRが必要）。
- 将来、頻繁に更新するようになったら、GitHub Actions の手動実行（workflow_dispatch）で同期PRを自動作成する方式に切り替えられる。その場合はトークンを GitHub Secrets に置く。
