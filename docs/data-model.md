# データモデル — Jargon Drill（MVP）

| 項目 | 内容 |
| --- | --- |
| 版 | v0.4（Ph2.0：クイズ用に出題用データと解説を分ける 2.7 を追加。ADR 0007 の改訂） |
| 関連 | [基本設計書](basic-design.md) / [コンテンツ規約](content-guidelines.md) / [ADR 0003 用語データの同期](adr/0003-term-data-sync.md) / [ADR 0006 ストーリー・類義語の同期](adr/0006-story-synonym-sync.md) / [F-15 ストーリー](features/stories.md) / [F-16 類義語](features/synonyms.md) / [ADR 0007 用語500語のデータ](adr/0007-term-data-500.md) |

データは次のとおりです。

| データ | 置き場所 | 更新者 | 更新方法 |
| --- | --- | --- | --- |
| 用語データ（コンテンツ） | Notion用語DB → `src/data/terms.json` | オーナー（AI下書き → 確認） | Notionで編集 → 同期スクリプト → `content/` PR |
| ストーリー（v1.1） | Notionストーリー DB → `src/data/stories.json` | 同上 | 同上（5章） |
| 類義語グループ（v1.1） | Notion類義語グループDB・類義語の表現DB → `src/data/synonyms.json`、`src/data/synonym-exclusions.json` | 同上 | 同上（6章） |
| 学習履歴 | 利用者のブラウザの localStorage | アプリ | 回答・ブックマーク・設定変更のたびに自動保存 |

v1.1 でも学習履歴の形式は変えない（ストーリー・類義語の既読などは保存しない。PRD 11章）。Ph2.0 では、ホームの設定に選んだ難易度を足す（4.1。`version` は上げない）。

## 1. カテゴリ（`src/data/categories.ts`）

PRD 7章のカテゴリ（Ph2.0 で9番目を追加）。IDは学習履歴やURLに使うため、変更しない。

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
| 9 | `system-dev` | システム設計・開発（Ph2.0） | 開発 |

## 2. 用語（Term）

### 2.1 型定義

