# データモデル — Jargon Drill（MVP）

| 項目 | 内容 |
| --- | --- |
| 版 | v0.1（レビュー待ち） |
| 関連 | [基本設計書](basic-design.md) / [コンテンツ規約](content-guidelines.md) / [ADR 0003 用語データの同期](adr/0003-term-data-sync.md) |

データは2種類です。

| データ | 置き場所 | 更新者 | 更新方法 |
| --- | --- | --- | --- |
| 用語データ（コンテンツ） | Notion用語DB → `src/data/terms.json` | オーナー（AI下書き → 確認） | Notionで編集 → 同期スクリプト → `content/` PR |
| 学習履歴 | 利用者のブラウザの localStorage | アプリ | 回答・ブックマーク・設定変更のたびに自動保存 |

## 1. カテゴリ（`src/data/categories.ts`）

PRD 7章の8カテゴリ。IDは学習履歴やURLに使うため、変更しない。

| 順 | ID | 表示名 | 短い表示名（チップ用） |
| --- | --- | --- | --- |
| 1 | `meeting` | 会議・ディスカッション | 会議 |
| 2 | `deliverables` | 資料・成果物 | 資料 |
| 3 | `strategy` | 戦略・コンサルティング | 戦略 |
| 4 | `project-management` | プロジェクトマネジメント | PM |
| 5 | `communication` | 判断・合意形成・コミュニケーション | 合意形成 |
| 6 | `tech-data` | IT・AI・データコンサルティング | IT・AI・データ |
| 7 | `idioms` | 頻出の慣用表現 | 慣用表現 |
| 8 | `business-usage` | 普通の単語のビジネス用法 | 普通の単語 |

## 2. 用語（Term）

### 2.1 型定義

```ts
type CategoryId =
  | "meeting" | "deliverables" | "strategy" | "project-management"
  | "communication" | "tech-data" | "idioms" | "business-usage";

type Term = {
  id: string;                 // スラッグ。例 "circle-back"。一度決めたら変えない
  term: string;               // 用語（英語）。例 "circle back"
  meaningJa: string;          // ビジネスでの意味（選択肢にも使う）
  generalMeaningJa?: string;  // 一般的な意味（カテゴリ8は必須）
  nuanceJa: string;           // ニュアンス・注意点
  exampleEn: string;          // 例文（英語）
  exampleJa: string;          // 例文の和訳
  category: CategoryId;
  important: boolean;         // ★
  regionalNoteJa?: string;    // 地域差
  related?: string[];         // 類義語・関連表現（英語の表記）
  distractorExclusions?: string[]; // 誤答に使わない用語のID
};
```

