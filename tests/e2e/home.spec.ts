// ホームの新デザイン（visual-design.md 7章）。タブバーと「Jargonとは？」
import { expect, test } from "@playwright/test";
import termsFile from "../../src/data/terms.json";

const TERM_COUNT = termsFile.terms.length;

test("タイトル・サブタイトルを表示し、タブバーで今いる画面が分かる", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Jargonを攻略しよう！" })).toBeVisible();
  await expect(page.getByText("外資系・コンサルでJargonに悩まされているすべての人へ")).toBeVisible();
  const nav = page.getByRole("navigation", { name: "メイン" });
  await expect(nav.getByRole("link", { name: "ホーム", exact: true })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "用語一覧" }).click();
  await expect(page).toHaveURL(/\/terms/);
  await expect(nav.getByRole("link", { name: "用語一覧" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "ホーム", exact: true })).not.toHaveAttribute("aria-current", "page");
});

test("問題数を選ぶと見出しの問題数も変わる", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "20問" }).check({ force: true });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("20問で、");
});

test("「Jargonとは？」を開いて閉じると入口にフォーカスが戻り、開いている間は Enter でクイズを始めない", async ({ page }) => {
  await page.goto("/");
  const entry = page.getByRole("button", { name: /Jargonとは？/ });
  await entry.click();
  const sheet = page.getByRole("dialog", { name: "Jargonとは？" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("circle back")).toBeVisible();
  await expect(sheet.getByText(`頻出の${TERM_COUNT}表現`, { exact: false })).toBeVisible();

  // シートの本文にフォーカスがある状態で Enter を押しても、クイズは始まらない
  await sheet.getByRole("heading", { name: "Jargonとは？" }).click();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/$/);

  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(entry).toBeFocused();

  await entry.click();
  await sheet.getByRole("button", { name: "わかった" }).click();
  await expect(sheet).toBeHidden();
});

test("説明シートを開いたまま別の画面へ移って戻っても、シートは閉じている", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Jargonとは？/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  // モーダルの外は操作できないので、ブラウザの「戻る」「進む」で画面を行き来する
  await page.goto("/terms");
  await page.goBack();
  await expect(page.getByRole("button", { name: /Jargonとは？/ })).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
});

// Ph2.0（basic-design.md 12章）：全用語に難易度が付くまでは、難易度の選択・用語のないカテゴリ9を出さない
test("難易度とカテゴリ9は、データがそろったときにだけ表示する", async ({ page }) => {
  const { terms } = (await import("../../src/data/terms.json", { with: { type: "json" } })).default as {
    terms: { category: string; difficulty?: string }[];
  };
  const hasDifficulty = terms.every((t) => t.difficulty);
  const hasSystemDev = terms.some((t) => t.category === "system-dev");

  await page.goto("/");
  await expect(page.getByText(/対象 \d+語/)).toBeVisible();
  await expect(page.getByRole("group", { name: "難易度（複数選べる）" })).toHaveCount(hasDifficulty ? 1 : 0);
  await expect(page.getByRole("button", { name: /^開発/ })).toHaveCount(hasSystemDev ? 1 : 0);

  await page.getByRole("link", { name: "用語一覧" }).first().click();
  await expect(page).toHaveURL(/\/terms/);
  await expect(page.getByRole("group", { name: "難易度で絞り込む" })).toHaveCount(hasDifficulty ? 1 : 0);
});

test("lv 付きの URL でもクイズを始められる（移行期間は難易度で絞らない）", async ({ page }) => {
  await page.goto("/quiz?src=all&lv=expert,bogus&n=5");
  await expect(page.getByText("1 / 5")).toBeVisible();
});
