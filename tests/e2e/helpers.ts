import { expect, type Page } from "@playwright/test";
import termsFile from "../../src/data/terms.json";

const meaningByTerm = new Map(termsFile.terms.map((t) => [t.term, t.meaningJa]));

/** 表示中の問題に答える。correct=false なら誤答を選ぶ。選んだ番号（0始まり）を返す */
export async function answer(page: Page, correct: boolean): Promise<number> {
  // 画面遷移の直後でも出題画面が表示されるまで待ってから読む
  const options = page.getByRole("list", { name: "選択肢" }).getByRole("button");
  await expect(options).toHaveCount(4);
  const term = (await page.getByRole("heading", { level: 1 }).innerText()).trim();
  const meaning = meaningByTerm.get(term);
  expect(meaning, `用語 ${term} の意味`).toBeTruthy();
  const texts = await options.allInnerTexts();
  const idx = texts.findIndex((t) => t.includes(meaning!));
  const pick = correct ? idx : (idx + 1) % 4;
  await page.keyboard.press(String(pick + 1));
  await expect(page.getByRole("region", { name: "解説" })).toBeVisible();
  return pick;
}
