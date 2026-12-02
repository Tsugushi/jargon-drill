// アプリ内ブラウザで音声が使えないときの案内（CR-001、screens.md 2章、st-plan.md）
import { expect, test } from "@playwright/test";

const LINE_ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Line/14.20.1/IAB";

/** LINE の WebView と同じく、Web Speech API がない状態にする */
const removeSpeech = () => {
  delete (Window.prototype as { speechSynthesis?: unknown }).speechSynthesis;
  delete (window as { speechSynthesis?: unknown }).speechSynthesis;
  delete (window as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;
};

const notice = (page: import("@playwright/test").Page) => page.getByRole("region", { name: "外部ブラウザで開く案内" });

test.describe("LINE（音声なし）", () => {
  test.use({ userAgent: LINE_ANDROID_UA });

  test("案内と「ブラウザで開く」を表示し、閉じると画面を移動・再読み込みしても出ない", async ({ page }) => {
    await page.addInitScript(removeSpeech);
    await page.goto("/terms");
    await expect(notice(page)).toBeVisible();
    await expect(notice(page).getByText("このアプリ内ブラウザでは音声を再生できません。")).toBeVisible();
    const open = notice(page).getByRole("link", { name: "ブラウザで開く" });
    await expect(open).toHaveAttribute("href", /\/terms\?openExternalBrowser=1$/);
    // 音声ボタンは使えない状態のまま（案内で理由が分かる）
    const main = page.getByRole("main");
    await main.getByRole("listitem").getByRole("button", { name: /strawman/ }).click();
    await expect(main.getByRole("button", { name: "このブラウザは音声読み上げに対応していません" }).first()).toBeDisabled();

    await notice(page).getByRole("button", { name: "案内を閉じる" }).click();
    await expect(notice(page)).toHaveCount(0);
    await page.getByRole("navigation", { name: "メイン" }).getByRole("link", { name: "ホーム", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(notice(page)).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("link", { name: "Jargonを攻略しよう！" })).toBeVisible();
    await expect(notice(page)).toHaveCount(0);
  });
});

test.describe("LINE（音声あり）", () => {
  test.use({ userAgent: LINE_ANDROID_UA });

  test("音声が使えるなら案内は出さない", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Jargonを攻略しよう！" })).toBeVisible();
    const hasSpeech = await page.evaluate(() => "speechSynthesis" in window);
    test.skip(!hasSpeech, "このブラウザは Web Speech API がない");
    await expect(notice(page)).toHaveCount(0);
  });
});

test("通常のブラウザでは、音声がなくても案内は出さない", async ({ page }) => {
  await page.addInitScript(removeSpeech);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Jargonを攻略しよう！" })).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
});