```ts
type CategoryId =
  | "meeting" | "deliverables" | "strategy" | "project-management"
  | "communication" | "tech-data" | "idioms" | "business-usage"
  | "system-dev";                                     // Ph2.0

type Difficulty = "beginner" | "intermediate" | "advanced" | "expert"; // Ph2.0（2.6）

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
  difficulty: Difficulty;     // 難易度（Ph2.0。公開までの移行期間は省略可。V-10）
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
      "difficulty": "intermediate",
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
| V-1 | 必須項目（`id` `term` `meaningJa` `nuanceJa` `exampleEn` `exampleJa` `category` `important` `difficulty`）がすべてあり、空文字でない（`difficulty` は Ph2.0 の公開までは V-10 で扱う） |
| V-2 | `id` は小文字英数字とハイフンのみ（`^[a-z0-9]+(-[a-z0-9]+)*$`）で、全体で重複しない |
| V-3 | `category` が `business-usage` の用語は `generalMeaningJa` がある |
| V-4 | `distractorExclusions` のIDがすべて出力対象に実在し、自分自身を含まない。※同期スクリプトは、出力対象外（下書き・確認待ち）の用語を指す除外IDを**取り除いて警告を表示**してから検証する。相手の用語が確認済みになった次回の同期で自動的に含まれる |
| V-5 | 全体で4語以上ある（4択をつくるため。満たさない場合はエラー）。各カテゴリに4語以上ある（同カテゴリで誤答3件をそろえるため。満たさない場合は警告にとどめ、出題時に他カテゴリから補う） |
| V-6 | `meaningJa` が同じカテゴリ内で重複しない（エラー。選択肢が同じ文字列になるのを防ぐ）。カテゴリをまたいだ重複は警告（他カテゴリから誤答を補うときに備え、早めに気づけるように） |
| V-7 | どの用語も、誤答の候補（自分以外で、誤答除外の組でなく、意味の文字列が異なる用語。全カテゴリ対象）が3件以上ある（エラー。除外を登録しすぎて4択がつくれない用語を防ぐ） |
| V-8 | `difficulty` が 2.6 の4つのどれか（エラー。Ph2.0） |
| V-9 | 難易度ごとの割合が目安（2.6）から10ポイント以上ずれている、または語数が 500 でない（警告。Ph2.0。公開判断の材料にする） |
| V-10 | **移行期間（Ph2.0 の公開まで）**：`difficulty` は、全用語にあるか、全用語にないかのどちらか（エラー。一部だけにあると、難易度の画面が中途半端に出るのを防ぐ）。公開後は V-1 の必須に切り替え、この規則は削除する（[基本設計書](basic-design.md) 12章） |

### 2.4 誤答除外リスト

意味が近すぎて誤答にすると正解が2つになる組み合わせ（例：`align` と `sync-up`）を、`distractorExclusions` に登録する。

- **双方向として扱う。** AのリストにBがあれば、Bが正解のときもAを誤答に使わない（片方に登録すれば足りる）。
- 登録はNotion用語DBの「誤答除外」リレーションで行う。

### 2.5 用語の索引（`TermFacet`・Ph2.0）

ホームで対象語数を数えるための、軽い索引（[ADR 0007](adr/0007-term-data-500.md)）。用語データ（`terms.json`）から**ビルド時に作る**（別ファイルとしてコミットしない）。

```ts
type TermFacet = {
  id: string;
  category: CategoryId;
  important: boolean;
  difficulty: Difficulty;
};
```

- ホーム（S-1）はこれだけを読み込み、全用語（意味・例文など）は読み込まない。
- 出題元の絞り込み（基本設計書 6.2）と同じ関数で数え、ホームの表示とクイズの出題数が食い違わないようにする。

### 2.6 難易度（Ph2.0）

| ID | 表示名 | 基準（PRD 8章） | 目安の割合 |
| --- | --- | --- | --- |
| `beginner` | 初級 | ビジネス英語として一般的で、単語の意味から推測しやすい | 25% |
| `intermediate` | 中級 | コンサル・IT の現場で頻出。文脈がないと意味を取り違えやすい | 35% |
| `advanced` | 上級 | 特定の場面・業界で使う。ニュアンスや使いどころが難しい | 25% |
| `expert` | 超上級 | 比喩・婉曲・皮肉が強い、またはネイティブ同士の会話でないと出にくい | 15% |

- 並び順は上の表の順（易しい順）。画面のチップや一覧の表示もこの順。
- ★（`important`）とは別の軸。★は「優先して覚えるべきか」、難易度は「分かりにくさ」。
- 難易度の付け方は [コンテンツ規約](content-guidelines.md) 6章。

### 2.7 出題用データと解説の分割（Ph2.0・ADR 0007 改訂）

2.5 の `TermFacet`（ホームが語数を数えるだけの索引。ビルド時に作り、コミットしない）とは別物。こちらはクイズが出題に使う項目で、ファイルとしてコミットする。

クイズ画面の初回表示を軽くするため（[ADR 0007](adr/0007-term-data-500.md) の改訂）、`terms.json` を2つのファイルに分けて、アプリはこちらを読む。どちらも**同期スクリプトが `terms.json` から作ってコミットする**（手で編集しない）。`terms.json` は同期の出力・検証（V-1〜V-10）の対象として残す。

| ファイル | 型 | 内容 | 読み込むところ |
| --- | --- | --- | --- |
| `src/data/term-quiz.json` | `{ terms: QuizTerm[] }` | 出題に使う項目。並び順は `terms.json` と同じ | 全画面（クイズは初回に） |
| `src/data/term-details.json` | `{ details: Record<string, TermDetail> }` | 解説の項目。キーは用語ID | 用語一覧・見直しは初回に、クイズは最初の問題を表示した直後に |

```ts
type QuizTerm = Pick<Term, "id" | "term" | "meaningJa" | "category" | "important" | "difficulty" | "distractorExclusions">;
type TermDetail = Pick<Term, "nuanceJa" | "exampleEn" | "exampleJa" | "generalMeaningJa" | "regionalNoteJa" | "related">;
// Term = QuizTerm & TermDetail
```

- 2つを合わせると `terms.json` と同じになる。ユニットテストで、`terms.json` から作り直した結果と一致することを確認する（同期し忘れ・手での編集を検出する）。
- 省略できる項目（`difficulty` 以外の `?` のもの）は、値がないときはキーごと出さない（`terms.json` と同じ）。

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
| カテゴリ | セレクト（9択、表示名は1章。Ph2.0 で「システム設計・開発」を追加） | ○ | `category`（表示名からIDに変換） |
| 重要 | チェックボックス | ○ | `important` |
| 難易度 | セレクト：初級／中級／上級／超上級（Ph2.0） | ○ | `difficulty`（表示名からIDに変換） |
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
      levels?: Difficulty[];    // Ph2.0。選んだ難易度。省略・空配列＝すべて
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

- **容量**：120語すべてに履歴があっても 20KB 程度で、localStorage の上限（約5MB）に対して十分小さい。500語（Ph2.0）でも 80KB 程度。
- **Ph2.0 の追加項目**：`settings.lastSetup.levels` は省略できる項目として足すため、`version` は 1 のまま。読み込み時に、ない場合・不正な値はすべての難易度として扱う（古いデータもそのまま読める）。
- **バージョン**：形式を変えるときは `version` を上げ、`migrate(vN → vN+1)` 関数を追加する。古い形式を読めないまま消すことはしない。
- **壊れたデータ**：`jargon-drill:progress:corrupt` に退避してから初期化する（基本設計書 6.4）。
- **用語の削除・ID変更**：存在しないIDのデータは表示・出題に使わないが、消さずに残す（IDを戻したときに復活できるように）。ID変更は原則禁止（[コンテンツ規約](content-guidelines.md)）。
- **個人情報**：含まない。サーバーへ送信しない。

### 4.3 その他のブラウザ保存

| キー | 保存先 | 内容 |
| --- | --- | --- |
| `jargon-drill:inapp-notice-dismissed` | localStorage | v1.2（CR-001）。アプリ内ブラウザの案内を閉じたら `"1"` を保存し、同じブラウザでは再び出さない。保存できない環境では、ページを開くたびに出る |

MVPでは学習履歴の1キー以外は保存しなかった。クイズの途中経過は今も保存しない。

## 5. ストーリー（v1.1・F-15）

### 5.1 型定義

```ts
type StoryInline =
  | { kind: "text"; text: string }
  | { kind: "term"; termId: string; text: string }; // text は表示する表記（省略時は用語の term）

