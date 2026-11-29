// F-16 類義語（features/synonyms.md）。リンクでの移動で確かめる（Activity の状態保持を含む）
import { expect, test } from "@playwright/test";
import { answer } from "./helpers";

test("タブから一覧 → 検索 → 詳細 → 用語一覧 → 一覧へ戻ると検索語が残っている", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "メイン" }).getByRole("link", { name: "類義語" }).click();
  await expect(page.getByRole("heading", { name: /^類義語（\d+グループ）$/ })).toBeVisible();

  await page.getByRole("searchbox", { name: "類義語を検索" }).fill("circle");
  const cards = page.getByRole("main").getByRole("link", { name: /あとで改めて話す/ });
  await expect(cards).toHaveCount(1);
  await cards.click();

  await expect(page).toHaveURL(/\/synonyms\/talk-later$/);
  await expect(page.getByRole("heading", { level: 1, name: "あとで改めて話す" })).toBeVisible();
  const members = page.getByRole("list", { name: "表現" }).getByRole("listitem");
  await expect(members).toHaveCount(4);
  await expect(members.first()).toContainText("circle back");
  await expect(members.first()).toContainText("ふつう");
  await expect(page.getByRole("region", { name: "使い分けのポイント" })).toBeVisible();
  await expect(members.nth(3)).toContainText("revisit"); // 収録外の表現（例文つき）
  await expect(members.nth(3).getByRole("link", { name: "用語一覧で見る" })).toHaveCount(0);

  await members.first().getByRole("link", { name: "用語一覧で見る" }).click();
  await expect(page).toHaveURL(/\/terms#circle-back$/);
  await expect(page.getByRole("button", { name: /circle back/, expanded: true })).toBeVisible();

  await page.goBack();
  await page.getByRole("link", { name: "類義語の一覧へ戻る" }).click();
  await expect(page.getByRole("searchbox", { name: "類義語を検索" })).toHaveValue("circle");
});

test("用語一覧の解説から、その用語が入っている類義語グループへ移れる（クイズの解説には出さない）", async ({ page }) => {
  await page.goto("/terms#take-it-offline");
  await page.getByRole("link", { name: "類義語：あとで改めて話す ›" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "あとで改めて話す" })).toBeVisible();

  await page.goto("/quiz?src=all&n=5");
  await answer(page, true);
  await expect(page.getByRole("link", { name: /^類義語：/ })).toHaveCount(0);
});

test("ホームの入口から一覧へ移れ、ないグループのIDは404になる", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: /類義語/ }).click();
  await expect(page).toHaveURL(/\/synonyms$/);
  await page.getByRole("searchbox", { name: "類義語を検索" }).fill("zzzz");
  await expect(page.getByText("該当するグループがありません")).toBeVisible();

  const res = await page.goto("/synonyms/no-such-group");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "ページが見つかりません" })).toBeVisible();
});
