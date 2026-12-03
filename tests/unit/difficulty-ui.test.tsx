// Ph2.0 の難易度の画面（screens.md S-1・S-6）。移行期間（難易度なし）は今と同じ見え方になることも確かめる
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Term, TermFacet } from "@/data/types";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

// 用語一覧が読む @/data を、難易度つきの小さなデータに差し替える
vi.mock("@/data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/data")>();
  const mk = (id: string, category: Term["category"], difficulty: Term["difficulty"]): Term => ({
    id,
    term: id,
    meaningJa: `意味 ${id}`,
    nuanceJa: "n",
    exampleEn: "e",
    exampleJa: "j",
    category,
    important: false,
    difficulty,
  });
  const terms = [mk("alpha", "meeting", "beginner"), mk("bravo", "meeting", "expert"), mk("charlie", "system-dev", "advanced")];
  return { ...actual, TERMS: terms, HAS_DIFFICULTY: true, getTerm: (id: string) => terms.find((t) => t.id === id) };
});

const { HomeSetup } = await import("@/features/quiz/HomeSetup");
const { TermList } = await import("@/features/terms/TermList");
const { progressStore } = await import("@/features/progress/store");

const facets: TermFacet[] = [
  { id: "a", category: "meeting", important: false, difficulty: "beginner" },
  { id: "b", category: "meeting", important: true, difficulty: "intermediate" },
  { id: "c", category: "idioms", important: false, difficulty: "expert" },
  { id: "d", category: "system-dev", important: false, difficulty: "expert" },
];
const noLevels: TermFacet[] = facets.slice(0, 3).map(({ id, category, important }) => ({ id, category, important }));

const target = () => screen.getByText(/対象 \d+語|条件に合う用語がありません/).textContent;

beforeEach(() => {
  localStorage.clear();
  progressStore.update((p) => ({ ...p, settings: { speechRate: p.settings.speechRate } }));
  push.mockClear();
});
afterEach(cleanup);

describe("S-1 ホームの難易度（F-17）", () => {
  it("移行期間（難易度なし）は難易度の選択を出さず、用語のないカテゴリも出さない", () => {
    render(<HomeSetup facets={noLevels} hasDifficulty={false} />);
    expect(screen.queryByText("難易度（複数選べる）")).toBeNull();
    expect(screen.queryByRole("button", { name: /^開発/ })).toBeNull();
    expect(target()).toBe("対象 3語");
  });

  it("初期状態はすべて選択。チップに全体の語数を出し、選んだ難易度で数える", () => {
    render(<HomeSetup facets={facets} hasDifficulty />);
    const group = screen.getByRole("group", { name: "難易度（複数選べる）" });
    const chips = within(group).getAllByRole("button");
    expect(chips.map((c) => c.textContent)).toEqual(["初級1", "中級1", "上級0", "超上級2"]);
    expect(chips.every((c) => c.getAttribute("aria-pressed") === "true")).toBe(true);
    expect(screen.getByRole("button", { name: /^開発/ })).toBeTruthy();
    expect(target()).toBe("対象 4語");

    fireEvent.click(chips[3]); // 超上級をオフ
    expect(chips[3].getAttribute("aria-pressed")).toBe("false");
    expect(target()).toBe("対象 2語");
  });

  it("最後の1つはオフにできず、aria-live で知らせる", () => {
    render(<HomeSetup facets={facets} hasDifficulty />);
    const group = screen.getByRole("group", { name: "難易度（複数選べる）" });
    const [beginner, intermediate, advanced, expert] = within(group).getAllByRole("button");
    fireEvent.click(intermediate);
    fireEvent.click(advanced);
    fireEvent.click(expert);
    expect(target()).toBe("対象 1語");
    fireEvent.click(beginner);
    expect(beginner.getAttribute("aria-pressed")).toBe("true");
    expect(target()).toBe("対象 1語");
    expect(within(group).getByText("難易度は1つ以上選んでください").getAttribute("aria-live")).toBe("polite");
  });

  it("スタートで lv 付きの URL へ移動し、前回の条件として保存する。すべてなら lv を付けない", () => {
    const { unmount } = render(<HomeSetup facets={facets} hasDifficulty />);
    fireEvent.click(screen.getByRole("button", { name: /^スタート/ }));
    expect(push).toHaveBeenLastCalledWith("/quiz?src=all&n=10");
    unmount();

    render(<HomeSetup facets={facets} hasDifficulty />);
    const group = screen.getByRole("group", { name: "難易度（複数選べる）" });
    const chips = within(group).getAllByRole("button");
    fireEvent.click(chips[0]);
    fireEvent.click(chips[1]);
    fireEvent.click(screen.getByRole("button", { name: /^スタート/ }));
    expect(push).toHaveBeenLastCalledWith("/quiz?src=all&lv=advanced,expert&n=10");
    expect(progressStore.getSnapshot().settings.lastSetup?.levels).toEqual(["advanced", "expert"]);
  });

  it("前回の条件の難易度を初期値に復元する", () => {
    progressStore.update((p) => ({
      ...p,
      settings: { ...p.settings, lastSetup: { categories: [], importantOnly: false, count: 10, levels: ["expert"] } },
    }));
    render(<HomeSetup facets={facets} hasDifficulty />);
    const chips = within(screen.getByRole("group", { name: "難易度（複数選べる）" })).getAllByRole("button");
    expect(chips.map((c) => c.getAttribute("aria-pressed"))).toEqual(["false", "false", "false", "true"]);
    expect(target()).toBe("対象 2語");
  });
});

describe("S-6 用語一覧の難易度", () => {
  it("難易度（1つ選択）で絞り込み、行に難易度ラベルを出す", () => {
    render(<TermList />);
    const group = screen.getByRole("group", { name: "難易度で絞り込む" });
    expect(within(group).getByRole("button", { name: "すべて" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByRole("button", { expanded: false })).toHaveLength(3);
    expect(screen.getByRole("button", { name: /alpha/ }).textContent).toContain("初級");

    fireEvent.click(within(group).getByRole("button", { name: "超上級" }));
    const rows = screen.getAllByRole("button", { expanded: false });
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain("bravo");
  });
});
