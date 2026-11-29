// ストーリー（docs/data-model.md 5章、features/stories.md）。
// ストーリーの画面とホームのサーバー側だけで読み込む。クイズの画面には含めない
import storiesFile from "./stories.json";
import { getTerm } from "./index";
import type { Story } from "./types";

export const STORIES: readonly Story[] = storiesFile.stories as Story[];

const byId = new Map(STORIES.map((s) => [s.id, s]));
export function getStory(id: string): Story | undefined {
  return byId.get(id);
}

/** 番号順の前後の話（最初と最後の話では片方だけ） */
export function storyNeighbors(id: string): { prev?: Story; next?: Story } {
  const i = STORIES.findIndex((s) => s.id === id);
  if (i < 0) return {};
  return { prev: STORIES[i - 1], next: STORIES[i + 1] };
}

/** 表示番号（STORY 01） */
export const storyNumber = (n: number) => `STORY ${String(n).padStart(2, "0")}`;

/** 画面で使う用語の情報（登場する用語だけをクライアントに渡す） */
export type StoryTermInfo = { id: string; term: string; meaningJa: string };

export function storyTerms(story: Story): StoryTermInfo[] {
  return story.termIds
    .map((id) => getTerm(id))
    .filter((t) => t !== undefined)
    .map((t) => ({ id: t.id, term: t.term, meaningJa: t.meaningJa }));
}
