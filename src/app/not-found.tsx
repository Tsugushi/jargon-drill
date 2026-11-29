import Link from "next/link";

export default function NotFound() {
  return (
    <div className="space-y-6 py-16 text-center">
      <h1 className="text-2xl font-bold">ページが見つかりません</h1>
      <Link href="/" className="press inline-flex min-h-12 items-center justify-center rounded-2xl bg-primary px-6 font-bold text-on-primary shadow-[0_4px_0_var(--primary-strong)]">
        ホームへ
      </Link>
    </div>
  );
}
