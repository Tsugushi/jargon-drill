# ADR 0001: MVPの技術スタック

- 状態: 承認済み（方針ページ 6章・7章 / 2026-11-28）

## 決定

Next.js（App Router）+ TypeScript + Tailwind CSS、テストは Vitest と Playwright、CIは GitHub Actions、ホスティングは Vercel。
用語データは Notion 用語DB から同期スクリプトで JSON 化してリポジトリに置き、静的生成する。学習履歴は localStorage。

## 理由

- PRD R-1（クイズ中はサーバー通信しない）を静的生成＋全データ初回読込で満たせる
- PRごとのプレビューと本番デプロイを Vercel の無料枠で賄える
- 実行時に Notion API に依存しないため、可用性とレート制限の問題がない
