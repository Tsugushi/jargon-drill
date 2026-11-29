import type { Metadata } from "next";
import { groupsByTerm } from "@/data/synonyms";
import { TermList } from "@/features/terms/TermList";

export const metadata: Metadata = { title: "用語一覧" };

export default function TermsPage() {
  // 類義語グループへのリンク用に、用語ID → グループ（IDとテーマ）だけを渡す（グループの本文は送らない）
  return <TermList synonymsByTerm={groupsByTerm()} />;
}
