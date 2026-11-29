import Link from "next/link";

export default function NotFound() {
  return (
    <div className="space-y-6 py-16 text-center">
      <h1 className="text-2xl font-bold">ページが見つかりません</h1>
      <Link href="/" className="inline-block rounded-xl bg-zinc-900 px-6 py-3 font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">
        ホームへ
      </Link>
    </div>
  );
}
