// ST 4.5 異常系・境界値 ／ 4.6 データ
import { expect, test } from "@playwright/test";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { CATEGORIES, CATEGORY_IDS } from "../../src/data/categories";
import { validateTerms } from "../../src/data/validate";
import type { Term } from "../../src/data/types";
import { EXCLUSIONS, STORAGE_KEY, TERMS, isProject, playSet, readProgress, seedProgress } from "./support";

test.describe("ST 4.5 異常系・境界値", () => {
  test("ST-E01 localStorage が使えない環境でも最後まで動き、保存できない旨を表示 @core", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } });
    });
    await page.goto("/quiz?src=all&n=5");
    await expect(page.getByRole("status")).toContainText("学習履歴を保存できません");
    await playSet(page, 5, (i) => i !== 3);
    await expect(page.getByText("4 / 5", { exact: true })).toBeVisible();
  });

  test("ST-E02 壊れた保存データ（不正JSON・旧形式・不明な用語ID）でも落ちず、退避される @core", async ({ page, browser }) => {
    for (const raw of ["{not json", JSON.stringify({ version: 0, review: {} }), "[]"]) {
      const ctx = await browser.newContext(); // 保存データはタブ間で共有されるため、ケースごとに別のコンテキスト
      const p = await ctx.newPage();
      await p.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("s")) { localStorage.setItem(k, v); sessionStorage.setItem("s", "1"); } }, { k: STORAGE_KEY, v: raw });
      await p.goto("/");
      await expect(p.getByText(`対象 ${TERMS.length}語`)).toBeVisible();
      // 表示はサーバー描画済みのため、アプリが保存データを読む（退避する）まで待つ
      await expect.poll(() => p.evaluate(() => localStorage.getItem("jargon-drill:progress:corrupt"))).toBe(raw);
      await ctx.close();
    }
    await seedProgress(page, { review: { "no-such-term": 0, deck: 0 }, bookmarks: ["ghost-term"] });
    await page.goto("/review");
    await expect(page.getByRole("tab", { name: "復習リスト（1）" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "ブックマーク（0）" })).toBeVisible();
    // 不明なIDのデータは消さずに残す
    expect(Object.keys((await readProgress(page)).review)).toContain("no-such-term");
  });

  test("ST-E03 容量超過で書き込みに失敗してもメモリ上で続行する @core", async ({ page }) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = function () { throw new DOMException("full", "QuotaExceededError"); };
    });
    await page.goto("/quiz?src=all&n=5");
    await playSet(page, 5);
    await expect(page.getByRole("status")).toContainText("学習履歴を保存できません");
  });

  test("ST-E04 不正なURLクエリは既定値に丸めて出題する", async ({ page }) => {
    for (const [q, expected] of [
      ["n=7", "1 / 10"],
      ["n=abc&src=hack", "1 / 10"],
      ["cat=bogus,meeting,meeting&n=5", "1 / 5"],
      ["src=all&star=yes&n=20", "1 / 20"],
    ] as const) {
      await page.goto(`/quiz?${q}`);
      await expect(page.getByText(expected, { exact: true }), q).toBeVisible();
    }
    await page.goto("/quiz?cat=bogus,meeting,meeting&n=5");
    const seen = await playSet(page, 5);
    expect(seen.every((t) => t.category === "meeting")).toBe(true);
  });

  test("ST-E05 存在しないURLで日本語の404ページが出て、ホームへ戻れる @core", async ({ page }) => {
    const res = await page.goto("/no-such-page");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "ページが見つかりません" })).toBeVisible();
    await page.getByRole("link", { name: "ホームへ" }).click();
    await expect(page.getByRole("button", { name: /スタート/ })).toBeVisible();
  });

  test("ST-E06 対象が問題数より少ないと件数を案内して全件を出題する @core", async ({ page }) => {
    await seedProgress(page, { bookmarks: ["deck", "own", "flag"] });
    await page.goto("/quiz?src=bookmarks&n=10");
    await expect(page.getByText("対象が3語のため3問で出題します")).toBeVisible();
    await playSet(page, 3);
  });

  test("ST-E07 「間違えた問題だけ」の途中で再読み込みすると元の条件の新しいセットになる", async ({ page }) => {
    await page.goto("/quiz?src=all&n=5");
    await playSet(page, 5, (i) => i !== 1);
    await page.getByRole("button", { name: /間違えた1問だけもう一度/ }).click();
    await expect(page.getByText("1 / 1", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
  });
});

