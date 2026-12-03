import { difficultyName, type Difficulty } from "@/data/difficulty";

// 4段階を見分けられるよう、既存のトークンだけで濃さを変える（screens.md 1章「難易度ラベル」。色だけで区別せず必ず文字を出す）
const tone: Record<Difficulty, string> = {
  beginner: "border-line text-muted",
  intermediate: "border-surface-tint bg-surface-tint text-on-tint",
  advanced: "border-accent-soft bg-accent-soft text-on-accent-soft",
  expert: "border-ink bg-ink text-surface",
};

/** 難易度ラベル（Ph2.0）。難易度のない用語（公開前）には何も出さない */
export function DifficultyLabel({ level, className = "" }: { level?: Difficulty; className?: string }) {
  if (!level) return null;
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-md border px-1.5 text-[11px] leading-5 font-bold whitespace-nowrap ${tone[level]} ${className}`}
    >
      <span className="sr-only">難易度：</span>
      {difficultyName(level)}
    </span>
  );
}
