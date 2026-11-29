import type { Metadata } from "next";
import Link from "next/link";
import { getCategory } from "@/data";
import { STORIES, storyNumber, storyTerms } from "@/data/stories";
import { readingMinutes } from "@/data/story-text";

export const metadata: Metadata = { title: "ストーリー" };

/** S-7 ストーリー一覧（静的。features/stories.md）。番号順、絞り込みなし */
export default function StoriesPage() {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">ストーリー（{STORIES.length}話）</h1>
        <p className="text-sm text-muted">ビジネスの場面の読み物で、Jargonを使われる場面ごと覚えます。</p>
      </div>
      <ul className="grid gap-3">
        {STORIES.map((s) => (
          <li key={s.id}>
            <Link
              href={`/stories/${s.id}`}
              prefetch={false}
              className="press flex flex-col gap-1.5 rounded-2xl border-2 border-line bg-surface p-4 shadow-[0_4px_0_var(--border)] hover:border-primary"
            >
              <span className="flex items-baseline justify-between gap-2 text-xs font-bold">
                <span className="tracking-wider text-on-tint">
                  {storyNumber(s.number)} · {getCategory(s.category).shortName}
                </span>
                <span className="shrink-0 text-muted">約{readingMinutes(s)}分</span>
              </span>
              <span className="text-base font-bold">{s.title}</span>
              <span className="text-sm text-muted" lang="en">
                {storyTerms(s)
                  .map((t) => t.term)
                  .join(", ")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
