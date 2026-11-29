import { describe, expect, it } from "vitest";
import { buildContent, type ContentInput } from "./content-builder";
import { groupPage, memberPage, storyPage, termPages } from "./test-fixtures";

const NOW = "2026-12-01T00:00:00.000Z";
const LATER = "2026-12-02T00:00:00.000Z";
const empty = { terms: null, stories: null, synonyms: null };

const input = (over: Partial<ContentInput> = {}): ContentInput => ({
  termPages: termPages(),
  storyPages: [storyPage("s1", { id: "story-one", number: 1 })],
  synonymPages: {
    groupPages: [groupPage("g1", { id: "group-one" })],
    memberPages: [
      memberPage("m1", { group: "g1", name: "a", term: "t-a", order: 1 }),
      memberPage("m2", { group: "g1", name: "b", term: "t-b", order: 2 }),
      memberPage("m3", { group: "g1", name: "follow up", order: 3, example: ["I'll follow up.", "追って連絡します。"] }),
    ],
  },
  ...over,
});

describe("buildContent", () => {
  it("用語・ストーリー・類義語と、類義語の組をまとめて作る", () => {
    const r = buildContent(input(), empty, NOW);
    expect(r.errors).toEqual([]);
    expect(r.files?.terms.terms).toHaveLength(8);
    expect(r.files?.stories.stories.map((s) => s.id)).toEqual(["story-one"]);
    expect(r.files?.synonyms.groups.map((g) => g.id)).toEqual(["group-one"]);
    expect(r.files?.exclusions).toEqual({ schemaVersion: 1, pairs: [["a", "b"]] });
    expect(r.counts).toEqual({ terms: 8, stories: 1, groups: 1, pairs: 1 });
  });

  it("1件でもエラーがあれば、どのファイルも作らない", () => {
    const r = buildContent(input({ storyPages: [storyPage("s1", { id: "Bad ID", number: 1 })] }), empty, NOW);
    expect(r.files).toBeNull();
    expect(r.errors.some((e) => e.includes("SR-1/SR-2"))).toBe(true);
  });

  it("SY-7: 類義語の組を加えると誤答の候補が3件未満になる場合はエラー", () => {
    // 4語だけにして、a・b・c を同じグループに入れると、a の候補は d の1件だけになる
    const r = buildContent(
      input({
        termPages: termPages().slice(0, 4),
        storyPages: null,
        synonymPages: {
          groupPages: [groupPage("g1", { id: "big" })],
          memberPages: ["a", "b", "c"].map((id, i) => memberPage(`m${i}`, { group: "g1", name: id, term: `t-${id}`, order: i })),
        },
      }),
      empty,
      NOW,
    );
    expect(r.files).toBeNull();
    expect(r.errors.some((e) => e.startsWith("V-7 [a]"))).toBe(true);
  });

  it("データソースIDが未設定のコンテンツは、既存のファイルをそのまま使う（警告）", () => {
    const first = buildContent(input(), empty, NOW).files!;
    const r = buildContent(input({ storyPages: null, synonymPages: null }), first, LATER);
    expect(r.errors).toEqual([]);
    expect(r.files?.stories).toEqual(first.stories);
    expect(r.files?.synonyms).toEqual(first.synonyms);
    expect(r.warnings.filter((w) => w.includes("未設定"))).toHaveLength(2);
  });

  it("既存のストーリーが、確認済みでなくなった用語を参照していればエラー", () => {
    const first = buildContent(input(), empty, NOW).files!;
    const pages = termPages().filter((p) => !p.id.endsWith("-a"));
    const r = buildContent(input({ termPages: pages, storyPages: null, synonymPages: null }), first, LATER);
    expect(r.files).toBeNull();
    expect(r.errors.some((e) => e.startsWith("SR-5 [story-one]"))).toBe(true);
  });

  it("内容が同じなら generatedAt を維持する", () => {
    const first = buildContent(input(), empty, NOW).files!;
    const r = buildContent(input(), first, LATER);
    expect(r.changed).toEqual({ terms: false, stories: false, synonyms: false });
    expect(r.files?.stories.generatedAt).toBe(NOW);
    expect(r.files?.synonyms.generatedAt).toBe(NOW);
  });

  it("画面の公開後（requireAtLeastOne）は、ストーリー・類義語が0件ならエラー", () => {
    const r = buildContent(input({ storyPages: [], synonymPages: { groupPages: [], memberPages: [] } }), empty, NOW, {
      stories: { requireAtLeastOne: true },
      synonyms: { requireAtLeastOne: true },
    });
    expect(r.errors.some((e) => e.startsWith("SR-8"))).toBe(true);
    expect(r.errors.some((e) => e.startsWith("SY-8"))).toBe(true);
  });
});
