import type { Metadata } from "next";
import { TermList } from "@/features/terms/TermList";

export const metadata: Metadata = { title: "用語一覧" };

export default function TermsPage() {
  return <TermList />;
}
