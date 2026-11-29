"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * サイト共通のヘッダー（タイトルとナビ）。visual-design.md 7.1 により、クイズの出題・解説中は表示しない。
 * URL で判断するので、静的生成の時点から隠れており、表示のずれ（CLS）が起きない。
 * 結果画面では QuizRunner が <html data-quiz-phase="result"> を付け、CSS で再び表示する。
 */
export function SiteHeader({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const inQuiz = pathname === "/quiz" || pathname.startsWith("/quiz/");
  return (
    <header data-quiz-chrome={inQuiz ? "" : undefined} className="sticky top-0 z-20 bg-bg/95">
      {children}
    </header>
  );
}
