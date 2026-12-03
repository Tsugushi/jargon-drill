import Link from "next/link";
import type { ReactNode } from "react";
import { buildFacets, getTerm, HAS_DIFFICULTY, TERMS } from "@/data";
import { STORIES } from "@/data/stories";
import { SYNONYM_GROUPS } from "@/data/synonyms";
import { AboutJargon, type AboutExample } from "@/features/home/AboutJargon";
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

// ホームは全用語ではなく、サーバー側で作った軽い索引だけをクライアントに渡す（ADR 0007・data-model.md 2.5）
const FACETS = buildFacets();
// 「Jargonとは？」で例に出す用語（意味は用語データから表示する）と、補足
const ABOUT_EXAMPLES: { id: string; note?: string }[] = [{ id: "circle-back" }, { id: "deck", note: "本来は「甲板」" }];
const ABOUT: AboutExample[] = ABOUT_EXAMPLES.flatMap(({ id, note }) => {
  const t = getTerm(id);
  return t ? [{ id, term: t.term, meaningJa: t.meaningJa, ...(note ? { note } : {}) }] : [];
});

export default function Home() {
  const latestStory = STORIES[STORIES.length - 1];
  const firstGroup = SYNONYM_GROUPS[0];
  return (
    <div className="space-y-5">
      {/* サブタイトルはホームだけに出す（visual-design.md 2章・7.1） */}
      <p className="text-xs leading-normal text-muted">外資系・コンサルでJargonに悩まされているすべての人へ</p>
      <HomeSetup facets={FACETS} hasDifficulty={HAS_DIFFICULTY} />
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
      <AboutJargon examples={ABOUT} termCount={TERMS.length} />
    </div>
  );
}
