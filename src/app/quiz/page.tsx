import type { Metadata } from "next";
import { Suspense } from "react";
import { QuizRunner } from "@/features/quiz/QuizRunner";

export const metadata: Metadata = { title: "クイズ" };

export default function QuizPage() {
  return (
    // URLクエリはクライアントで読む（静的生成を保つため Suspense の内側で useSearchParams を使う）
    <Suspense fallback={<p className="py-16 text-center text-zinc-600 dark:text-zinc-400">準備しています…</p>}>
      <QuizRunner />
    </Suspense>
  );
}
