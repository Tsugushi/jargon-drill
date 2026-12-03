import { expect, test } from "@playwright/test";
import { answer } from "./helpers";
import termsFile from "../../src/data/terms.json";

const TERM_COUNT = termsFile.terms.length;

test("トップページからクイズを始められる", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Jargon Drill");
  await expect(page.getByText(`対象 ${TERM_COUNT}語`)).toBeVisible();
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
  // 解説は最初の問題の表示後に読み込む（ADR 0007 の改訂）。その完了後から数える
  await expect(page.locator("html")).toHaveAttribute("data-term-details", "ready");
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

test("「間違えた問題だけもう一度」で間違えた用語だけのセットになる", async ({ page }) => {
  await page.goto("/quiz?src=all&n=5");
  const missed: string[] = [];
  for (let i = 1; i <= 5; i++) {
    const correct = i !== 2 && i !== 4;
    if (!correct) missed.push((await page.getByRole("heading", { level: 1 }).innerText()).trim());
    await answer(page, correct);
    await page.keyboard.press("Enter");
  }
  await page.getByRole("button", { name: /間違えた2問だけもう一度/ }).click();
  await expect(page.getByText("1 / 2")).toBeVisible();
  const seen: string[] = [];
  for (let i = 1; i <= 2; i++) {
    seen.push((await page.getByRole("heading", { level: 1 }).innerText()).trim());
    await answer(page, true);
    await page.keyboard.press("Enter");
  }
  expect(seen.sort()).toEqual(missed.sort());
  await expect(page.getByText("2 / 2")).toBeVisible();
});

test("対象が問題数より少ないときは件数を案内して全件を出題する", async ({ page }) => {
  for (const name of ["deck", "strawman", "takeaway"]) {
    await page.goto(`/terms#${name}`); // #id で開くとその用語が展開される
    await page.getByRole("button", { name: `${name} をブックマーク` }).click();
    await expect(page.getByRole("button", { name: `${name} のブックマークを外す` })).toBeVisible();
  }
  await page.goto("/quiz?src=bookmarks&n=10");
  await expect(page.getByText("対象が3語のため3問で出題します")).toBeVisible();
  await expect(page.getByText("1 / 3")).toBeVisible();
});

test("localStorage が使えない環境でも動き、保存できないことを知らせる", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  await page.goto("/quiz?src=all&n=5");
  await expect(page.getByRole("status")).toContainText("学習履歴を保存できません");
  await answer(page, true);
  await page.keyboard.press("Enter");
  await expect(page.getByText("2 / 5")).toBeVisible();
});

test("Enter の押しっぱなし・連打でも1問ずつしか進まず、最終問題の連打で次のセットが始まらない", async ({ page }) => {
  await page.goto("/quiz?src=all&n=5");
  await answer(page, true);
  // 押しっぱなし（2回目以降の keydown は repeat=true になる）
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(page.getByText("2 / 5")).toBeVisible();
  for (let i = 2; i <= 5; i++) {
    await answer(page, true);
    if (i < 5) await page.keyboard.press("Enter");
  }
  // 最終問題で「結果を見る」にフォーカスがある状態で連打
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "結果" })).toBeVisible();
  await expect(page.getByText("5 / 5")).toBeVisible();
});

test("問題が表示された直後のキー入力も受け付ける（#13 の回帰テスト）", async ({ page }) => {
  await page.goto("/quiz?src=all&n=5");
  await expect(page.getByText("1 / 5")).toBeVisible();
  await page.keyboard.press("1"); // 表示を確認した直後に押す
  await expect(page.getByRole("region", { name: "解説" })).toBeVisible();
});

test("出題・解説中はサイトのヘッダーとナビを出さず、結果画面では出す（visual-design.md 7.1）", async ({ page }) => {
  await page.goto("/quiz?src=all&n=5");
  const nav = page.getByRole("navigation", { name: "メイン" });
  await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
  await expect(nav).toBeHidden();
  await answer(page, true);
  await expect(nav).toBeHidden();
  await page.keyboard.press("Enter");
  for (let i = 2; i <= 5; i++) {
    await answer(page, true);
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("heading", { name: "結果" })).toBeVisible();
  await expect(nav).toBeVisible();
  // 結果からホームへ戻ってもナビは出たまま、もう一度クイズを始めると隠れる
  await page.getByRole("link", { name: "ホームへ" }).click();
  await expect(nav).toBeVisible();
  await page.getByRole("button", { name: /スタート/ }).click();
  await expect(page.getByText(/^1 \/ \d+$/)).toBeVisible();
  await expect(nav).toBeHidden();
});

// ST-L08（ADR 0007 の改訂、screens.md S-3「解説の読み込み」）：解説は最初の問題を出した後に別の JS で届く
const NUANCE_MARKER = termsFile.terms[0].nuanceJa.slice(0, 12);

test("解説が届く前に回答しても正誤と意味がすぐ出て、届いたら解説が出る", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  let requested = false;
  await page.route("**/_next/static/chunks/**", async (route) => {
    const res = await route.fetch();
    const body = await res.text();
    if (body.includes(NUANCE_MARKER)) {
      requested = true;
      await gate;
    }
    await route.fulfill({ response: res, body });
  });
  await page.goto("/quiz?src=all&n=5");
  await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
  await expect.poll(() => requested).toBe(true);

  await answer(page, false);
  const panel = page.getByRole("region", { name: "解説" });
  await expect(panel.getByText("× 不正解")).toBeVisible();
  await expect(panel.getByText("意味", { exact: true })).toBeVisible();
  await expect(panel.getByText("解説を読み込んでいます…")).toBeVisible();
  await expect(panel.getByText("ニュアンス")).toHaveCount(0);

  release();
  await expect(panel.getByText("ニュアンス")).toBeVisible();
  await expect(panel.getByText("例文", { exact: true })).toBeVisible();
  await expect(panel.getByText("解説を読み込んでいます…")).toHaveCount(0);
});

test("解説を読み込めないときは案内が出てクイズを続けられ、次の回答で読み込み直す", async ({ page }) => {
  let fail = true;
  await page.route("**/_next/static/chunks/**", async (route) => {
    const res = await route.fetch();
    const body = await res.text();
    if (fail && body.includes(NUANCE_MARKER)) return route.abort();
    await route.fulfill({ response: res, body });
  });
  await page.goto("/quiz?src=all&n=5");
  await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
  await answer(page, true);
  const panel = page.getByRole("region", { name: "解説" });
  await expect(panel.getByRole("status")).toHaveText("解説を読み込めませんでした（通信を確認してください）");
  await page.keyboard.press("Enter");
  await expect(page.getByText("2 / 5", { exact: true })).toBeVisible();

  fail = false;
  await answer(page, true);
  await expect(panel.getByText("ニュアンス")).toBeVisible();
});

test("最後まで解説を読み込めなくても、結果画面を開くときに読み込み直して振り返りに解説が出る", async ({ page }) => {
  let fail = true;
  await page.route("**/_next/static/chunks/**", async (route) => {
    const res = await route.fetch();
    const body = await res.text();
    if (fail && body.includes(NUANCE_MARKER)) return route.abort();
    await route.fulfill({ response: res, body });
  });
  await page.goto("/quiz?src=all&n=5");
  for (let i = 1; i <= 5; i++) {
    await answer(page, i !== 1);
    if (i < 5) await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("region", { name: "解説" }).getByRole("status")).toBeVisible();
  fail = false;
  await page.keyboard.press("Enter");
  const review = page.getByRole("region", { name: "振り返り" });
  await expect(review.getByText("ニュアンス").first()).toBeVisible();
});
