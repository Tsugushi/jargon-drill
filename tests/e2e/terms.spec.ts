import { expect, test } from "@playwright/test";

test("用語一覧で検索し、解説を開いてブックマークできる", async ({ page }) => {
  await page.goto("/terms");
  await expect(page.getByRole("heading", { name: "用語一覧（120語）" })).toBeVisible();
  await page.getByRole("searchbox", { name: "用語を検索" }).fill("Strawman");
  const rows = page.getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await rows.getByRole("button", { name: /strawman/ }).click();
  await expect(page.getByText("議論のたたき台").first()).toBeVisible();
  await page.getByRole("button", { name: "strawman をブックマーク" }).click();
  await expect(page.getByRole("button", { name: "strawman のブックマークを外す" })).toBeVisible();

  await page.goto("/review#bookmarks");
  await expect(page.getByRole("tab", { name: "ブックマーク（1）", selected: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /strawman/ })).toBeVisible();
});

test("日本語でも検索でき、該当なしの表示がある", async ({ page }) => {
  await page.goto("/terms");
  await page.getByRole("searchbox", { name: "用語を検索" }).fill("根本原因");
  await expect(page.getByRole("button", { name: /root cause/ })).toBeVisible();
  await page.getByRole("searchbox", { name: "用語を検索" }).fill("zzzz");
  await expect(page.getByText("該当する用語がありません")).toBeVisible();
});

test("#id 付きで開くとその用語が展開される", async ({ page }) => {
  await page.goto("/terms#circle-back");
  await expect(page.getByRole("button", { name: /circle back/, expanded: true })).toBeVisible();
});
