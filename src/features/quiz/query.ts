// URLクエリ ⇔ QuizSetup（docs/basic-design.md 4章）。不正値は既定値に丸める。
import { isCategoryId, type CategoryId } from "@/data/categories";
import { normalizeLevels } from "@/data/difficulty";
import { DEFAULT_SETUP, QUESTION_COUNTS, type QuestionCount, type QuizSetup, type QuizSource } from "./setup";

type ParamsLike = { get(name: string): string | null };

export function parseSetup(params: ParamsLike): QuizSetup {
  const srcRaw = params.get("src");
  const src: QuizSource = srcRaw === "review" || srcRaw === "bookmarks" ? srcRaw : "all";

  const n = Number(params.get("n"));
  const count: QuestionCount = (QUESTION_COUNTS as readonly number[]).includes(n)
    ? (n as QuestionCount)
    : DEFAULT_SETUP.count;

  const categories =
    src === "all"
      ? [...new Set((params.get("cat") ?? "").split(",").map((s) => s.trim()))].filter(
          (c): c is CategoryId => isCategoryId(c),
        )
      : [];
  // lv（Ph2.0）：不正なIDは捨て、残りが0件ならすべての難易度
  const levels = src === "all" ? normalizeLevels((params.get("lv") ?? "").split(",").map((s) => s.trim())) : [];
  const importantOnly = src === "all" && params.get("star") === "1";

  return { src, categories, levels, importantOnly, count };
}

export function toQuery(setup: QuizSetup): string {
  const p = new URLSearchParams();
  p.set("src", setup.src);
  if (setup.src === "all") {
    if (setup.categories.length) p.set("cat", setup.categories.join(","));
    const levels = normalizeLevels(setup.levels); // すべてのときは付けない（D-13）
    if (levels.length) p.set("lv", levels.join(","));
    if (setup.importantOnly) p.set("star", "1");
  }
  p.set("n", String(setup.count));
  return `?${p.toString().replace(/%2C/g, ",")}`;
}
