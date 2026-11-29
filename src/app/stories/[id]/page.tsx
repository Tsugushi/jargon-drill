import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCategory } from "@/data";
import { getStory, STORIES, storyNeighbors, storyNumber, storyTerms } from "@/data/stories";
import { readingMinutes } from "@/data/story-text";
import { StoryReader } from "@/features/stories/StoryReader";

/**
 * S-8 ストーリー詳細（features/stories.md）。全話を静的に生成する。
 * Cache Components では dynamicParams を使えないため、存在しないIDはこのページで notFound() にする（404）
 */
export function generateStaticParams() {
  return STORIES.map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: PageProps<"/stories/[id]">): Promise<Metadata> {
  const { id } = await params;
  const story = getStory(id);
  return { title: story ? `${story.title}（ストーリー）` : "ストーリー" };
}

const arrow = (d: string) => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
    <path d={d} />
  </svg>
);

export default async function StoryPage({ params }: PageProps<"/stories/[id]">) {
  const { id } = await params;
  const story = getStory(id);
  if (!story) notFound();
  const { prev, next } = storyNeighbors(story.id);

  return (
    <div className="space-y-4">
      <Link
        href="/stories"
        prefetch={false}
        aria-label="ストーリーの一覧へ戻る"
        className="-ml-1 inline-flex min-h-11 items-center gap-1 px-1 text-sm font-bold text-muted hover:text-ink"
      >
        {arrow("M15 18l-6-6 6-6")}
        ストーリー
      </Link>

      <div className="space-y-2 rounded-[20px] bg-primary p-5 text-on-primary shadow-[0_6px_0_var(--primary-strong)]">
        <p className="text-xs font-bold tracking-wider text-on-primary-muted">
          {storyNumber(story.number)} · {getCategory(story.category).name} · 約{readingMinutes(story)}分
        </p>
        <h1 className="text-[24px] leading-snug font-bold">{story.title}</h1>
        <p className="text-sm leading-relaxed">{story.setupJa}</p>
      </div>

      <StoryReader storyId={story.id} body={story.body} punchline={story.punchline} terms={storyTerms(story)} />

      <nav aria-label="前後の話" className="grid grid-cols-2 gap-3">
        {prev ? (
          <Link
            href={`/stories/${prev.id}`}
            prefetch={false}
            className="press flex min-h-14 flex-col justify-center rounded-2xl border-2 border-line bg-surface px-3 py-2 shadow-[0_4px_0_var(--border)]"
          >
            <span className="flex items-center gap-1 text-xs font-bold text-muted">{arrow("M15 18l-6-6 6-6")}前の話</span>
            <span className="text-sm font-bold">{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link
            href={`/stories/${next.id}`}
            prefetch={false}
            className="press flex min-h-14 flex-col items-end justify-center rounded-2xl border-2 border-line bg-surface px-3 py-2 text-right shadow-[0_4px_0_var(--border)]"
          >
            <span className="flex items-center gap-1 text-xs font-bold text-muted">次の話{arrow("M9 6l6 6-6 6")}</span>
            <span className="text-sm font-bold">{next.title}</span>
          </Link>
        ) : null}
      </nav>
    </div>
  );
}