type StoryBlock =
  | { kind: "para"; inlines: StoryInline[] }                       // 地の文の段落
  | { kind: "line"; speaker: string; en: StoryInline[]; ja: string }; // 台詞（英文と和訳）

type Story = {
  id: string;              // スラッグ。例 "whose-strawman"。一度決めたら変えない
  number: number;          // 表示番号（1, 2, …）
  title: string;
  category: CategoryId;    // 主な場面
  setupJa: string;         // 場面設定（1〜2文）
  body: StoryBlock[];      // 本文（区切り線の前）
  punchline: StoryBlock[]; // オチ（区切り線の後ろ）
  termIds: string[];       // 登場する用語ID（記法から自動で集める。初出の順、重複なし）
};
```

### 5.2 `src/data/stories.json` の形式

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-12-05T09:00:00.000Z",
  "stories": [
    {
      "id": "whose-strawman",
      "number": 1,
      "title": "たたき台は、誰のもの？",
      "category": "deliverables",
      "setupJa": "提案書の提出前日。新任マネージャーの佐藤は、初めてクライアント向けの資料づくりを任された。",
      "body": [
        { "kind": "line", "speaker": "高橋", "ja": "いいたたき台だね。",
          "en": [{ "kind": "text", "text": "It's a good " }, { "kind": "term", "termId": "strawman", "text": "strawman" }, { "kind": "text", "text": "." }] }
      ],
      "punchline": [{ "kind": "para", "inlines": [{ "kind": "text", "text": "翌朝、…" }] }],
      "termIds": ["deck", "strawman", "sanity-check", "socialize"]
    }
  ]
}
```

- 同期スクリプトが生成する。**手で編集しない**。並び順は `number` の昇順。
- ステータスが「確認済み」のストーリーだけを出力する。

### 5.3 Notion ストーリーDB

| プロパティ | 型 | 必須 | JSONの項目 |
| --- | --- | --- | --- |
| タイトル | タイトル | ○ | `title` |
| ID | テキスト | ○ | `id` |
| 番号 | 数値 | ○ | `number` |
| カテゴリ | セレクト（9択） | ○ | `category` |
| 場面設定 | テキスト | ○ | `setupJa` |
| ステータス | セレクト：下書き／確認待ち／確認済み | ○ | 出力対象の判定のみ |
| 出典メモ | テキスト | | 出力しない |
| （ページ本文） | 段落・引用・区切り線 | ○ | `body`・`punchline`（[F-15 設計](features/stories.md) 4章の記法） |

### 5.4 検証ルール

| # | ルール | 違反時 |
| --- | --- | --- |
| SR-1 | 必須項目がすべてあり、空でない。本文とオチがそれぞれ1ブロック以上ある | エラー |
| SR-2 | `id` は V-2 と同じ形式で、ストーリー全体で重複しない。`number` は1以上の整数で重複しない | エラー |
| SR-3 | ページ本文に段落・引用・区切り線以外のブロックがない。区切り線はちょうど1本 | エラー |
| SR-4 | 引用は「話し手：英文」の1行目と、和訳の2行目からなる | エラー |
| SR-5 | `[[用語ID]]` がすべて確認済みの用語を指し、記法が閉じている | エラー（下書きの用語を指す場合も、そのストーリーは出力せずエラーにする） |
| SR-6 | 登場する用語（重複を除く）が4〜6語 | エラー |
| SR-7 | 本文とオチの文字数（記法を除く）が 800〜1,200字。台詞が1つ以上ある | 警告 |
| SR-8 | 確認済みのストーリーが1話以上ある（`/stories/[id]` を静的に生成するため） | エラー（ストーリーの画面を公開した後） |

