// ST 用の共通処理
import { expect, type Page, type TestInfo } from "@playwright/test";
import termsFile from "../../src/data/terms.json";
import synonymExclusionsFile from "../../src/data/synonym-exclusions.json";

export type T = (typeof termsFile.terms)[number] & { generalMeaningJa?: string; regionalNoteJa?: string; related?: string[]; distractorExclusions?: string[] };
export const TERMS = termsFile.terms as T[];
export const termByText = new Map(TERMS.map((t) => [t.term, t]));
export const termById = new Map(TERMS.map((t) => [t.id, t]));
export const STORAGE_KEY = "jargon-drill:progress";

/** 誤答除外（双方向）：用語ID → 除外する用語IDの集合。同じ類義語グループの組も含める（features/synonyms.md 7章） */
export const EXCLUSIONS = (() => {
  const m = new Map<string, Set<string>>();
  const add = (a: string, b: string) => (m.get(a) ?? m.set(a, new Set()).get(a)!).add(b);
  for (const t of TERMS)
    for (const o of t.distractorExclusions ?? []) {
      add(t.id, o);
      add(o, t.id);
    }
  for (const [a, b] of synonymExclusionsFile.pairs as [string, string][]) {
    add(a, b);
    add(b, a);
  }
  return m;
})();

export const isProject = (info: TestInfo, prefix: string) => info.project.name.startsWith(prefix);

/** 学習履歴の初期状態を入れる（最初の読み込み時だけ。再読み込みでは上書きしない） */
export async function seedProgress(
  page: Page,
  p: { review?: Record<string, 0 | 1>; bookmarks?: string[]; lastSetup?: { categories: string[]; importantOnly: boolean; count: number }; speechRate?: "normal" | "slow" },
) {
  const now = "2026-11-29T00:00:00.000Z";
  const value = JSON.stringify({
    version: 1,
    review: Object.fromEntries(Object.entries(p.review ?? {}).map(([id, streak]) => [id, { streak, addedAt: now }])),
    bookmarks: Object.fromEntries((p.bookmarks ?? []).map((id) => [id, { addedAt: now }])),
    stats: {},
    settings: { speechRate: p.speechRate ?? "normal", ...(p.lastSetup ? { lastSetup: p.lastSetup } : {}) },
  });
  await page.addInitScript(
    ({ k, v }) => {
      if (sessionStorage.getItem("__st_seeded")) return;
      localStorage.setItem(k, v);
      sessionStorage.setItem("__st_seeded", "1");
    },
    { k: STORAGE_KEY, v: value },
  );
}

/** 音声APIを記録用の偽物に差し替える（実際の音は鳴らさず、呼び出し内容を記録する） */
export async function stubSpeech(page: Page) {
  await page.addInitScript(() => {
    const calls: { type: string; text?: string; lang?: string; rate?: number }[] = [];
    (window as unknown as { __speech: unknown }).__speech = calls;
    class FakeUtterance {
      lang = "";
      rate = 1;
      voice: unknown = null;
      onend: unknown = null;
      onerror: unknown = null;
      constructor(public text: string) {}
    }
    const synth = {
      speaking: false,
      getVoices: () => [{ lang: "en-US", name: "ST US", localService: true, default: true }],
      speak(u: FakeUtterance) {
        this.speaking = true;
        calls.push({ type: "speak", text: u.text, lang: u.lang, rate: u.rate });
      },
      cancel() {
        this.speaking = false;
        calls.push({ type: "cancel" });
      },
    };
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: FakeUtterance, configurable: true, writable: true });
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true, writable: true });
  });
}

export async function speechCalls(page: Page) {
  return page.evaluate(() => (window as unknown as { __speech: { type: string; text?: string; lang?: string; rate?: number }[] }).__speech);
}

export const choices = (page: Page) => page.getByRole("list", { name: "選択肢" }).getByRole("button");

/** 表示中の問題の用語（出題画面が出るまで待つ） */
export async function currentTerm(page: Page): Promise<T> {
  await expect(choices(page)).toHaveCount(4);
  const text = (await page.getByRole("heading", { level: 1 }).innerText()).trim();
  const t = termByText.get(text);
  expect(t, `用語「${text}」がデータにある`).toBeTruthy();
  return t!;
}

/** 表示中の問題を検査し（4択・重複なし・正解あり・誤答除外なし）、指定どおり答える */
export async function checkAndAnswer(page: Page, correct: boolean, via: "key" | "tap" = "key") {
  const t = await currentTerm(page);
  const texts = (await choices(page).allInnerTexts()).map((s) => s.replace(/^\s*\d\s*/, "").trim());
  expect(new Set(texts).size, `${t.id}: 選択肢の重複なし`).toBe(4);
  const idx = texts.findIndex((s) => s === t.meaningJa);
  expect(idx, `${t.id}: 正解が選択肢にある`).toBeGreaterThanOrEqual(0);
  const excludedMeanings = [...(EXCLUSIONS.get(t.id) ?? [])].map((id) => termById.get(id)!.meaningJa);
  for (const m of excludedMeanings) expect(texts, `${t.id}: 誤答除外の語が選択肢に出ない`).not.toContain(m);
  const pick = correct ? idx : (idx + 1) % 4;
  if (via === "key") await page.keyboard.press(String(pick + 1));
  else await choices(page).nth(pick).click();
  await expect(page.getByRole("region", { name: "解説" })).toBeVisible();
  return { term: t, texts };
}

/** n問のセットを最後まで解く。correctPattern(i) が true の問題は正解する */
export async function playSet(page: Page, n: number, correctPattern: (i: number) => boolean = () => true) {
  const seen: T[] = [];
  for (let i = 1; i <= n; i++) {
    await expect(page.getByText(`${i} / ${n}`, { exact: true })).toBeVisible();
    const { term } = await checkAndAnswer(page, correctPattern(i));
    seen.push(term);
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("heading", { name: "結果" })).toBeVisible();
  return seen;
}

export async function readProgress(page: Page) {
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), STORAGE_KEY);
}
