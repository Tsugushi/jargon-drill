// ST 4.3 画面遷移と状態（#9 の再発防止）。page.goto ではなくリンク・ボタンで移動する
import { expect, test } from "@playwright/test";
import { TERMS, checkAndAnswer, currentTerm, playSet, seedProgress, speechCalls, stubSpeech, STORAGE_KEY } from "./support";

const home = (page: import("@playwright/test").Page) => page.getByRole("link", { name: "ホーム", exact: true });

test("ST-N01 全画面をリンク・ボタンで行き来しても古い状態が残らない @core", async ({ page }) => {
  await stubSpeech(page);
  await page.goto("/");
  await page.getByRole("radio", { name: "5問" }).check({ force: true });
  await page.getByRole("button", { name: /スタート/ }).click();
  const q1 = await currentTerm(page);
  await checkAndAnswer(page, false); // 解説を出したまま
  // クイズ中はナビを出さない（visual-design.md 7.1）ので、中断してから移る
  await expect(page.getByRole("navigation", { name: "メイン" })).toBeHidden();
  await page.getByRole("link", { name: "× 中断" }).click();
  // 用語一覧へ → 行を開く → 音声再生中に見直しへ
  await page.getByRole("link", { name: "用語一覧" }).click();
  await page.getByRole("searchbox", { name: "用語を検索" }).fill(q1.term);
  await page.getByRole("button", { name: new RegExp(q1.term) }).first().click();
  await page.getByRole("button", { name: "例文を再生" }).first().click();
  const before = (await speechCalls(page)).length;
  await page.getByRole("link", { name: /見直し/ }).click();
  await expect.poll(async () => (await speechCalls(page)).slice(before).some((c) => c.type === "cancel"), { message: "画面を離れたら音声を止める" }).toBe(true);
  await expect(page.getByRole("tab", { name: "復習リスト（1）" })).toBeVisible();
  // 見直し → 復習を始める（新しいクイズ）
  await page.getByRole("link", { name: /^復習を始める/ }).click();
  await expect(page.getByText("1 / 1", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "解説" })).toHaveCount(0);
  await playSet(page, 1);
  // 結果 → ホームへ → スタート（新しいクイズ）
  await page.getByRole("link", { name: "ホームへ" }).click();
  await page.getByRole("button", { name: /スタート/ }).click();
  await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
  // 途中で中断 → ホーム → 再スタート
  await checkAndAnswer(page, true);
  await page.getByRole("link", { name: "× 中断" }).click();
  await page.getByRole("button", { name: /スタート/ }).click();
  await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "解説" })).toHaveCount(0);
  // 中断してホームに戻ると、ヘッダーの復習バッジが最新（クイズ中はナビを出さない：visual-design.md 7.1）
  await page.getByRole("link", { name: "× 中断" }).click();
  await expect(page.getByLabel(/復習 \d+語/)).toBeVisible();
});

test("ST-N02 ブラウザの戻る／進むで直前の画面が復元される（結果画面・用語一覧の検索語） @core", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "5問" }).check({ force: true });
  await page.getByRole("button", { name: /スタート/ }).click();
  await playSet(page, 5);
  await page.getByRole("link", { name: "用語一覧" }).click();
  await page.getByRole("searchbox", { name: "用語を検索" }).fill("deck");
  await home(page).click();
  await expect(page.getByRole("button", { name: /スタート/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("searchbox", { name: "用語を検索" })).toHaveValue("deck");
  await page.goBack();
  await expect(page.getByRole("heading", { name: "結果" })).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("searchbox", { name: "用語を検索" })).toHaveValue("deck");
});

test("ST-N03 4画面以上を移動した後（保持される3ルートを超えた後）も各画面が正しく動く", async ({ page }) => {
  await page.goto("/quiz?src=all&n=5");
  await checkAndAnswer(page, true);
  await page.getByRole("link", { name: "× 中断" }).click();
  await page.getByRole("link", { name: "用語一覧" }).click();
  await page.getByRole("link", { name: /見直し/ }).click();
  await home(page).click();
  await page.getByRole("button", { name: /スタート/ }).click();
  await expect(page.getByText(/^1 \/ \d+$/)).toBeVisible();
  await page.getByRole("link", { name: "× 中断" }).click();
  await page.getByRole("link", { name: "用語一覧" }).click();
  await expect(page.getByRole("heading", { name: `用語一覧（${TERMS.length}語）` })).toBeVisible();
  await page.getByRole("link", { name: /見直し/ }).click();
  await expect(page.getByRole("tab", { name: /復習リスト/ })).toBeVisible();
  await home(page).click();
  await page.getByRole("radio", { name: "5問" }).check({ force: true });
  await page.getByRole("button", { name: /スタート/ }).click();
  await playSet(page, 5);
});

test("ST-N04 別タブでの変更（ブックマーク・回答・全消去）が開いているタブに反映される @core", async ({ context }) => {
  const a = await context.newPage();
  const b = await context.newPage();
  await seedProgress(a, { bookmarks: [] });
  await a.goto("/review#bookmarks");
  await expect(a.getByRole("tab", { name: "ブックマーク（0）" })).toBeVisible();
  await b.goto("/terms#deck");
  await b.getByRole("button", { name: "deck をブックマーク" }).click();
  await expect(a.getByRole("tab", { name: "ブックマーク（1）" })).toBeVisible();
  await b.goto("/quiz?src=all&n=5");
  await checkAndAnswer(b, false);
  await expect(a.getByRole("tab", { name: "復習リスト（1）" })).toBeVisible();
  await b.evaluate(() => localStorage.clear());
  await expect(a.getByRole("tab", { name: "ブックマーク（0）" })).toBeVisible();
  await expect(a.getByRole("tab", { name: "復習リスト（0）" })).toBeVisible();
  void STORAGE_KEY;
});