## 6. 類義語グループ（v1.1・F-16）

### 6.1 型定義

```ts
type Formality = "casual" | "neutral" | "formal"; // くだけた／ふつう／かしこまった

type SynonymMember = {
  termId?: string;      // 収録語の用語ID
  expression?: string;  // 収録外の表現（英語）。termId とどちらか一方だけ
  formality: Formality;
  usageJa: string;      // 使い分けの説明（1〜2文）
  exampleEn?: string;   // 収録外は必須。収録語は省略可（省略時は用語の例文を表示）
  exampleJa?: string;   // exampleEn と必ず対で書く
};

type SynonymGroup = {
  id: string;              // スラッグ。例 "talk-later"
  themeJa: string;         // テーマ（例：あとで改めて話す）
  commonMeaningJa: string; // 共通の意味
  tipJa?: string;          // 使い分けのポイント（1〜2文）
  category: CategoryId;    // 主なカテゴリ
  members: SynonymMember[]; // 2〜5、表示順
};
```

### 6.2 出力ファイル

| ファイル | 内容 | 読み込む画面 |
| --- | --- | --- |
| `src/data/synonyms.json` | `{ schemaVersion: 1, generatedAt, groups: SynonymGroup[] }`。並び順はカテゴリ順 → `themeJa` 順 | 類義語の画面、用語一覧（リンクの表示用） |
| `src/data/synonym-exclusions.json` | `{ schemaVersion: 1, pairs: [string, string][] }`。同じグループの収録語の組（6.4）。各組は ID の辞書順、全体も辞書順 | クイズの出題エンジン |

### 6.3 Notion 類義語グループDB・類義語の表現DB

**類義語グループDB**（1グループ = 1ページ）

| プロパティ | 型 | 必須 | JSONの項目 |
| --- | --- | --- | --- |
| テーマ | タイトル | ○ | `themeJa` |
| ID | テキスト | ○ | `id` |
| 共通の意味 | テキスト | ○ | `commonMeaningJa` |
| 使い分けのポイント | テキスト | | `tipJa` |
| カテゴリ | セレクト（9択） | ○ | `category` |
| ステータス | セレクト：下書き／確認待ち／確認済み | ○ | 出力対象の判定のみ |
| 表現 | リレーション（類義語の表現DB、双方向） | ○ | `members` |

**類義語の表現DB**（1表現 = 1ページ）

| プロパティ | 型 | 必須 | JSONの項目 |
| --- | --- | --- | --- |
| 表現 | タイトル | ○ | 収録語なら用語の英語を書く（確認用。出力には用語データの `term` を使う）。収録外なら `expression` |
| グループ | リレーション（類義語グループDB） | ○ | 所属（1つ） |
| 用語 | リレーション（用語DB） | | `termId`（収録語のとき） |
| 並び順 | 数値 | ○ | `members` の順 |
| 丁寧さ | セレクト：くだけた／ふつう／かしこまった | ○ | `formality` |
| 使い分け | テキスト | ○ | `usageJa` |
| 例文 | テキスト | 収録外は○ | `exampleEn` |
| 例文の和訳 | テキスト | 例文があれば○ | `exampleJa` |

グループのステータスが「確認済み」なら、そのグループの表現をすべて出力する（表現ごとのステータスは持たない）。

### 6.4 誤答除外への反映

同期スクリプトは、確認済みのグループごとに、収録語（`termId` があるもの）の**すべての組**を `synonym-exclusions.json` に書き出す。出題エンジンは、用語の `distractorExclusions`（2.4）とこの組を合わせて、双方向の除外として扱う。

### 6.5 検証ルール

| # | ルール | 違反時 |
| --- | --- | --- |
| SY-1 | グループの必須項目がすべてあり、空でない | エラー |
| SY-2 | `id` は V-2 と同じ形式で、グループ全体で重複しない | エラー |
| SY-3 | 表現が2〜5個。並び順が重複しない | エラー |
| SY-4 | 各表現は `termId` と `expression` のどちらか一方だけを持つ。`termId` は確認済みの用語を指す | エラー（下書きの用語を指す場合は、そのグループを出力せずエラーにする） |
| SY-5 | 収録外の表現は `exampleEn` と `exampleJa` がある。収録語で片方だけ書いたものはエラー | エラー |
| SY-6 | 同じグループに同じ用語・同じ表現が2回入っていない | エラー |
| SY-7 | 誤答除外（2.4）と 6.4 の組を合わせても V-7 を満たす | エラー |
| SY-8 | 確認済みのグループが1つ以上ある（`/synonyms/[id]` を静的に生成するため） | エラー（類義語の画面を公開した後） |
| SY-9 | 収録外の表現が、収録語の `term` と同じ文字列でない（同じなら `termId` で指す） | 警告 |
