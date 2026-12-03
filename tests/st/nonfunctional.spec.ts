// ST 4.4 非機能
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { checkAndAnswer, isProject, playSet, seedProgress } from "./support";

const PAGES = ["/", "/quiz?src=all&n=5", "/review", "/terms", "/synonyms", "/synonyms/talk-later", "/stories", "/stories/whose-strawman"];

async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
}

const summarize = (vs: Awaited<ReturnType<typeof axe>>) =>
  vs.map((v) => `${v.id}(${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);

for (const scheme of ["light", "dark"] as const) {
  test(`ST-A01/A02 axe-core：全画面・主要状態で重大な違反0件（コントラスト含む／${scheme}）`, async ({ page }, info) => {
    test.skip(isProject(info, "firefox"), "主対象エンジンで実施");
    await page.emulateMedia({ colorScheme: scheme });
    const found: string[] = [];
    const check = async (label: string) => found.push(...summarize(await axe(page)).map((s) => `${label}: ${s}`));

    await seedProgress(page, { bookmarks: ["deck"], review: { strawman: 1 } });
    await page.goto("/");
    await check("ホーム");
    await page.goto("/quiz?src=all&n=5");
    await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
    await check("出題");
    await checkAndAnswer(page, false);
    await check("解説（不正解）");
    await page.keyboard.press("Enter");
    await checkAndAnswer(page, true);
    await check("解説（正解）");
    await page.goto("/quiz?src=all&n=5");
    await playSet(page, 5, (i) => i !== 1);
    await check("結果");
    await page.goto("/review");
    await check("見直し（復習）");
    await page.goto("/review#bookmarks");
    await check("見直し（ブックマーク）");
    await page.goto("/terms#deck");
    await check("用語一覧（展開）");
    await page.goto("/synonyms");
    await check("類義語一覧");
    await page.goto("/synonyms/talk-later");
    await check("類義語詳細");
    await page.goto("/stories");
    await check("ストーリー一覧");
    await page.goto("/stories/whose-strawman");
    await page.getByRole("button", { name: "deck", exact: true }).first().click();
    await check("ストーリー詳細（意味を開いた状態）");
    await page.goto("/no-such-page");
    await check("404");
    expect(found, found.join("\n")).toEqual([]);
  });
}

test("ST-A03 キーボードだけでホーム→クイズ完走→見直し→用語一覧まで操作でき、フォーカス枠が見える @core", async ({ page }, info) => {
  test.skip(isProject(info, "webkit"), "WebKit は既定で Tab がリンクに移動しないため（OS設定依存）Chromium・Firefox で実施");
  await page.goto("/");
  // Tab でスタートボタンへ
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    const name = await page.evaluate(() => document.activeElement?.textContent ?? "");
    if (name.includes("スタート")) break;
  }
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
  expect(outline, "フォーカス枠").not.toBe("none");
  await page.keyboard.press("Enter");
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`${i} / 10`, { exact: true })).toBeVisible();
    await page.keyboard.press("1");
    await expect(page.getByRole("region", { name: "解説" })).toBeVisible();
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("heading", { name: "結果" })).toBeVisible();
  // Tab でヘッダーの「見直し」へ
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Shift+Tab");
    if ((await page.evaluate(() => document.activeElement?.getAttribute("href"))) === "/review") break;
  }
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/review/);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/terms/);
});

test("ST-A04 支援技術向け：正誤の aria-live、ボタン・タブ・展開の状態 @core", async ({ page }) => {
  await page.goto("/quiz?src=all&n=5");
  await checkAndAnswer(page, false);
  await expect(page.locator("[aria-live=polite]")).toContainText("不正解。正解は");
  await page.goto("/");
  await expect(page.getByRole("button", { name: "すべて" })).toHaveAttribute("aria-pressed", "true");
  await page.goto("/review");
  await expect(page.getByRole("tab", { name: /復習リスト/ })).toHaveAttribute("aria-selected", "true");
  await page.goto("/terms");
  const row = page.getByRole("button", { name: /^重要表現 deck/ });
  await expect(row).toHaveAttribute("aria-expanded", "false");
  await row.click();
  await expect(row).toHaveAttribute("aria-expanded", "true");
});

test("ST-A05 prefers-reduced-motion で動きが止まる", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/quiz?src=all&n=5");
  await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
  const d = await page.evaluate(() => getComputedStyle(document.querySelector("[aria-hidden=true] > div")!).transitionDuration);
  expect(parseFloat(d)).toBeLessThanOrEqual(0.001);
});

for (const width of [320, 375, 768, 1280]) {
  test(`ST-C01 幅${width}px：全画面・ライト/ダークで横はみ出しがない`, async ({ page }, info) => {
    test.skip(!isProject(info, "chromium-desktop"), "画面幅は Chromium で網羅し、エンジン差は他ケースで確認");
    await page.setViewportSize({ width, height: 800 });
    const overflow: string[] = [];
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const path of [...PAGES, "/terms#socialize"]) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        if (path.startsWith("/quiz")) await checkAndAnswer(page, false);
        const w = await page.evaluate(() => document.documentElement.scrollWidth);
        if (w > width) overflow.push(`${scheme} ${path}: scrollWidth=${w}`);
      }
    }
    expect(overflow, overflow.join("\n")).toEqual([]);
  });
}

test("ST-P02/S01 初回表示の転送量（ADR 0007：ホーム 230KB・ほか 320KB 以内）、zod 非同梱、秘密情報なし、外部ドメインへの通信なし", async ({ browser }, info) => {
  test.skip(!isProject(info, "chromium-desktop"), "配信物の確認は1環境で実施");
  const origin = new URL(info.project.use.baseURL!).origin;
  const perPage: Record<string, number> = {};
  const jsPerPage: Record<string, number> = {};
  const external: string[] = [];
  const jsUrls = new Set<string>();
  for (const path of PAGES) {
    // ページごとに新しいコンテキスト（キャッシュなし）で開き、そのページの初回表示で受信した JS を合計する
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    p.on("request", (r) => {
      if (!r.url().startsWith(origin) && !r.url().startsWith("data:")) external.push(r.url());
    });
    await p.goto(path, { waitUntil: "networkidle" });
    const js = await p.evaluate(() =>
      (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
        .map((e) => ({ url: e.name, js: e.initiatorType === "script" || e.name.endsWith(".js"), bytes: e.transferSize || e.encodedBodySize })),
    );
    const nav = await p.evaluate(() => (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).transferSize);
    js.filter((j) => j.js).forEach((j) => jsUrls.add(j.url));
    jsPerPage[path] = Math.round(js.filter((j) => j.js).reduce((a, j) => a + j.bytes, 0) / 1024);
    perPage[path] = Math.round((nav + js.reduce((a, j) => a + j.bytes, 0)) / 1024);
    await ctx.close();
  }
  info.annotations.push({ type: "measure", description: `初回表示の転送量(KB, 圧縮後・HTML含む) ${JSON.stringify(perPage)} / うちJS ${JSON.stringify(jsPerPage)}` });
  for (const [path, kb] of Object.entries(perPage)) {
    expect(jsPerPage[path], `${path} の初回JS`).toBeGreaterThan(0);
    expect(kb, `${path} の転送量 ${kb}KB`).toBeLessThanOrEqual(path === "/" ? 230 : 320);
  }
  // 配信中の JS 本文を検査
  const ctx = await browser.newContext();
  for (const u of jsUrls) {
    const body = await (await ctx.request.get(u)).text();
    expect(body, `${u}: zod が含まれない`).not.toContain("ZodError");
    for (const secret of ["ntn_", "secret_", "NOTION_TOKEN"]) expect(body, `${u}: ${secret}`).not.toContain(secret);
  }
  await ctx.close();
  expect(external, external.join("\n")).toEqual([]);
});

test("ST-S02 全ページに noindex が付いている @core", async ({ page }) => {
  for (const path of [...PAGES, "/no-such-page"]) {
    await page.goto(path);
    const metas = await page.locator('meta[name="robots"]').evaluateAll((els) => els.map((e) => e.getAttribute("content") ?? ""));
    expect(metas.length, path).toBeGreaterThan(0);
    for (const c of metas) expect(c, path).toContain("noindex");
  }
});
