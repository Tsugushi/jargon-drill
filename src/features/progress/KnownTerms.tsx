"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";

// 収録されている用語IDの一覧。学習履歴のうち、削除された用語を数えないために使う（data-model.md 4.2）。
// レイアウト（サーバー）から渡し、全ページのJSに用語データを含めないようにする（ADR 0007）
const KnownTermsContext = createContext<ReadonlySet<string> | null>(null);

export function KnownTermsProvider({ ids, children }: { ids: readonly string[]; children: ReactNode }) {
  const set = useMemo(() => new Set(ids), [ids]);
  return <KnownTermsContext value={set}>{children}</KnownTermsContext>;
}

/** 用語IDが収録されているか。Provider の外（テストなど）では、すべて収録されているとみなす */
export function useIsKnownTerm(): (id: string) => boolean {
  const set = useContext(KnownTermsContext);
  return useMemo(() => (set ? (id: string) => set.has(id) : () => true), [set]);
}
