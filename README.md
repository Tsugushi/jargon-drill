# Jargon Drill

コンサル・IT・AI・データ領域のBusiness Jargonを、4択クイズ・例文・音声で短時間に繰り返し学ぶWebサイト。

- 要件: [PRD v1.0（Notion）](https://app.notion.com/p/426f1395f431814284a1f868cd7bbb7a)
- 開発方針: [方針（Notion）](https://app.notion.com/p/426f1395f4318130a085f291249fd0a8)
- 実装仕様: [`docs/`](docs/README.md)
- 開発ルール: [`CLAUDE.md`](CLAUDE.md) / レビュー観点: [`REVIEW.md`](REVIEW.md)

## 開発

Node.js 24 が必要です。

```bash
npm ci
npm run dev        # http://localhost:3000
npm run check      # lint + 型チェック + ユニットテスト
npm run build && npm run test:e2e
```

`main` への直接pushは禁止です。`feat/` `fix/` `docs/` `content/` ブランチからPRを作成してください。
