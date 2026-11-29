import { describe, expect, it } from "vitest";
import { getStory, STORIES, storyNeighbors, storyNumber, storyTerms } from "@/data/stories";
import { readingMinutes } from "@/data/story-text";

describe("ストーリーの表示用データ（features/stories.md）", () => {
  it("番号順に並び、前後の話は最初と最後で片方だけ", () => {
    expect(STORIES.map((s) => s.number)).toEqual([...STORIES.map((s) => s.number)].sort((a, b) => a - b));
    const first = STORIES[0];
    const last = STORIES[STORIES.length - 1];
    expect(storyNeighbors(first.id).prev).toBeUndefined();
    expect(storyNeighbors(first.id).next).toBe(STORIES[1]);
    expect(storyNeighbors(last.id).next).toBeUndefined();
    expect(storyNeighbors("no-such-story")).toEqual({});
  });

  it("登場する用語はすべて用語データにあり、意味を表示できる", () => {
    for (const s of STORIES) expect(storyTerms(s).map((t) => t.id), s.id).toEqual(s.termIds);
  });

  it("IDで引ける。表示番号は2桁、読む時間は1分以上", () => {
    expect(getStory(STORIES[0].id)).toBe(STORIES[0]);
    expect(getStory("no-such-story")).toBeUndefined();
    expect(storyNumber(1)).toBe("STORY 01");
    expect(storyNumber(12)).toBe("STORY 12");
    for (const s of STORIES) expect(readingMinutes(s)).toBeGreaterThanOrEqual(1);
  });
});
