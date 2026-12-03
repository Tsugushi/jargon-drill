# docs/ — 実装仕様

要件・企画は Notion（[PRD](https://app.notion.com/p/426f1395f431814284a1f868cd7bbb7a)）、
実装仕様はこのディレクトリに置く。仕様の追加・変更は `docs/〜` ブランチのPRで合意してから実装する。

| ファイル | 内容 | 状態 |
| --- | --- | --- |
| [basic-design.md](basic-design.md) | 基本設計書（構成・ルーティング・主要ロジック・非機能・テスト方針・設計上の決定・Ph2.0 の移行と公開の手順） | v0.2 |
| [screens.md](screens.md) | 画面設計（画面一覧・遷移・各画面の要素・キーボード操作） | v0.2（1章・2章を v1.1 で改訂、Ph2.0 で難易度を追加） |
| [design/visual-design.md](design/visual-design.md) | ビジュアルデザイン仕様（色のトークン・文字・形・動き・ヘッダーとタブバー・共通部品）。v1.1 のデザイン刷新 | v1.0 |
| [features/stories.md](features/stories.md) | F-15 ストーリーで学ぶ（S-7・S-8、本文の記法） | v1.0 |
| [features/synonyms.md](features/synonyms.md) | F-16 類義語で確認する（S-9・S-10、誤答除外との関係） | v1.0 |
| [data-model.md](data-model.md) | 用語・ストーリー・類義語のデータ形式、Notion DB、検証ルール、localStorage の保存形式。Ph2.0 の難易度・カテゴリ9・用語の索引 | v0.3 |
| [content-guidelines.md](content-guidelines.md) | コンテンツ規約（用語・ストーリー・類義語グループの書き方、Ph2.0 の難易度・カテゴリ9・追加の進め方） | v0.3 |
| [change-management.md](change-management.md) | 変更管理（不具合と変更要求の分け方、手順、変更要求の台帳と各CRの影響分析） | v0.1 |
| [setup.md](setup.md) | 環境セットアップ手順（AIレビュー・ブランチ保護・Vercel） | Phase 0 |
| [st-plan.md](st-plan.md) | ST計画書（システムテストの範囲・環境・テストケース・終了条件。UATとの分担。差分ST：10章 v1.1、11章 Ph2.0） | v1.2 |
| [st-report.md](st-report.md) | ST結果報告書（ケースごとの結果、計測値、不具合、UATへの申し送り） | v1.0 |
| [adr/](adr/) | アーキテクチャ決定記録（ADR） | 0001〜0007 |
