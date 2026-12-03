// ST 4.2 最優先要件（PRD R-1〜R-3）
import { expect, test, type Page } from "@playwright/test";
import { TERMS, checkAndAnswer, isProject, playSet, readProgress } from "./support";

test("ST-R01 クイズ開始後〜結果まで、ネットワーク通信が0件 @core", async ({ page }) => {
  await page.goto("/quiz?src=all&n=10");
  await expect(page.getByText("1 / 10", { exact: true })).toBeVisible();
  // Ph2.0：解説は最初の問題の表示後に読み込む（ADR 0007 の改訂）。その完了後から数える
  await expect(page.locator("html")).toHaveAttribute("data-term-details", "ready");
  await page.waitForLoadState("networkidle");
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await playSet(page, 10, (i) => i % 2 === 0);
  expect(requests).toEqual([]);
});

/**
 * 操作（keydown）から、画面の DOM が更新されレイアウト（文字の組版・フォント選択を含む）が終わるまでの時間を測る。
 * ヘッドレス Chromium は描画（paint）のタイミングが不規則で計測に使えないため（ST で確認）、
 * レイアウトを強制した時点までをアプリの処理時間とする。描画を含む実ブラウザでの値は ST 結果報告書に記録する。
 */
async function installTimer(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __t0: number; __lat: number[] };
    w.__lat = [];
    window.addEventListener("keydown", () => (w.__t0 = performance.now()), { capture: true });
    new MutationObserver(() => {
      if (!w.__t0) return;
      void document.body.offsetHeight; // レイアウトを確定させる
      w.__lat.push(performance.now() - w.__t0);
      w.__t0 = 0;
    }).observe(document.querySelector("main")!, { childList: true, subtree: true, characterData: true, attributes: true });
  });
}

async function measure(page: Page, n: number) {
  await page.goto(`/quiz?src=all&n=${n}`);
  await expect(page.getByText(`1 / ${n}`, { exact: true })).toBeVisible();
  await installTimer(page);
  await playSet(page, n);
  return page.evaluate(() => (window as unknown as { __lat: number[] }).__lat);
}

const stats = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return { n: s.length, median: Math.round(s[Math.floor(s.length / 2)]), p95: Math.round(s[Math.floor(s.length * 0.95)]), max: Math.round(s.at(-1)!) };
};

test("ST-R02 回答→正誤表示、次へ→次の問題が100ms以内（通常） @perf", async ({ page }, info) => {
  const lat = await measure(page, 20);
  const s = stats(lat);
  info.annotations.push({ type: "measure", description: `R-1 応答時間(ms) ${info.project.name}: ${JSON.stringify(s)}` });
  expect(s.n).toBeGreaterThanOrEqual(39); // 20回答 + 19回の次へ（最後は結果画面）
  expect(s.p95, `p95=${s.p95}ms`).toBeLessThanOrEqual(100);
});

test("ST-R02 CPUを4倍低速化しても100ms以内 @perf", async ({ page }, info) => {
  test.skip(!isProject(info, "chromium"), "CPU低速化は Chromium の DevTools 機能で行う");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const s = stats(await measure(page, 20));
  info.annotations.push({ type: "measure", description: `R-1 応答時間 CPU×4(ms) ${info.project.name}: ${JSON.stringify(s)}` });
  expect(s.p95, `p95=${s.p95}ms`).toBeLessThanOrEqual(100);
});

test("ST-R03 キー操作：1〜4で回答、Enterで次へ、押しっぱなし・連打で二重に進まない、結果画面500msガード @core", async ({ page }) => {
  await page.goto("/quiz?src=all&n=5");
  for (const key of ["1", "2", "3", "4"]) {
    await page.goto("/quiz?src=all&n=5");
    await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
    await page.keyboard.press(key);
    await expect(page.getByRole("region", { name: "解説" })).toBeVisible();
  }
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(page.getByText("2 / 5", { exact: true })).toBeVisible();
  for (let i = 2; i <= 5; i++) {
    await checkAndAnswer(page, true);
    if (i < 5) await page.keyboard.press("Enter");
  }
  for (let i = 0; i < 4; i++) await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "結果" })).toBeVisible();
  // 500ms 経過後の Enter は「同じ条件でもう一度」
  await page.waitForTimeout(600); // 結果画面に入って 500ms は Enter を受け付けない仕様のため、意図的に待つ
  await page.locator("body").click({ position: { x: 5, y: 5 } }); // フォーカスをボタン以外へ
  await page.keyboard.press("Enter");
  await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
});

test("ST-R04 全用語に例文と和訳があり、用語一覧で用語・例文の両方に再生ボタンがある", async ({ page }, info) => {
  test.skip(!isProject(info, "chromium-desktop"), "全件の確認は1環境で実施");
  test.setTimeout(180_000);
  for (const t of TERMS) {
    expect(t.exampleEn.trim(), `${t.id} 例文`).not.toBe("");
    expect(t.exampleJa.trim(), `${t.id} 和訳`).not.toBe("");
  }
  await page.goto("/terms");
  const rows = page.locator("main li");
  await expect(rows).toHaveCount(TERMS.length);
  for (let i = 0; i < TERMS.length; i++) {
    const row = rows.nth(i);
    await row.getByRole("button", { expanded: false }).first().click();
    await expect(row.getByRole("button", { name: /を再生$/ })).toHaveCount(2); // 用語＋例文
    await expect(row.getByRole("button", { name: "例文を再生" })).toBeVisible();
  }
});

test("ST-R05 間違えた問題を、複数のセットをまたいで何度でも復習できる（再読み込み後も残る） @core", async ({ page }) => {
  await page.goto("/quiz?src=all&n=5");
  const first = await playSet(page, 5, (i) => i > 2); // 1,2問目を間違える
  await page.goto("/quiz?src=all&n=5");
  await playSet(page, 5); // 別のセットを解く
  await page.reload();
  const rv = (await readProgress(page)).review;
  expect(Object.keys(rv)).toEqual(expect.arrayContaining([first[0].id, first[1].id]));
  await page.goto("/review");
  await page.getByRole("link", { name: /^復習を始める/ }).click();
  const count = Object.keys(rv).length;
  await playSet(page, count, () => false); // わざと間違えても残る
  await page.goto("/review");
  await expect(page.getByRole("tab", { name: `復習リスト（${count}）` })).toBeVisible();
});
