// ST 11章 Ph2.0 の差分ST（難易度・カテゴリ9・500語）。docs/st-plan.md 11.2
// ST-L03（保存の互換）・ST-L04（復習）・ST-L06（移行期間）はユニットテストでも確認している（11.2 の「場所」）。
import { expect, test, type Page } from "@playwright/test";
import { DIFFICULTIES } from "../../src/data/difficulty";
import { TERMS, checkAndAnswer, seedProgress, type T } from "./support";

const levelGroup = (page: Page) => page.getByRole("group", { name: "難易度（複数選べる）" });
const levelChip = (page: Page, name: string) => levelGroup(page).getByRole("button", { name: new RegExp(`^${name}`) });
const targetCount = async (page: Page) => Number((await page.getByText(/^対象 \d+語$/).innerText()).match(/\d+/)![0]);
const count = (f: (t: T) => boolean) => TERMS.filter(f).length;

test("ST-L01 難易度の選択：初期はすべて、オン／オフで対象語数が変わり、最後の1つはオフにできない。カテゴリ・★と組み合わせた語数で出題される @core", async ({ page }) => {
  await page.goto("/");
  for (const d of DIFFICULTIES) await expect(levelChip(page, d.name)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(`対象 ${TERMS.length}語`)).toBeVisible();

  // 初級をオフ → 初級の分だけ減る
  await levelChip(page, "初級").click();
  await expect(levelChip(page, "初級")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText(`対象 ${count((t) => t.difficulty !== "beginner")}語`)).toBeVisible();

  // 超上級だけにする → 最後の1つはオフにできず案内が出る
  await levelChip(page, "中級").click();
  await levelChip(page, "上級").click();
  await expect(page.getByText(`対象 ${count((t) => t.difficulty === "expert")}語`)).toBeVisible();
  await levelChip(page, "超上級").click();
  await expect(levelChip(page, "超上級")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("難易度は1つ以上選んでください")).toBeVisible();

  // 中級 ＋ カテゴリ「会議」＋ ★ の組み合わせ
  await levelChip(page, "中級").click();
  await page.getByRole("button", { name: /^会議\s*\d+$/ }).click();
  await page.getByRole("checkbox", { name: /重要表現だけ/ }).check();
  const expected = count((t) => t.category === "meeting" && t.important && (t.difficulty === "intermediate" || t.difficulty === "expert"));
  expect(expected).toBeGreaterThan(0);
  await expect(page.getByText(`対象 ${expected}語`)).toBeVisible();
  expect(await targetCount(page)).toBe(expected);

  await page.getByLabel("20問").check();
  await page.getByRole("button", { name: /スタート/ }).click();
  const n = Math.min(20, expected);
  await expect(page.getByText(`1 / ${n}`, { exact: true })).toBeVisible();
  expect(new URL(page.url()).searchParams.get("lv")).toBe("intermediate,expert");
  for (let i = 1; i <= n; i++) {
    const { term } = await checkAndAnswer(page, true);
    expect(term.category).toBe("meeting");
    expect(term.important).toBe(true);
    expect(["intermediate", "expert"]).toContain(term.difficulty);
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("heading", { name: "結果" })).toBeVisible();
});

test("ST-L02 lv で選んだ難易度の用語だけが出題され、誤答は同じカテゴリの全難易度から選ばれる。不正な lv はすべて扱い @core", async ({ page }) => {
  await page.goto("/quiz?src=all&lv=expert&n=20");
  await expect(page.getByText("1 / 20", { exact: true })).toBeVisible();
  let otherLevelDistractors = 0;
  for (let i = 1; i <= 20; i++) {
    const { term, texts } = await checkAndAnswer(page, true); // 誤答除外の組が並ばないことも確認する
    expect(term.difficulty).toBe("expert");
    for (const m of texts.filter((s) => s !== term.meaningJa)) {
      const d = TERMS.find((t) => t.category === term.category && t.meaningJa === m);
      expect(d, `${term.id}: 誤答「${m}」は同じカテゴリの用語`).toBeTruthy();
      if (d!.difficulty !== "expert") otherLevelDistractors++;
    }
    await page.keyboard.press("Enter");
  }
  // 難易度で誤答を絞らない（決定事項20）：超上級以外の意味も誤答に出る
  expect(otherLevelDistractors).toBeGreaterThan(0);

  // 不正な lv はすべての難易度として扱う
  await page.goto("/quiz?src=all&lv=bogus&n=5");
  await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();

  // すべて選択のままスタートすると URL に lv が付かない
  await page.goto("/");
  await page.getByRole("button", { name: /スタート/ }).click();
  await expect(page).toHaveURL(/\/quiz\?/);
  expect(new URL(page.url()).searchParams.has("lv")).toBe(false);
});

test("ST-L03 選んだ難易度が次回のホームで復元され、levels のない古い学習履歴でも壊れない @core", async ({ page, browser }) => {
  await page.goto("/");
  for (const name of ["初級", "中級", "超上級"]) await levelChip(page, name).click();
  await page.getByRole("button", { name: /スタート/ }).click();
  await expect(page.getByText("1 / 10", { exact: true })).toBeVisible();
  await page.goto("/");
  for (const d of DIFFICULTIES) await expect(levelChip(page, d.name)).toHaveAttribute("aria-pressed", d.id === "advanced" ? "true" : "false");
  await expect(page.getByText(`対象 ${count((t) => t.difficulty === "advanced")}語`)).toBeVisible();

  // v1.x の学習履歴（lastSetup に levels がない）
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await seedProgress(p, { lastSetup: { categories: ["meeting"], importantOnly: false, count: 5 } });
  await p.goto("/");
  for (const d of DIFFICULTIES) await expect(levelChip(p, d.name)).toHaveAttribute("aria-pressed", "true");
  await expect(p.getByText(`対象 ${count((t) => t.category === "meeting")}語`)).toBeVisible();
  await ctx.close();
});

