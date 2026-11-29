import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StarIcon } from "@/components/ui/StarIcon";
import { getCategory } from "@/data";
import { FORMALITY_LABEL, getSynonymGroup, SYNONYM_GROUPS, toMemberView, type SynonymMemberView } from "@/data/synonyms";
import type { Formality } from "@/data/types";
import { SpeakButton } from "@/features/speech/SpeakButton";

/**
 * S-10 類義語グループ詳細（features/synonyms.md）。全グループを静的に生成する。
 * Cache Components では dynamicParams を使えないため、存在しないIDはこのページで notFound() にする（404）
 */
export function generateStaticParams() {
  return SYNONYM_GROUPS.map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: PageProps<"/synonyms/[id]">): Promise<Metadata> {
  const { id } = await params;
  const group = getSynonymGroup(id);
  return { title: group ? `${group.themeJa}（類義語）` : "類義語" };
}

// 丁寧さのバッジ（features/synonyms.md 決定事項1）。色だけでなく文字で示す
const FORMALITY_STYLE: Record<Formality, string> = {
  casual: "bg-accent-soft text-on-accent-soft",
  neutral: "border-2 border-line text-muted",
  formal: "bg-surface-tint text-on-tint",
};

function MemberCard({ m }: { m: SynonymMemberView }) {
  return (
    <li className="space-y-3 rounded-2xl border-2 border-line bg-surface p-4 shadow-[0_4px_0_var(--border)]">
      <div className="flex items-center gap-2">
        <span className="text-[22px] leading-tight font-bold" lang="en">
          {m.expression}
        </span>
        <SpeakButton text={m.expression} label={m.expression} size="sm" />
        <span className="flex-1" />
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${FORMALITY_STYLE[m.formality]}`}>
          {FORMALITY_LABEL[m.formality]}
        </span>
      </div>
      {m.term ? (
        <p className="flex items-center gap-1.5 text-xs text-muted">
          {m.term.important ? (
            <span role="img" aria-label="重要表現" className="text-on-accent-soft">
              <StarIcon filled />
            </span>
          ) : null}
          <span>収録語</span>
          <span aria-hidden="true">·</span>
          <Link href={`/terms#${m.term.id}`} prefetch={false} className="font-bold text-on-tint underline underline-offset-2">
            用語一覧で見る
          </Link>
        </p>
      ) : null}
      <p className="leading-relaxed">{m.usageJa}</p>
      <div className="flex items-start gap-2 rounded-xl bg-bg p-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p lang="en" className="font-medium">
            {m.exampleEn}
          </p>
          <p className="text-sm text-muted">{m.exampleJa}</p>
        </div>
        <SpeakButton text={m.exampleEn} label={`${m.expression}の例文`} size="sm" />
      </div>
    </li>
  );
}

export default async function SynonymGroupPage({ params }: PageProps<"/synonyms/[id]">) {
  const { id } = await params;
  const group = getSynonymGroup(id);
  if (!group) notFound();
  const members = group.members.map(toMemberView).filter((m) => m !== null);

  return (
    <div className="space-y-4">
      <Link href="/synonyms" prefetch={false} aria-label="類義語の一覧へ戻る" className="-ml-1 inline-flex min-h-11 items-center gap-1 px-1 text-sm font-bold text-muted hover:text-ink">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M15 18l-6-6 6-6" />
        </svg>
        類義語
      </Link>

      <div className="space-y-2 rounded-[20px] bg-primary p-5 text-on-primary shadow-[0_6px_0_var(--primary-strong)]">
        <p className="text-xs font-bold tracking-wider text-on-primary-muted">
          {getCategory(group.category).name} · {members.length}表現
        </p>
        <h1 className="text-[25px] leading-snug font-bold">{group.themeJa}</h1>
        <p className="leading-relaxed">{group.commonMeaningJa}</p>
      </div>

      {group.tipJa ? (
        <section aria-label="使い分けのポイント" className="space-y-1 rounded-2xl bg-accent-soft p-4 text-on-accent-soft">
          <h2 className="text-xs font-bold">使い分けのポイント</h2>
          <p className="leading-relaxed">{group.tipJa}</p>
        </section>
      ) : null}

      <ul aria-label="表現" className="space-y-3">
        {members.map((m) => (
          <MemberCard key={m.key} m={m} />
        ))}
      </ul>
    </div>
  );
}
