# 環境セットアップ手順（Phase 0）

## A. Claude Code GitHub Action（AIレビュー）

1. Claude GitHub App をリポジトリにインストール: https://github.com/apps/claude
   （または、ローカルで `claude` を起動して `/install-github-app` を実行すると App とシークレットを案内付きで設定できる）
2. 認証トークンをリポジトリシークレットに登録（**オーナー自身が行う**）
   - Claude Pro/Max: ローカルで `claude setup-token` → 出力されたトークンを
     Settings → Secrets and variables → Actions → New repository secret → 名前 `CLAUDE_CODE_OAUTH_TOKEN`
   - API課金の場合: 名前 `ANTHROPIC_API_KEY` で登録し、`.github/workflows/claude-review.yml` の入力を `anthropic_api_key` に変更
3. 次のPRから `AI Review` ジョブが動き、REVIEW.md に沿ってコメントが付く

## B. main のブランチ保護（必須チェック＋承認1件）

> 無料プランでブランチ保護が使えるのは **public リポジトリ** のみ（private は GitHub Pro 以上が必要）。

Settings → Rules → Rulesets → New ruleset → **New branch ruleset**

> 手入力の代わりに、New ruleset → **Import a ruleset** で [`.github/rulesets/protect-main.json`](../.github/rulesets/protect-main.json) を読み込めば下表と同じ設定になる（現在の設定の記録も兼ねる）。

| 項目 | 設定 |
| --- | --- |
| Ruleset name | `protect-main` |
| Enforcement status | Active |
| Target branches | Add target → **Include default branch** |
| Restrict deletions | ON |
| Block force pushes | ON |
| Require a pull request before merging | ON → Required approvals: **1** / Dismiss stale approvals when new commits are pushed: ON / Require conversation resolution: ON |
| Require status checks to pass | ON → Require branches to be up to date: ON → Add checks: **`lint` `typecheck` `test` `build`**（一度CIが走った後に候補として出てくる） |
| Allowed merge methods | Merge / Squash / Rebase すべて許可（デフォルト。運用上は Squash を推奨） |
| Bypass list | **Repository admin** を追加し、モードを **For pull requests only** にする（理由は下記） |

**承認1件と個人開発の注意点**：GitHubでは自分が作ったPRを自分で承認できない。
Claude Code はオーナーの GitHub アカウントでPRを作るため、そのままでは承認者がいない。
推奨運用は上表のとおり「admin を PR 経由のみバイパス可」にし、オーナーがPR画面で
内容・CI・AIレビュー・Vercelプレビューを確認したうえで「Merge without waiting for requirements (bypass rules)」を
チェックしてマージする（＝オーナーの明示的な承認行為。mainへの直接pushは引き続き不可）。
厳密に「承認1件」を機械的に求めたい場合は、PR作成用の別アカウント（bot）を用意し、オーナーが Approve する。

AIレビュー（`ai-review`）は必須チェックに**入れない**（方針：AIはCIの上乗せ。トークン切れ等でマージが止まらないように）。

## C. Vercel 連携

1. https://vercel.com/new → GitHub と連携 → このリポジトリを **Import**
2. Framework Preset: **Next.js**（自動検出）。Build / Output 設定はデフォルトのまま
3. Project Name: `jargon-drill`（→ `https://jargon-drill.vercel.app`。使用済みなら別名になる）
4. Environment Variables: Phase 0 では不要 → **Deploy**
5. デプロイ後、Settings で確認
   - Settings → Build and Deployment → **Node.js Version: 24.x**
   - Settings → Environments → Production → **Branch Tracking: `main`**（mainマージで本番、PRごとにプレビューURLが自動でPRにコメントされる）
   - 注意: プレビューは連携**後**のpushから作られる。連携前に作ったPRは、ブランチに1回pushし直すとプレビューが付く
   - Settings → Deployment Protection：プレビューはデフォルトの Vercel Authentication のままでよい（本番は公開）
6. （任意）Vercel のデプロイ成功をブランチ保護の必須チェックに加える場合は、B の status checks に `Vercel` を追加

## D. コンテンツの同期（Notion → `src/data/*.json`）

用語・ストーリー・類義語は Notion で編集し、ステータスを **確認済み** にしてから同期する（ADR 0003・0006）。1回の同期で次の4ファイルをまとめて書き出す。

| Notion | 書き出すファイル |
| --- | --- |
| [Jargon用語DB](https://app.notion.com/p/427f1395f43181f0bb65e46df49a8666) | `src/data/terms.json` |
| [ストーリーDB](https://app.notion.com/p/427f1395f43181bd9eb2fcb0e818dd52) | `src/data/stories.json` |
| [類義語グループDB](https://app.notion.com/p/427f1395f43181f69c56c8b3055e2a08)・[類義語の表現DB](https://app.notion.com/p/427f1395f431810a95a2ce86c2e5a473) | `src/data/synonyms.json`、`src/data/synonym-exclusions.json`（誤答除外の組） |

### 初回だけ：Notion インテグレーションの準備（オーナーが行う）

1. https://www.notion.so/profile/integrations → **New integration**（種類：Internal、権限：Read content のみ）→ 作成後に表示される **Internal Integration Secret** をコピー
2. Notion で「Business Jargon English」ページを開き、右上 **…** → **Connections** → 作成したインテグレーションを追加（配下の用語DB・ストーリーDB・類義語の2つのDBも読めるようになる。DBを別の場所に移した場合は、そのDBにも接続を追加する）
3. リポジトリ直下で `.env.example` を `.env.local` にコピーし、`NOTION_TOKEN=` にシークレットを貼り付ける（`.env.local` はコミットされない。チャットや PR には貼らない）。各データソースIDは `.env.example` に入っている値のままでよい
   - 既に `.env.local` がある場合は、`.env.example` の `NOTION_STORIES_DATA_SOURCE_ID` 以下の3行を追記する

### 同期の手順

```bash
git switch main && git pull
git switch -c content/<変更内容>
npm run sync:content      # 確認済みのものだけを書き出す。検証エラーが1件でもあれば、どのファイルも書き出さずに終了
git diff src/data
npm run check
git add src/data && git commit -m "content: <変更内容>" && git push -u origin HEAD   # → PR
```

- `npm run sync:terms` は互換のため残してあり、`sync:content` と同じ処理を行う
- データソースIDが未設定のコンテンツは同期を飛ばし、既存の JSON をそのまま使う（警告を表示）
- 誤答除外の相手が確認済みでない場合は、警告を出してその除外を外して書き出す（data-model.md V-4）
- ストーリーの本文の記法（`[[用語ID]]`、引用＝台詞、区切り線＝オチ）の誤りや、下書きの用語の参照はエラーになる（data-model.md SR-1〜8）。直すか、そのストーリーを「確認待ち」に戻すと出力対象から外れる
- 類義語の組を加えて誤答の候補が足りなくなる用語があればエラーになる（SY-7）。グループの分け方を見直す
- `src/data/*.json` は手で編集しない