test("ST-L04 復習・ブックマークからの出題は難易度で絞らない @core", async ({ page }) => {
  const ids = TERMS.filter((t) => t.difficulty !== "expert").slice(0, 3).map((t) => t.id);
  await seedProgress(page, { review: Object.fromEntries(ids.map((id) => [id, 0 as const])), bookmarks: ids });
  for (const src of ["review", "bookmarks"]) {
    await page.goto(`/quiz?src=${src}&lv=expert&n=5`);
    await expect(page.getByText("1 / 3", { exact: true })).toBeVisible();
    expect(ids).toContain((await checkAndAnswer(page, true)).term.id);
  }
});

test("ST-L05 出題・解説・用語一覧に難易度が文字で出る。用語一覧で難易度を絞り込め、検索・カテゴリ・★と組み合わせられる @core", async ({ page }) => {
  await page.goto("/quiz?src=all&lv=beginner&n=5");
  await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByText("難易度：初級")).toBeVisible();
  await checkAndAnswer(page, true);
  // 出題中の解説は用語の見出しを出さないため、ラベルは見出しの近く（出題の上）に出たまま（screens.md 解説ブロック）
  await expect(page.getByRole("region", { name: "解説" })).toBeVisible();
  await expect(page.getByRole("main").getByText("難易度：初級")).toBeVisible();

  await page.goto("/terms");
  const rows = page.locator("main li");
  await expect(rows).toHaveCount(TERMS.length);
  const filter = page.getByRole("group", { name: "難易度で絞り込む" });
  await filter.getByRole("button", { name: "超上級" }).click();
  await expect(rows).toHaveCount(count((t) => t.difficulty === "expert"));
  for (const text of await rows.allInnerTexts()) expect(text).toContain("超上級");

  // ★と組み合わせる
  await page.getByRole("button", { name: "重要表現のみ" }).click();
  await expect(rows).toHaveCount(count((t) => t.difficulty === "expert" && t.important));
  await page.getByRole("button", { name: "重要表現のみ" }).click();

  // カテゴリ9と組み合わせる
  await page.getByRole("group", { name: "絞り込み" }).getByRole("button", { name: "開発", exact: true }).click();
  const sysExpert = TERMS.filter((t) => t.difficulty === "expert" && t.category === "system-dev");
  await expect(rows).toHaveCount(sysExpert.length);

  // 検索と組み合わせる（英語の用語名で1語に絞る）
  await page.getByRole("searchbox", { name: "用語を検索" }).fill(sysExpert[0].term);
  await expect(rows.filter({ hasText: sysExpert[0].term }).first()).toBeVisible();
  expect(await rows.count()).toBeLessThanOrEqual(sysExpert.length);
});

/**
 * 操作から、用語一覧の DOM が更新されレイアウトが終わるまでの時間（ST-R02 と同じ方法）。
 * 検索の入力は React の制御された input に値を入れて input イベントを送る。
 */
test("ST-L07 用語一覧（500語）：検索の入力・絞り込みの切り替えが p95 100ms 以内 @perf", async ({ page }, info) => {
  await page.goto("/terms");
  await expect(page.locator("main li")).toHaveCount(TERMS.length);
  const lat = await page.evaluate(async () => {
    const main = document.querySelector("main")!;
    const input = document.querySelector<HTMLInputElement>('input[type="search"]')!;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    const once = (act: () => void) =>
      new Promise<number>((resolve) => {
        const t0 = performance.now();
        // 表示が変わらない操作（すでに選択中の「すべて」など）は計測から外す
        const timer = setTimeout(() => (mo.disconnect(), resolve(Number.NaN)), 1000);
        const mo = new MutationObserver(() => {
          void document.body.offsetHeight;
          mo.disconnect();
          clearTimeout(timer);
          resolve(performance.now() - t0);
        });
        mo.observe(main, { childList: true, subtree: true, characterData: true, attributes: true });
        act();
      });
    const settle = () => new Promise((r) => setTimeout(r, 50));
    const out: number[] = [];
    for (const q of ["s", "st", "str", "", "de", "dep", "", "テスト", "", "会議", "", "ship", ""]) {
      out.push(await once(() => (setValue.call(input, q), input.dispatchEvent(new Event("input", { bubbles: true })))));
      await settle();
    }
    const chips = [...document.querySelectorAll<HTMLButtonElement>('[aria-label="難易度で絞り込む"] button')];
    for (let r = 0; r < 2; r++)
      for (const b of chips) {
        out.push(await once(() => b.click()));
        await settle();
      }
    return out;
  });
  const s = lat.filter((x) => !Number.isNaN(x)).sort((a, b) => a - b);
  expect(s.length).toBeGreaterThan(20);
  const stats = { n: s.length, median: Math.round(s[Math.floor(s.length / 2)]), p95: Math.round(s[Math.floor(s.length * 0.95)]), max: Math.round(s.at(-1)!) };
  info.annotations.push({ type: "measure", description: `用語一覧の応答時間(ms) ${info.project.name}: ${JSON.stringify(stats)}` });
  expect(stats.p95, `p95=${stats.p95}ms`).toBeLessThanOrEqual(100);
});
