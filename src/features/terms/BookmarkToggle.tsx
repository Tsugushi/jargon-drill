"use client";

import { useProgress } from "@/features/progress/useProgress";
import { StarIcon } from "@/components/ui/StarIcon";

export function BookmarkToggle({ termId, term }: { termId: string; term: string }) {
  const { progress, bookmark } = useProgress();
  const on = Boolean(progress.bookmarks[termId]);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `${term} のブックマークを外す` : `${term} をブックマーク`}
      title={on ? "ブックマークを外す" : "ブックマーク"}
      onClick={() => bookmark(termId)}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-2xl text-on-accent-soft hover:bg-accent-soft"
    >
      <StarIcon filled={on} />
    </button>
  );
}
