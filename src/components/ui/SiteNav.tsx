"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type Item = { href: string; label: string; icon: ReactNode; badge?: ReactNode };

const iconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const HomeIcon = () => (
  <svg {...iconProps}>
    <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
  </svg>
);
const StoryIcon = () => (
  <svg {...iconProps}>
    <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" />
    <path d="M4 21V5" />
  </svg>
);
const SynonymIcon = () => (
  <svg {...iconProps}>
    <path d="M4 9c2.5-2 5.5-2 8 0s5.5 2 8 0" />
    <path d="M4 15c2.5-2 5.5-2 8 0s5.5 2 8 0" />
  </svg>
);
const ReviewIcon = () => (
  <svg {...iconProps}>
    <path d="M3 12a9 9 0 1 0 3-6.7" />
    <path d="M3 4v5h5" />
  </svg>
);
const TermsIcon = () => (
  <svg {...iconProps}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" />
  </svg>
);

/**
 * メインのナビ（visual-design.md 7.1）。幅768px未満は画面下のタブバー、768px以上はヘッダーの右に並べる。
 * ストーリー・類義語の項目は、それぞれの画面の実装で追加する（段階的な公開）。
 * クイズ中に通信しないよう先読みしない（R-1）。静的ページなのでクリック後の遷移も速い。
 */
export function SiteNav({ reviewBadge }: { reviewBadge?: ReactNode }) {
  const pathname = usePathname();
  const items: Item[] = [
    { href: "/", label: "ホーム", icon: <HomeIcon /> },
    { href: "/stories", label: "ストーリー", icon: <StoryIcon /> },
    { href: "/synonyms", label: "類義語", icon: <SynonymIcon /> },
    { href: "/review", label: "見直し", icon: <ReviewIcon />, badge: reviewBadge },
    { href: "/terms", label: "用語一覧", icon: <TermsIcon /> },
  ];
  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <nav
      aria-label="メイン"
      className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-line bg-surface pb-[env(safe-area-inset-bottom)] md:static md:border-0 md:bg-transparent md:pb-0"
    >
      <ul className="mx-auto grid h-16 max-w-xl grid-cols-5 md:flex md:h-auto md:max-w-none md:gap-1">
        {items.map((item) => {
          const current = isCurrent(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                prefetch={false}
                aria-current={current ? "page" : undefined}
                className={`flex h-full min-h-11 flex-col items-center justify-center gap-0.5 text-xs md:flex-row md:gap-1.5 md:rounded-xl md:px-3 md:text-sm ${
                  current ? "font-bold text-on-tint" : "text-muted hover:text-ink"
                }`}
              >
                <span
                  className={`flex items-center rounded-full px-3.5 py-0.5 md:px-0 md:py-0 ${current ? "bg-surface-tint md:bg-transparent" : ""}`}
                >
                  {item.icon}
                </span>
                <span className="flex items-center">
                  {item.label}
                  {item.badge}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
