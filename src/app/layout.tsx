import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { ReviewBadge, StorageNotice } from "@/features/progress/ReviewView";
import "./globals.css";

// 全ページを静的に生成する（ADR 0002）。動的レンダリングが混入したらビルドエラーにする
export const ensureStatic = "navigation";

export const metadata: Metadata = {
  title: { default: "Jargon Drill", template: "%s | Jargon Drill" },
  description: "コンサル・IT・AI・データ領域のBusiness Jargonをクイズで繰り返し学ぶ",
  // URLを知っている人だけが使う想定（基本設計 D-7）
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <header className="sticky top-0 z-20 border-b border-zinc-200 bg-[var(--background)]/95 backdrop-blur dark:border-zinc-800">
          {/* クイズ中に通信しないよう先読みしない（R-1）。静的ページなのでクリック後の遷移も速い */}
          <nav aria-label="メイン" className="mx-auto flex h-14 w-full max-w-xl items-center gap-1 px-4">
            <Link href="/" prefetch={false} className="mr-auto text-lg font-bold tracking-tight">
              Jargon Drill
            </Link>
            <Link href="/review" prefetch={false} className="flex min-h-11 items-center rounded-lg px-3 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
              見直し
              <ReviewBadge />
            </Link>
            <Link href="/terms" prefetch={false} className="flex min-h-11 items-center rounded-lg px-3 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
              用語一覧
            </Link>
          </nav>
        </header>
        <StorageNotice />
        <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
