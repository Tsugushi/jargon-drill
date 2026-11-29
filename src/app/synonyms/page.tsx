import type { Metadata } from "next";
import { SynonymList, type SynonymCard } from "@/features/synonyms/SynonymList";
import { groupExpressions, SYNONYM_GROUPS } from "@/data/synonyms";

export const metadata: Metadata = { title: "類義語" };

/** S-9 類義語一覧（静的）。クライアントには一覧に必要な項目だけを渡す（説明・例文は詳細ページ） */
export default function SynonymsPage() {
  const cards: SynonymCard[] = SYNONYM_GROUPS.map((g) => ({
    id: g.id,
    themeJa: g.themeJa,
    commonMeaningJa: g.commonMeaningJa,
    category: g.category,
    expressions: groupExpressions(g),
  }));
  return <SynonymList cards={cards} />;
}
