import { expect, test } from "@playwright/test";
import { answer } from "./helpers";

test("トップページからクイズを始められる", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Jargon Drill");
  await expect(page.getByText("対象 120語")).toBeVisible();
  await page.getByRole("button", { name: "会議", exact: false }).first().click();
  await page.getByRole("radio", { name: "5問" }).check({ force: true });
  await page.getByRole("button", { name: /スタート/ }).click();
  await expect(page).toHaveURL(/\/quiz\?src=all&cat=meeting&n=5/);
  await expect(page.getByText("1 / 5")).toBeVisible();
});

test("5問をキーボードだけで完走し、結果と振り返りが表示される（Enterで二重に進まない）", async ({ page }) => {
  await page.goto("/quiz?src=all&n=5");
  for (let i = 1; i <= 5; i++) {
    await expect(page.getByText(`${i} / 5`)).toBeVisible();
    await answer(page, i % 2 === 1); // 1,3,5問目は正解、2,4問目は不正解
    await expect(page.getByRole("button", { name: i === 5 ? /結果を見る/ : /次へ/ })).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("heading", { name: "結果" })).toBeVisible();
  await expect(page.getByText("3 / 5")).toBeVisible();
  await expect(page.getByText("正答率 60%")).toBeVisible();
  await expect(page.getByRole("button", { name: /間違えた2問だけもう一度/ })).toBeVisible();
  // 振り返り：5問すべてが並び、間違えた問題は最初から展開されている
  const review = page.getByRole("region", { name: "振り返り" });
  await expect(review.getByRole("listitem")).toHaveCount(5);
  await expect(review.getByRole("button", { expanded: true })).toHaveCount(2);
});

test("R-1: クイズ中はサーバーと通信しない", async ({ page }) => {
  await page.goto("/quiz?src=all&n=5");
  await expect(page.getByText("1 / 5")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  for (let i = 1; i <= 5; i++) {
    await answer(page, true);
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("heading", { name: "結果" })).toBeVisible();
  expect(requests).toEqual([]);
});

test("間違えた用語が復習リストに入り、2回連続正解で外れる", async ({ page }) => {
  await page.goto("/quiz?src=all&n=5");
  await answer(page, false);
  const missed = (await page.getByRole("heading", { level: 1 }).innerText()).trim();

  await page.goto("/review");
  await expect(page.getByRole("tab", { name: "復習リスト（1）" })).toBeVisible();
  await expect(page.getByRole("button", { name: new RegExp(missed) })).toBeVisible();

  for (let round = 0; round < 2; round++) {
    await page.goto("/quiz?src=review&n=20");
    await expect(page.getByRole("heading", { level: 1, name: missed })).toBeVisible();
    await answer(page, true);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "結果" })).toBeVisible();
  }
  await expect(page.getByText("復習リストに0語追加、1語卒業しました")).toBeVisible();
  await page.goto("/review");
  await expect(page.getByText("復習する用語はありません。")).toBeVisible();
});

test("復習リストが空なら案内を表示する", async ({ page }) => {
  await page.goto("/quiz?src=review");
  await expect(page.getByText("復習する用語はありません。")).toBeVisible();
});
