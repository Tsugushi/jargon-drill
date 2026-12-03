// ST 4.1 機能（PRD F-01〜F-09）
import { expect, test } from "@playwright/test";
import { CATEGORIES } from "../../src/data/categories";
import {
  TERMS,
  checkAndAnswer,
  choices,
  currentTerm,
  isProject,
  playSet,
  readProgress,
  seedProgress,
  speechCalls,
  stubSpeech,
} from "./support";

test.describe("ST 4.1 機能", () => {
  for (const n of [5, 10, 20]) {
    test(`ST-F01 ${n}問のセットが全問4択・重複なし・正解ありで最後まで解ける @core`, async ({ page }) => {
      await page.goto(`/quiz?src=all&n=${n}`);
      const seen = await playSet(page, n);
      expect(new Set(seen.map((t) => t.id)).size, "同じ用語が2回出ない").toBe(n);
      await expect(page.getByText(`${n} / ${n}`, { exact: true })).toBeVisible();
    });
  }

  test("ST-F02 全用語（500語）で4択が作れ、誤答除外の組が並ばない", async ({ page }, info) => {
    test.skip(!isProject(info, "chromium-desktop"), "データ全件の確認は1環境で実施");
    test.setTimeout(1_200_000);
    // 20語ずつブックマークして出題 → 全用語を1回ずつ出題する
    for (let i = 0; i < TERMS.length; i += 20) {
      const ids = TERMS.slice(i, i + 20).map((t) => t.id);
      const ctx = await page.context().browser()!.newContext();
      const p = await ctx.newPage();
      await seedProgress(p, { bookmarks: ids });
      await p.goto("/quiz?src=bookmarks&n=20");
      const seen = await playSet(p, ids.length);
      expect(seen.map((t) => t.id).sort()).toEqual([...ids].sort());
      await ctx.close();
    }
  });

  test("ST-F03 解説に意味・ニュアンス・例文・和訳、カテゴリ8の対比、地域差、関連表現が出る", async ({ page }) => {
    await seedProgress(page, { bookmarks: ["drive"] });
    await page.goto("/quiz?src=bookmarks&n=5");
    await checkAndAnswer(page, true);
    const panel = page.getByRole("region", { name: "解説" });
    for (const label of ["一般的には", "運転する", "ビジネスでは", "主導して推し進める", "ニュアンス", "例文", "和訳"]) {
      await expect(panel.getByText(label, { exact: false }).first()).toBeVisible();
    }
    await expect(panel.getByText("She will drive the cloud migration across all regions.")).toBeVisible();

    for (const [id, label] of [["table", "地域差"], ["circle-back", "関連"]] as const) {
      const ctx = await page.context().browser()!.newContext();
      const p = await ctx.newPage();
      await seedProgress(p, { bookmarks: [id] });
      await p.goto("/quiz?src=bookmarks&n=5");
      await checkAndAnswer(p, false);
      await expect(p.getByRole("region", { name: "解説" }).getByText(label, { exact: true })).toBeVisible();
      await ctx.close();
    }
  });

  test("ST-F04 用語・例文の音声：en-US、通常1.0／ゆっくり0.7、連打で前を止める、画面を離れると止まる @core", async ({ page }) => {
    await stubSpeech(page);
    await page.goto("/terms#deck");
    await page.getByRole("button", { name: "deckを再生" }).click();
    await page.getByRole("button", { name: "例文を再生" }).click();
    let calls = await speechCalls(page);
    const speaks = calls.filter((c) => c.type === "speak");
    expect(speaks[0]).toMatchObject({ text: "deck", lang: "en-US", rate: 1 });
    expect(speaks[1]).toMatchObject({ text: "Please send me the latest version of the deck by noon.", lang: "en-US", rate: 1 });
    // 各再生の直前に cancel（前の音声を止める）
    const seq = calls.map((c) => c.type).join(",");
    expect(seq).toBe("cancel,speak,cancel,speak");

    await page.getByRole("button", { name: "ゆっくり" }).click();
    await page.getByRole("button", { name: "deckを再生" }).click();
    calls = await speechCalls(page);
    expect(calls.filter((c) => c.type === "speak").at(-1)).toMatchObject({ text: "deck", rate: 0.7 });

    // 再生中に別の画面へ移動すると止まる
    const before = (await speechCalls(page)).length;
    await page.getByRole("link", { name: "ホーム", exact: true }).click();
    await expect(page.getByRole("button", { name: /スタート/ })).toBeVisible();
    calls = await speechCalls(page);
    expect(calls.slice(before).some((c) => c.type === "cancel")).toBe(true);
  });

  test("ST-F05 音声非対応の環境では再生ボタンが無効になり、理由が示される @core", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "SpeechSynthesisUtterance", { value: undefined, configurable: true });
    });
    await page.goto("/terms#deck");
    const btn = page.getByRole("button", { name: "このブラウザは音声読み上げに対応していません" }).first();
    await expect(btn).toBeVisible();
    await expect(btn).toBeDisabled();
  });

  test("ST-F06 カテゴリ（単独・複数・すべて）で出題範囲が絞られ、語数表示が正しい", async ({ page }) => {
    await page.goto("/");
    for (const c of CATEGORIES) {
      const n = TERMS.filter((t) => t.category === c.id).length;
      await expect(page.getByRole("button", { name: new RegExp(`^${c.shortName}\\s*${n}$`) })).toBeVisible();
    }
    await page.getByRole("button", { name: /^会議\s*\d+$/ }).click();
    await page.getByRole("button", { name: /^慣用表現\s*\d+$/ }).click();
    await expect(page.getByText(`対象 ${TERMS.filter((t) => t.category === "meeting" || t.category === "idioms").length}語`)).toBeVisible();
    await page.getByRole("radio", { name: "20問" }).check({ force: true });
    await page.getByRole("button", { name: /スタート/ }).click();
    await expect(page).toHaveURL(/cat=meeting,idioms/);
    const seen = await playSet(page, 20);
    expect(seen.every((t) => t.category === "meeting" || t.category === "idioms")).toBe(true);

    await page.goto("/");
    await page.getByRole("button", { name: "すべて" }).click();
    await expect(page.getByText(`対象 ${TERMS.length}語`)).toBeVisible();
  });

  test("ST-F07 ★のみで重要表現だけが出題され、カテゴリと組み合わせられる", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("checkbox", { name: /重要表現だけ/ }).check();
    await expect(page.getByText(`対象 ${TERMS.filter((t) => t.important).length}語`)).toBeVisible();
    await page.getByRole("radio", { name: "20問" }).check({ force: true });
    await page.getByRole("button", { name: /スタート/ }).click();
    const seen = await playSet(page, 20);
    expect(seen.every((t) => t.important)).toBe(true);

    const m = TERMS.filter((t) => t.important && t.category === "meeting").length; // 20 未満（Ph2.0 で15語）
    await page.goto("/quiz?src=all&cat=meeting&star=1&n=20");
    await expect(page.getByText(`対象が${m}語のため${m}問で出題します`)).toBeVisible();
    const few = await playSet(page, m);
    expect(few.every((t) => t.important && t.category === "meeting")).toBe(true);
  });

  test("ST-F08 結果のスコア・正答率・振り返り（全問、誤答は展開済み、音声・ブックマーク可） @core", async ({ page }) => {
    await stubSpeech(page); // ヘッドレスの WebKit には音声APIがないため
    await page.goto("/quiz?src=all&n=10");
    const seen = await playSet(page, 10, (i) => i % 3 !== 0); // 3,6,9問目を間違える
    await expect(page.getByText("7 / 10", { exact: true })).toBeVisible();
    await expect(page.getByText("正答率 70%")).toBeVisible();
    const review = page.getByRole("region", { name: "振り返り" });
    await expect(review.getByRole("listitem")).toHaveCount(10);
    await expect(review.getByRole("button", { expanded: true })).toHaveCount(3);
    const wrongTerm = seen[2];
    await expect(review.getByRole("button", { name: `${wrongTerm.term}を再生` })).toBeVisible();
    await review.getByRole("button", { name: `${wrongTerm.term} をブックマーク` }).click();
    expect(Object.keys((await readProgress(page)).bookmarks)).toContain(wrongTerm.id);
  });

  test("ST-F09 もう一度（同じ条件・間違えた問題だけ）と、再読み込み時の扱い @core", async ({ page }) => {
    await page.goto("/quiz?src=all&n=5");
    const first = await playSet(page, 5, (i) => i !== 2 && i !== 5);
    await page.getByRole("button", { name: /間違えた2問だけもう一度/ }).click();
    await expect(page).toHaveURL(/\/quiz\?src=all&n=5$/);
    await expect(page.getByText("1 / 2", { exact: true })).toBeVisible();
    const retry = [await currentTerm(page)];
    await checkAndAnswer(page, true);
    await page.keyboard.press("Enter");
    retry.push(await currentTerm(page));
    expect(retry.map((t) => t.id).sort()).toEqual([first[1].id, first[4].id].sort());
    // 再読み込みすると元の条件（5問）の新しいセット
    await page.reload();
    await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
    // 同じ条件でもう一度
    await playSet(page, 5);
    await page.getByRole("button", { name: /同じ条件でもう一度/ }).click();
    await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
  });

  test("ST-F10 復習リスト：誤答で追加、どのモードでも連続正解を数え、途中の誤答で0、2回で外れる @core", async ({ page }) => {
    await seedProgress(page, { bookmarks: ["deck"] });
    // 通常モード相当：ブックマーク出題で間違える → 追加
    await page.goto("/quiz?src=bookmarks&n=5");
    await checkAndAnswer(page, false);
    expect((await readProgress(page)).review.deck).toMatchObject({ streak: 0 });
    // 復習モードで正解 → 1
    await page.goto("/quiz?src=review&n=5");
    await checkAndAnswer(page, true);
    expect((await readProgress(page)).review.deck).toMatchObject({ streak: 1 });
    await page.goto("/review");
    await expect(page.getByLabel("連続正解 1/2")).toBeVisible();
    // ブックマークモードで間違える → 0 に戻る
    await page.goto("/quiz?src=bookmarks&n=5");
    await checkAndAnswer(page, false);
    expect((await readProgress(page)).review.deck).toMatchObject({ streak: 0 });
    // ブックマークモードで2回連続正解 → 外れる
    for (let i = 0; i < 2; i++) {
      await page.goto("/quiz?src=bookmarks&n=5");
      await checkAndAnswer(page, true);
    }
    expect((await readProgress(page)).review.deck).toBeUndefined();
  });

  test("ST-F11 復習リストが空なら案内、21語以上なら20問で出題", async ({ page }) => {
    await page.goto("/quiz?src=review&n=20");
    await expect(page.getByText("復習する用語はありません。通常のクイズで間違えた用語がここに入ります。")).toBeVisible();
    await page.goto("/review");
    await expect(page.getByText("復習する用語はありません。クイズで間違えた用語がここに入ります。")).toBeVisible();

    const ctx = await page.context().browser()!.newContext();
    const p = await ctx.newPage();
    await seedProgress(p, { review: Object.fromEntries(TERMS.slice(0, 25).map((t) => [t.id, 0 as const])) });
    await p.goto("/review");
    await p.getByRole("link", { name: "復習を始める（20問）" }).click();
    await expect(p.getByText("1 / 20", { exact: true })).toBeVisible();
    await ctx.close();
  });

  test("ST-F12 ブックマークをどの画面からでも登録・解除でき、全画面で一致し、出題できる @core", async ({ page }) => {
    await seedProgress(page, { bookmarks: [] });
    // 解説から
    await page.goto("/quiz?src=all&n=5");
    const { term: q1 } = await checkAndAnswer(page, true);
    await page.getByRole("region", { name: "解説" }).getByRole("button", { name: `${q1.term} をブックマーク` }).click();
    // 用語一覧から
    await page.goto("/terms#strawman");
    await page.getByRole("button", { name: "strawman をブックマーク" }).click();
    // 見直しに両方が出る
    await page.goto("/review#bookmarks");
    await expect(page.getByRole("tab", { name: "ブックマーク（2）", selected: true })).toBeVisible();
    // 見直しから解除
    await page.getByRole("button", { name: /strawman/ }).first().click();
    await page.getByRole("button", { name: "strawman のブックマークを外す" }).click();
    await expect(page.getByRole("tab", { name: "ブックマーク（1）" })).toBeVisible();
    // 用語一覧でも解除済み
    await page.goto("/terms#strawman");
    await expect(page.getByRole("button", { name: "strawman をブックマーク" })).toBeVisible();
    // ブックマークから出題
    await page.goto("/quiz?src=bookmarks&n=5");
    await expect(page.getByText("対象が1語のため1問で出題します")).toBeVisible();
    expect((await currentTerm(page)).id).toBe(q1.id);
  });

  test("ST-F13 用語一覧：全語、英語・日本語・例文の検索（大小文字・空白無視）、絞り込みの組み合わせ、#id @core", async ({ page }) => {
    await page.goto("/terms");
    await expect(page.getByRole("heading", { name: `用語一覧（${TERMS.length}語）` })).toBeVisible();
    await expect(page.locator("main li")).toHaveCount(TERMS.length);
    const search = page.getByRole("searchbox", { name: "用語を検索" });
    const rows = page.locator("main li");
    await search.fill("  LIFT AND  ");
    await expect(rows).toHaveCount(1);
    await search.fill("たたき台");
    await expect(rows.filter({ hasText: "strawman" })).toHaveCount(1);
    await search.fill("churn data"); // 例文
    await expect(rows.filter({ hasText: "deep dive" })).toHaveCount(1);
    await search.fill("");
    await page.getByRole("button", { name: "重要表現のみ" }).click();
    await expect(rows).toHaveCount(TERMS.filter((t) => t.important).length);
    await page.getByRole("group", { name: "絞り込み" }).getByRole("button", { name: "会議" }).click();
    await expect(rows).toHaveCount(TERMS.filter((t) => t.important && t.category === "meeting").length);
    await search.fill("zzzz");
    await expect(page.getByText("該当する用語がありません")).toBeVisible();
    await page.goto("/");
    await page.goto("/terms#human-in-the-loop");
    await expect(page.getByRole("button", { name: /human in the loop/, expanded: true })).toBeVisible();
  });

  test("ST-F14 ホーム：前回の条件の復元、復習の導線は1語以上のときだけ", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /復習を始める →/ })).toHaveCount(0);
    await page.getByRole("button", { name: /^戦略\s*\d+$/ }).click();
    await page.getByRole("checkbox", { name: /重要表現だけ/ }).check();
    await page.getByRole("radio", { name: "5問" }).check({ force: true });
    await page.getByRole("button", { name: /スタート/ }).click();
    await checkAndAnswer(page, false);
    await page.goto("/");
    await expect(page.getByRole("button", { name: /^戦略\s*\d+$/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("checkbox", { name: /重要表現だけ/ })).toBeChecked();
    await expect(page.getByRole("radio", { name: "5問" })).toBeChecked();
    await expect(page.getByRole("link", { name: /復習を始める →/ })).toBeVisible();
    // 条件に合う語が0になる組み合わせは現データでは作れない（各カテゴリに★がある）ため、ユニットテストで担保
  });
});

test("ST-F01補 タップ操作でも回答できる @core", async ({ page }) => {
  await page.goto("/quiz?src=all&n=5");
  await checkAndAnswer(page, true, "tap");
  await page.getByRole("button", { name: /次へ/ }).click();
  await expect(page.getByText("2 / 5", { exact: true })).toBeVisible();
  await expect(choices(page)).toHaveCount(4);
});
