import Link from "next/link";
import type { ReactNode } from "react";
import { STORIES } from "@/data/stories";
import { SYNONYM_GROUPS } from "@/data/synonyms";
import { AboutJargon } from "@/features/home/AboutJargon";
import { HomeSetup } from "@/features/quiz/HomeSetup";

const iconPath = {
  story: (
    <>
      <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" />
      <path d="M4 21V5" />
    </>
  ),
  synonym: (
    <>
      <path d="M4 9c2.5-2 5.5-2 8 0s5.5 2 8 0" />
      <path d="M4 15c2.5-2 5.5-2 8 0s5.5 2 8 0" />
    </>
  ),
};

/** ストーリー・類義語の入口（visual-design.md 7.1 の見本どおり、ホームの主目的はクイズのまま） */
function EntryCard({ href, title, sub, icon, tone }: { href: string; title: string; sub: string; icon: ReactNode; tone: string }) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="press flex flex-col gap-2 rounded-2xl border-2 border-line bg-surface p-3.5 shadow-[0_4px_0_var(--border)] hover:border-primary"
    >
      <span aria-hidden="true" className={`flex h-9 w-9 items-center justify-center rounded-xl ${tone}`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {icon}
        </svg>
      </span>
      <span className="font-bold">{title}</span>
      <span className="text-xs leading-relaxed text-muted">{sub}</span>
    </Link>
  );
}

export default function Home() {
  const latestStory = STORIES[STORIES.length - 1];
  const firstGroup = SYNONYM_GROUPS[0];
  return (
    <div className="space-y-5">
      {/* サブタイトルはホームだけに出す（visual-design.md 2章・7.1） */}
      <p className="text-xs leading-normal text-muted">外資系・コンサルでJargonに悩まされているすべての人へ</p>
      <HomeSetup />
      <div className="grid grid-cols-2 gap-2.5">
        {latestStory ? (
          <EntryCard
            href="/stories"
            title="ストーリー"
            sub={`${latestStory.title} ほか ${STORIES.length}話`}
            icon={iconPath.story}
            tone="bg-accent-soft text-on-accent-soft"
          />
        ) : null}
        {firstGroup ? (
          <EntryCard
            href="/synonyms"
            title="類義語"
            sub={`${firstGroup.themeJa} ほか ${SYNONYM_GROUPS.length}グループ`}
            icon={iconPath.synonym}
            tone="bg-surface-tint text-on-tint"
          />
        ) : null}
      </div>
      <AboutJargon />
    </div>
  );
}
