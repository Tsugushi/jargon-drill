import type { Story, StoryBlock, StoryInline } from "./types";

const inlineText = (inlines: readonly StoryInline[]) => inlines.map((i) => i.text).join("");

/** ブロックの表示テキスト（記法を除いた文字列）。台詞は英文と和訳を含む */
export function blockText(block: StoryBlock): string {
  return block.kind === "para" ? inlineText(block.inlines) : inlineText(block.en) + block.ja;
}

/**
 * 本文とオチの文字数（記法を除く）。検証ルール SR-7 と、読む時間の目安（stories.md S-7：300字/分）に使う
 */
export function storyTextLength(story: Pick<Story, "body" | "punchline">): number {
  return [...story.body, ...story.punchline].reduce((n, b) => n + [...blockText(b)].length, 0);
}

export const READING_CHARS_PER_MINUTE = 300;

/** 読む時間の目安（分、切り上げ） */
export function readingMinutes(story: Pick<Story, "body" | "punchline">): number {
  return Math.max(1, Math.ceil(storyTextLength(story) / READING_CHARS_PER_MINUTE));
}
