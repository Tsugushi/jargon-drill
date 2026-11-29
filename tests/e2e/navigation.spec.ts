import { expect, test, type Page } from "@playwright/test";
import { answer } from "./helpers";

// 画面遷移をまたぐ操作（ページの読み込み直しをしない、アプリ内の移動）の確認。
// Next.js 16 + Cache Components は移動したページを破棄せずに状態ごと保持する（<Activity>）ため、
// 「前回の状態が残っていないか」を、page.goto ではなくリンク・ボタンの操作で確かめる。

async function finishQuiz(page: Page, total: number) {
  for (let i = 1; i <= total; i++) {
    await expect(page.getByText(`${i} / ${total}`)).toBeVisible();
    await answer(page, true);
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("heading", { name: "結果" })).toBeVisible();
}

test("結果画面 →「ホームへ」→ スタートで、新しいクイズが1問目から始まる", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "5問" }).check({ force: true });
  await page.getByRole("button", { name: /スタート/ }).click();
  await finishQuiz(page, 5);

  await page.getByRole("link", { name: "ホームへ" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("button", { name: /スタート/ }).click();
  await expect(page.getByText("1 / 5")).toBeVisible();
  await expect(page.getByRole("heading", { name: "結果" })).toHaveCount(0);
});

test("解説を出したまま「× 中断」でホームに戻ってからスタートしても、新しいクイズになる", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "5問" }).check({ force: true });
  await page.getByRole("button", { name: /スタート/ }).click();
  await answer(page, true); // 1問目の解説を出したまま離れる（クイズ中はヘッダーとナビを出さない：visual-design.md 7.1）
  await page.getByRole("link", { name: "× 中断" }).click();
  await page.getByRole("button", { name: /スタート/ }).click();
  await expect(page.getByText("1 / 5")).toBeVisible();
  await expect(page.getByRole("region", { name: "解説" })).toHaveCount(0);
});

test("「間違えた問題だけ」の後にホームからスタートすると、通常の条件に戻る", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "5問" }).check({ force: true });
  await page.getByRole("button", { name: /スタート/ }).click();
  for (let i = 1; i <= 5; i++) {
    await answer(page, i !== 1);
    await page.keyboard.press("Enter");
  }
  await page.getByRole("button", { name: /間違えた1問だけもう一度/ }).click();
  await expect(page.getByText("1 / 1")).toBeVisible();
  await page.getByRole("link", { name: "× 中断" }).click();
  await page.getByRole("button", { name: /スタート/ }).click();
  await expect(page.getByText("1 / 5")).toBeVisible();
});

test("見直し画面から復習を始めても、前回のクイズ画面が残っていない", async ({ page }) => {
  await page.goto("/quiz?src=all&n=5");
  await answer(page, false);
  await page.keyboard.press("Enter");
  // クイズ中はナビを出さない（visual-design.md 7.1）ので、中断してから見直しへ
  await page.getByRole("link", { name: "× 中断" }).click();
  await page.getByRole("link", { name: /見直し/ }).click();
  await page.getByRole("link", { name: /^復習を始める/ }).click();
  await expect(page.getByText("1 / 1")).toBeVisible();
});

test("ブラウザの「戻る」では直前の結果画面が復元される", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "5問" }).check({ force: true });
  await page.getByRole("button", { name: /スタート/ }).click();
  await finishQuiz(page, 5);
  await page.getByRole("link", { name: "ホームへ" }).click();
  await expect(page.getByRole("button", { name: /スタート/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "結果" })).toBeVisible();
  await expect(page.getByText("5 / 5")).toBeVisible();
});