### 2.2 `src/data/terms.json` の形式

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-12-01T09:00:00.000Z",
  "terms": [
    {
      "id": "circle-back",
      "term": "circle back",
      "meaningJa": "後ほど改めて議論する",
      "nuanceJa": "先送りの婉曲表現としても使われる",
      "exampleEn": "Let's circle back on this after the client call.",
      "exampleJa": "この件はクライアントとの電話の後で改めて話しましょう。",
      "category": "meeting",
      "important": true,
      "related": ["follow up", "revisit"]
    }
  ]
}
```

- 同期スクリプトが生成する。**手で編集しない**（編集はNotionで行う）。
- 並び順はカテゴリ順 → `id` 順に固定し、差分を読みやすくする。
- 確認済み（ステータス＝確認済み）の用語だけを出力する。

### 2.3 検証ルール（同期スクリプトとユニットテストで共通）

| # | ルール |
| --- | --- |
| V-1 | 必須項目（`id` `term` `meaningJa` `nuanceJa` `exampleEn` `exampleJa` `category` `important`）がすべてあり、空文字でない |
| V-2 | `id` は小文字英数字とハイフンのみ（`^[a-z0-9]+(-[a-z0-9]+)*$`）で、全体で重複しない |
| V-3 | `category` が `business-usage` の用語は `generalMeaningJa` がある |
| V-4 | `distractorExclusions` のIDがすべて出力対象に実在し、自分自身を含まない。※同期スクリプトは、出力対象外（下書き・確認待ち）の用語を指す除外IDを**取り除いて警告を表示**してから検証する。相手の用語が確認済みになった次回の同期で自動的に含まれる |
| V-5 | 全体で4語以上ある（4択をつくるため。満たさない場合はエラー）。各カテゴリに4語以上ある（同カテゴリで誤答3件をそろえるため。満たさない場合は警告にとどめ、出題時に他カテゴリから補う） |
| V-6 | `meaningJa` が同じカテゴリ内で重複しない（エラー。選択肢が同じ文字列になるのを防ぐ）。カテゴリをまたいだ重複は警告（他カテゴリから誤答を補うときに備え、早めに気づけるように） |
| V-7 | どの用語も、誤答の候補（自分以外で、誤答除外の組でなく、意味の文字列が異なる用語。全カテゴリ対象）が3件以上ある（エラー。除外を登録しすぎて4択がつくれない用語を防ぐ） |

### 2.4 誤答除外リスト

意味が近すぎて誤答にすると正解が2つになる組み合わせ（例：`align` と `sync-up`）を、`distractorExclusions` に登録する。

- **双方向として扱う。** AのリストにBがあれば、Bが正解のときもAを誤答に使わない（片方に登録すれば足りる）。
- 登録はNotion用語DBの「誤答除外」リレーションで行う。

## 3. Notion 用語DB

Phase 3 の最初に、プロジェクトページ「Business Jargon English」の下に作成する。

| プロパティ | 型 | 必須 | JSONの項目 |
| --- | --- | --- | --- |
| 用語 | タイトル | ○ | `term` |
| ID | テキスト | ○ | `id` |
| ビジネスでの意味 | テキスト | ○ | `meaningJa` |
| 一般的な意味 | テキスト | カテゴリ8のみ○ | `generalMeaningJa` |
| ニュアンス・注意点 | テキスト | ○ | `nuanceJa` |
| 例文 | テキスト | ○ | `exampleEn` |
| 例文の和訳 | テキスト | ○ | `exampleJa` |
| カテゴリ | セレクト（8択、表示名は1章） | ○ | `category`（表示名からIDに変換） |
| 重要 | チェックボックス | ○ | `important` |
| 地域差 | テキスト | | `regionalNoteJa` |
| 類義語・関連表現 | テキスト（カンマ区切り） | | `related` |
| 誤答除外 | リレーション（同じDB） | | `distractorExclusions` |
| ステータス | セレクト：下書き／確認待ち／確認済み | ○ | 出力対象の判定のみ |
| 出典メモ | テキスト | | 出力しない（AI下書きの根拠、オーナーのメモ用） |

## 4. 学習履歴（localStorage）

### 4.1 キーと形式

キー：`jargon-drill:progress`

```ts
type ProgressV1 = {
  version: 1;
  review: Record<string, {      // キーは用語ID
    streak: 0 | 1;              // 連続正解数（2で削除されるので 0 か 1）
    addedAt: string;            // ISO 8601
  }>;
  bookmarks: Record<string, { addedAt: string }>;
  stats: Record<string, {
    correct: number;            // 累計正答数
    wrong: number;              // 累計誤答数
    lastAnsweredAt: string;
  }>;
  settings: {
    speechRate: "normal" | "slow";
    lastSetup?: {               // ホームの初期値
      categories: CategoryId[]; // 空配列＝すべて
      importantOnly: boolean;
      count: 5 | 10 | 20;
    };
  };
};
```

例：

```json
{
  "version": 1,
  "review": { "strawman": { "streak": 1, "addedAt": "2026-12-01T08:10:00.000Z" } },
  "bookmarks": { "circle-back": { "addedAt": "2026-12-01T08:12:00.000Z" } },
  "stats": {
    "strawman": { "correct": 1, "wrong": 1, "lastAnsweredAt": "2026-12-01T08:15:00.000Z" }
  },
  "settings": { "speechRate": "normal", "lastSetup": { "categories": [], "importantOnly": false, "count": 10 } }
}
```

### 4.2 運用ルール

- **容量**：120語すべてに履歴があっても 20KB 程度で、localStorage の上限（約5MB）に対して十分小さい。
- **バージョン**：形式を変えるときは `version` を上げ、`migrate(vN → vN+1)` 関数を追加する。古い形式を読めないまま消すことはしない。
- **壊れたデータ**：`jargon-drill:progress:corrupt` に退避してから初期化する（基本設計書 6.4）。
- **用語の削除・ID変更**：存在しないIDのデータは表示・出題に使わないが、消さずに残す（IDを戻したときに復活できるように）。ID変更は原則禁止（[コンテンツ規約](content-guidelines.md)）。
- **個人情報**：含まない。サーバーへ送信しない。

### 4.3 その他のブラウザ保存

| キー | 保存先 | 内容 |
| --- | --- | --- |
| （なし） | — | MVPでは学習履歴の1キー以外は保存しない。クイズの途中経過も保存しない |
