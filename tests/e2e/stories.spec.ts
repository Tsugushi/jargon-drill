// F-15 ストーリー（features/stories.md）。リンクでの移動で確かめる（Activity の状態保持を含む）
import { expect, test } from "@playwright/test";

test("タブから一覧 → 詳細。用語を押すと段落の直後に意味が開き、Esc で閉じてボタンにフォーカスが戻る", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "メイン" }).getByRole("link", { name: "ストーリー" }).click();
  await expect(page.getByRole("heading", { name: /^ストーリー（\d+話）$/ })).toBeVisible();
  await page.getByRole("main").getByRole("listitem").getByRole("link", { name: /たたき台は、誰のもの？/ }).click();

  await expect(page).toHaveURL(/\/stories\/whose-strawman$/);
  await expect(page.getByRole("heading", { level: 1, name: "たたき台は、誰のもの？" })).toBeVisible();
  await expect(page.getByRole("region", { name: "オチ" })).toBeVisible();
  await expect(page.getByRole("region", { name: "この話に出てきた表現" }).getByRole("listitem")).toHaveCount(5);

  const deck = page.getByRole("button", { name: "deck", exact: true }).first();
  await expect(deck).toHaveAttribute("aria-expanded", "false");
  await deck.click();
  await expect(deck).toHaveAttribute("aria-expanded", "true");
  const panel = page.getByRole("region", { name: "deckの意味" });
  await expect(panel).toContainText("プレゼン用のスライド資料");

  // 別の用語を押すと、開くのは1つだけ
  const strawman = page.getByRole("button", { name: "strawman", exact: true }).first();
  await strawman.click();
  await expect(page.getByRole("region", { name: "deckの意味" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "strawmanの意味" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "strawmanの意味" })).toHaveCount(0);
  await expect(strawman).toBeFocused();
});

test("次の話へ移ると開いていた意味は閉じ、一覧に戻ってから同じ話を開いても閉じている", async ({ page }) => {
  await page.goto("/stories/whose-strawman");
  await page.getByRole("button", { name: "deck", exact: true }).first().click();
  await expect(page.getByRole("region", { name: "deckの意味" })).toBeVisible();

  await page.getByRole("navigation", { name: "前後の話" }).getByRole("link", { name: /次の話/ }).click();
  await expect(page).toHaveURL(/\/stories\/where-circle-back-goes$/);
  await expect(page.getByRole("region", { name: /の意味$/ })).toHaveCount(0);

  await page.getByRole("link", { name: "ストーリーの一覧へ戻る" }).click();
  await page.getByRole("main").getByRole("listitem").getByRole("link", { name: /たたき台は、誰のもの？/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "たたき台は、誰のもの？" })).toBeVisible();
  await expect(page.getByRole("region", { name: /の意味$/ })).toHaveCount(0);
});

test("「この話に出てきた表現」から用語一覧へ移れ、ないIDは404になる", async ({ page }) => {
  await page.goto("/stories/whose-strawman");
  await page.getByRole("link", { name: "sanity checkを用語一覧で見る" }).click();
  await expect(page).toHaveURL(/\/terms#sanity-check$/);
  await expect(page.getByRole("button", { name: /sanity check/, expanded: true })).toBeVisible();

  const res = await page.goto("/stories/no-such-story");
  expect(res?.status()).toBe(404);
});
