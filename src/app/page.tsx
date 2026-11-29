import Link from "next/link";
import { SYNONYM_GROUPS } from "@/data/synonyms";
import { AboutJargon } from "@/features/home/AboutJargon";
import { HomeSetup } from "@/features/quiz/HomeSetup";

export default function Home() {
  const firstGroup = SYNONYM_GROUPS[0];
  return (
    <div className="space-y-5">
      {/* サブタイトルはホームだけに出す（visual-design.md 2章・7.1） */}
      <p className="text-xs leading-normal text-muted">外資系・コンサルでJargonに悩まされているすべての人へ</p>
      <HomeSetup />
      {firstGroup ? (
        <Link
          href="/synonyms"
          prefetch={false}
          className="press flex items-center gap-3 rounded-2xl border-2 border-line bg-surface p-4 shadow-[0_4px_0_var(--border)] hover:border-primary"
        >
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-tint text-on-tint">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M4 9c2.5-2 5.5-2 8 0s5.5 2 8 0" />
              <path d="M4 15c2.5-2 5.5-2 8 0s5.5 2 8 0" />
            </svg>
          </span>
          <span className="flex-1">
            <span className="block font-bold">類義語</span>
            <span className="block text-sm text-muted">
              {firstGroup.themeJa} ほか {SYNONYM_GROUPS.length}グループ
            </span>
          </span>
          <span aria-hidden="true" className="text-muted">›</span>
        </Link>
      ) : null}
      <AboutJargon />
    </div>
  );
}
