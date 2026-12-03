@AGENTS.md

# Jargon Drill — Claude Code 用プロジェクトメモリ

コンサル・IT・AI・データ領域のBusiness Jargonを、4択クイズで短時間に繰り返し学ぶWebサイト。
主な利用者はオーナー（TSUGUSHI）本人。URLを知っていれば誰でも閲覧可（認証なし）。

## 仕様の所在（実装前に必ず読む）

- 方針（開発プロセス）: https://app.notion.com/p/426f1395f4318130a085f291249fd0a8
- PRD v2.0（要件）: https://app.notion.com/p/426f1395f431814284a1f868cd7bbb7a（v1.1 でストーリー F-15・類義語 F-16・デザイン刷新、v1.2 でアプリ内ブラウザの扱い（CR-001）、v2.0（Ph2.0）で収録500語・難易度 F-17・カテゴリ9「システム設計・開発」を追加）
- バックログ: Notion「バックログ」DB（要望・改善・UATの指摘。要件はPRD、設計は docs/、実装は Issue/PR）
- 実装仕様: `docs/`（画面設計・データモデル・コンテンツ規約・ADR）。見た目は `docs/design/visual-design.md`（色は CSS 変数のトークンを使い、値を直接書かない）
- 用語の元データ: `terms_source.txt`（MVPの120表現・8カテゴリ。Ph2.0 の追加分は `docs/content-guidelines.md` 6章の手順で作る。オーナーの依頼でAIが作成した案を、オーナーが確認して確定する）

## 基本原則（方針ページより）

1. **ドキュメントが先、コードが後。** 仕様のない実装はしない。仕様が足りなければ、実装より先に `docs/` の変更をPRで提案する。PRには根拠となる仕様へのリンクを必ず付ける。
2. **品質はCIで機械的に守る。** lint・型チェック・テスト・ビルドが通らないものはマージ不可。CIの無効化・スキップ（`--no-verify`、`.skip`、`eslint-disable`の乱用、`@ts-ignore`等）は禁止。
3. **最終承認は人が行う。** AIはPRの承認・マージ・リリース判断をしない。仕様（PRD・docs/）を勝手に変えない — 変更が必要なら指摘にとどめる。

## 変更管理

- 確定した要件・設計・リリース済みの動作を変える依頼（UATの指摘を含む）は、まず不具合か変更要求かを分ける（`docs/change-management.md` 1章）。
- 変更要求は CR番号を振って台帳に起票し、影響分析 → オーナーの判断 → 文書の改訂（PRD → docs）→ 実装の順で進める。判断の前に実装しない。

## Git / PR ルール

- `main` への直接pushは禁止。必ずブランチ → PR。
- ブランチ名: `feat/〜` `fix/〜` `docs/〜` `content/〜`（用語の追加・修正は `content/`）。
- PRは `.github/pull_request_template.md` の「関連仕様」「変更内容」「テスト方法」「スクリーンショット」をすべて埋める。
- マージ条件: 必須チェック（lint / typecheck / test / build）通過 ＋ 人の承認1件。
- コミットメッセージは Conventional Commits 風（`feat:` `fix:` `docs:` `content:` `chore:` `test:`）。

## 技術スタック

- Next.js 16（App Router）+ React 19 + TypeScript（strict）+ Tailwind CSS v4
- テスト: Vitest + Testing Library（ユニット、`tests/unit/` または `src/**/*.test.ts(x)`）、Playwright（E2E、`tests/e2e/`、mobile/desktop）
- ホスティング: Vercel（PRごとにプレビュー、mainマージで本番）
- Node.js 24（`.nvmrc`）

**Next.js 16 は学習データと異なる点が多い。** API・規約を使う前に `node_modules/next/dist/docs/` を確認すること（AGENTS.md 参照）。

**画面遷移で状態が残る（重要）。** `cacheComponents: true` のため、移動したページは破棄されず `<Activity>` で状態ごと保持される（`docs/01-app/02-guides/preserving-ui-state.md`）。状態を持つ画面を作る・直すときは「別の画面へ移動して戻ったときに何が残るべきか」を決め、リセットが必要なら `useRouter().bfcacheId` の key や `useLayoutEffect` の後片付けで対応する。E2E は `page.goto` だけでなく、リンク・ボタンでの遷移をまたぐ操作を必ず含める。

## コマンド

```bash
npm run dev        # 開発サーバー
npm run check      # lint + typecheck + unit test（PR前に必ず実行）
npm run test:e2e   # Playwright（要: npm run build。未起動なら自動で next start）
npm run build      # 本番ビルド
npm run sync:content # Notion → src/data/*.json（用語・ストーリー・類義語。要 .env.local。docs/setup.md D章）
```

## 設計上の必須要件（PRDの最優先要件）

- **R-1 サクサク動く**: ページは静的生成。全問題データを初回に読み込み、クイズ中はサーバー通信しない。回答→正誤表示→次の問題は体感即時（目安100ms以内）。1〜4キーで回答、Enterで次へ。
- **R-2 例文と音声**: 全用語に英語例文＋和訳。用語と例文に再生ボタン。MVPは Web Speech API（en-US）、通常/ゆっくり切替。
- **R-3 見直し**: セット終了後に全問を振り返れる。間違えた問題・ブックマークを何度でも復習（2回連続正解で復習リストから外す）。
- 学習履歴は localStorage のみ（MVPはログインなし・個人情報なし）。
- スマホ優先レスポンシブ、キーボード操作、十分なコントラスト。UIは日本語のみ。
- 運用はVercel・Notion・GitHubの無料枠の範囲。

## データ

- 用語データは Notion 用語DB → 同期スクリプトで JSON 化してリポジトリに配置（実行時にNotion APIを叩かない）。
- 必須項目: 用語 / ビジネスでの意味 / ニュアンス・注意点 / 例文 / 例文和訳 / カテゴリ / 重要度★ / 難易度（Ph2.0。公開までは移行期間：`docs/data-model.md` V-10、`docs/basic-design.md` 12章）。カテゴリ8（普通の単語のビジネス用法）は「一般的な意味」も必須。
- 誤答選択肢は同カテゴリの他用語の意味から自動選択（難易度では絞らない）。意味が近すぎる組み合わせは除外リストで管理。
- AIで作った例文・和訳は**下書き**。オーナー確認前に確定扱いしない。

## 対話スタイル

- 日本語で対応。結論 → 根拠 → 次アクション。
