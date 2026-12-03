import type { Metadata, Viewport } from "next";
import { Space_Grotesk } from "next/font/google";
import Link from "next/link";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteNav } from "@/components/ui/SiteNav";
import { TERMS } from "@/data";
import { KnownTermsProvider } from "@/features/progress/KnownTerms";
import { ReviewBadge, StorageNotice } from "@/features/progress/ProgressIndicators";
import { InAppBrowserNotice } from "@/features/speech/InAppBrowserNotice";
import "./globals.css";

// 全ページを静的に生成する（ADR 0002）。動的レンダリングが混入したらビルドエラーにする
export const ensureStatic = "navigation";

// 英字だけ Space Grotesk を自己配信する（ADR 0005）。日本語は端末の書体
const latin = Space_Grotesk({ subsets: ["latin"], display: "swap", variable: "--font-latin" });

export const metadata: Metadata = {
  // サイト名（タブ）は Jargon Drill のまま。画面のタイトルは「Jargonを攻略しよう！」（visual-design.md 2章）
  title: { default: "Jargon Drill", template: "%s | Jargon Drill" },
  description: "コンサル・IT・AI・データ領域のBusiness Jargonをクイズで繰り返し学ぶ",
  // URLを知っている人だけが使う想定（基本設計 D-7）
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f1f8f5" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1a16" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={`h-full antialiased ${latin.variable}`}>
      <body className="flex min-h-full flex-col">
        <KnownTermsProvider ids={TERMS.map((t) => t.id)}>
        <SiteHeader>
          <div className="mx-auto flex min-h-14 w-full max-w-xl items-center gap-3 px-4 sm:px-5 md:max-w-3xl">
            <Link href="/" prefetch={false} className="mr-auto flex min-h-11 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-primary text-base font-bold text-on-primary shadow-[0_3px_0_var(--primary-strong)]"
              >
                J
              </span>
              <span className="text-xl font-bold tracking-tight">Jargonを攻略しよう！</span>
            </Link>
            <SiteNav reviewBadge={<ReviewBadge />} />
          </div>
        </SiteHeader>
        <StorageNotice />
        {/* LINE などのアプリ内ブラウザで音声が使えないときの案内（CR-001） */}
        <InAppBrowserNotice />
        {/* 下のタブバー（高さ64px）に隠れないよう、スマホでは下に余白をとる */}
        <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-2 pb-24 sm:px-5 md:pb-8">{children}</main>
        </KnownTermsProvider>
      </body>
    </html>
  );
}
