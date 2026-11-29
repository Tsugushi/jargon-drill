import { describe, expect, it } from "vitest";
import { buildExclusionMap } from "@/data/exclusions";
import type { Term } from "@/data/types";

const t = (id: string, distractorExclusions?: string[]): Term => ({
  id, term: id, meaningJa: id, nuanceJa: "n", exampleEn: "e", exampleJa: "j", category: "meeting", important: false, distractorExclusions,
});

describe("buildExclusionMap", () => {
  it("片方にだけ登録した除外を双方向に展開する（data-model.md 2.4）", () => {
    const map = buildExclusionMap([t("align", ["sync-up"]), t("sync-up")]);
    expect([...(map.get("align") ?? [])]).toEqual(["sync-up"]);
    expect([...(map.get("sync-up") ?? [])]).toEqual(["align"]);
  });

  it("除外のない用語はマップに含まれない", () => {
    expect(buildExclusionMap([t("a"), t("b")]).size).toBe(0);
  });
});