test.describe("ST 4.6 データ", () => {
  // Ph2.0（st-plan.md 11.1）：500語・カテゴリ1〜8は各50語・カテゴリ9は100語。警告（V-6 など）は記録して判定はオーナー
  test("ST-D01 配信中の用語一覧が500語・カテゴリ1〜8×50・カテゴリ9×100で、検証ルール V-1〜V-10 でエラーがない", async ({ page }, info) => {
    test.skip(!isProject(info, "chromium-desktop"), "データ確認は1環境で実施");
    const r = validateTerms(TERMS as Term[]);
    expect(r.errors).toEqual([]);
    info.annotations.push({ type: "measure", description: `検証の警告 ${r.warnings.length}件: ${r.warnings.join(" / ")}` });
    expect(TERMS).toHaveLength(500);
    await page.goto("/terms");
    for (const c of CATEGORIES) {
      await expect(page.getByRole("heading", { name: `${c.name}（${c.id === "system-dev" ? 100 : 50}）` })).toBeVisible();
    }
    await expect(page.getByRole("img", { name: "重要表現" })).toHaveCount(TERMS.filter((t) => t.important).length);
    // 配信中のページに全語が載っている
    for (const t of TERMS) await expect(page.getByRole("button", { name: new RegExp(t.term.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")) }).first()).toBeAttached();
  });

  test("ST-D02 コンテンツ規約の機械チェック（意味30字以内・英字なし〔略語は可〕、例文8〜20語、カテゴリ8の一般的な意味）", async ({ browserName }, info) => {
    void browserName;
    test.skip(!isProject(info, "chromium-desktop"), "データ確認は1環境で実施");
    const bad: string[] = [];
    for (const t of TERMS) {
      if ([...t.meaningJa].length > 30) bad.push(`${t.id}: 意味が30字超`);
      // 一般的な略語（大文字2字以上・Web）は許す（2026-12-03 オーナー判断、st-plan.md ST-D02）
      if (/[A-Za-z]/.test(t.meaningJa.replace(/\b[A-Z]{2,}\b|Web/g, ""))) bad.push(`${t.id}: 意味に英字`);
      const w = t.exampleEn.trim().split(/\s+/).length;
      if (w < 8 || w > 20) bad.push(`${t.id}: 例文 ${w}語`);
      if (t.category === "business-usage" && !t.generalMeaningJa) bad.push(`${t.id}: 一般的な意味なし`);
      if (!/[。]$/.test(t.exampleJa)) bad.push(`${t.id}: 和訳が句点で終わらない`);
    }
    expect(bad, bad.join("\n")).toEqual([]);
    expect(CATEGORY_IDS).toHaveLength(9);
  });

  test("ST-D03 誤答の妥当性：意味が近い（同じカテゴリで除外されていない）組み合わせを抽出", async ({ browserName }, info) => {
    void browserName;
    test.skip(!isProject(info, "chromium-desktop"), "データ確認は1環境で実施");
    const bigrams = (s: string) => {
      const x = s.replace(/[、。・（）\s]/g, "");
      return new Set([...Array(Math.max(0, x.length - 1)).keys()].map((i) => x.slice(i, i + 2)));
    };
    const sim = (a: string, b: string) => {
      const A = bigrams(a), B = bigrams(b);
      const inter = [...A].filter((g) => B.has(g)).length;
      return inter / Math.max(1, Math.min(A.size, B.size));
    };
    const pairs: { a: string; b: string; score: number; ma: string; mb: string }[] = [];
    for (let i = 0; i < TERMS.length; i++)
      for (let j = i + 1; j < TERMS.length; j++) {
        const a = TERMS[i], b = TERMS[j];
        if (a.category !== b.category || EXCLUSIONS.get(a.id)?.has(b.id)) continue;
        const score = sim(a.meaningJa, b.meaningJa);
        if (score >= 0.3) pairs.push({ a: a.id, b: b.id, score: Math.round(score * 100) / 100, ma: a.meaningJa, mb: b.meaningJa });
      }
    pairs.sort((x, y) => y.score - x.score);
    mkdirSync("st-results", { recursive: true });
    writeFileSync("st-results/st-d03-similar-pairs.json", JSON.stringify(pairs, null, 2));
    info.annotations.push({ type: "measure", description: `意味が近い候補 ${pairs.length}組（st-results/st-d03-similar-pairs.json）` });
  });

  test("ST-S01補 ソースに dangerouslySetInnerHTML を使っていない", async ({ browserName }, info) => {
    void browserName;
    test.skip(!isProject(info, "chromium-desktop"), "静的検査は1回");
    const walk = (d: string): string[] =>
      readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
    const hits = walk("src").filter((f) => /\.(tsx?|jsx?)$/.test(f) && readFileSync(f, "utf8").includes("dangerouslySetInnerHTML"));
    expect(hits).toEqual([]);
  });
});
