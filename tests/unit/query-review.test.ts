import { describe, expect, it } from "vitest";
import { parseSetup, toQuery } from "@/features/quiz/query";
import { emptyProgress, recordAnswer, toggleBookmark } from "@/features/progress/review";

const p = (q: string) => parseSetup(new URLSearchParams(q));

describe("parseSetup / toQuery", () => {
  it("既定値は src=all・全カテゴリ・10問", () => {
    expect(p("")).toEqual({ src: "all", categories: [], importantOnly: false, count: 10 });
  });

  it("条件を読み取り、不正値は既定値に丸める", () => {
    expect(p("src=all&cat=meeting,strategy,bogus,meeting&star=1&n=20")).toEqual({
      src: "all",
      categories: ["meeting", "strategy"],
      importantOnly: true,
      count: 20,
    });
    expect(p("src=hack&n=7")).toMatchObject({ src: "all", count: 10 });
  });

  it("src=review/bookmarks ではカテゴリと★を無視する", () => {
    expect(p("src=review&cat=meeting&star=1&n=5")).toEqual({ src: "review", categories: [], importantOnly: false, count: 5 });
  });

  it("toQuery と parseSetup は往復できる", () => {
    const s = { src: "all" as const, categories: ["meeting" as const, "idioms" as const], importantOnly: true, count: 5 as const };
    expect(toQuery(s)).toBe("?src=all&cat=meeting,idioms&star=1&n=5");
    expect(p(toQuery(s).slice(1))).toEqual(s);
  });
});

describe("recordAnswer（復習リストの判定 D-4）", () => {
  const now = "2026-12-01T00:00:00.000Z";

  it("不正解で追加、2回連続正解で外れる", () => {
    let r = recordAnswer(emptyProgress(), "deck", false, now);
    expect(r.change).toBe("added");
    expect(r.progress.review.deck.streak).toBe(0);
    r = recordAnswer(r.progress, "deck", true, now);
    expect(r.change).toBe("progressed");
    expect(r.progress.review.deck.streak).toBe(1);
    r = recordAnswer(r.progress, "deck", true, now);
    expect(r.change).toBe("graduated");
    expect(r.progress.review.deck).toBeUndefined();
  });

  it("連続正解の途中で間違えると0に戻る", () => {
    let r = recordAnswer(emptyProgress(), "deck", false, now);
    r = recordAnswer(r.progress, "deck", true, now);
    r = recordAnswer(r.progress, "deck", false, now);
    expect(r.change).toBe("reset");
    expect(r.progress.review.deck.streak).toBe(0);
  });

  it("復習リストにない用語の正解は何もしない。累計は記録する", () => {
    const r = recordAnswer(emptyProgress(), "deck", true, now);
    expect(r.change).toBe("none");
    expect(r.progress.review).toEqual({});
    expect(r.progress.stats.deck).toEqual({ correct: 1, wrong: 0, lastAnsweredAt: now });
  });

  it("元の状態を変更しない", () => {
    const before = emptyProgress();
    recordAnswer(before, "deck", false, now);
    expect(before.review).toEqual({});
  });
});

describe("toggleBookmark", () => {
  it("押すたびに登録と解除を切り替える", () => {
    const a = toggleBookmark(emptyProgress(), "deck", "t");
    expect(a.bookmarks.deck).toEqual({ addedAt: "t" });
    expect(toggleBookmark(a, "deck", "t").bookmarks).toEqual({});
  });
});
