"use client";

// レイアウト（全ページ）に置く小さな表示。用語データ（@/data）を読み込まない（ADR 0007）
import { useProgress } from "./useProgress";

export function ReviewBadge() {
  const { hydrated, reviewIds } = useProgress();
  if (!hydrated || reviewIds.length === 0) return null;
  return (
    <span className="ml-1 rounded-full bg-accent px-1.5 text-xs font-bold text-on-accent" aria-label={`復習 ${reviewIds.length}語`}>
      {reviewIds.length}
    </span>
  );
}

export function StorageNotice() {
  const { hydrated, storageStatus } = useProgress();
  if (!hydrated || storageStatus === "ok") return null;
  return (
    <p role="status" className="bg-accent-soft px-4 py-2 text-center text-sm text-on-accent-soft">
      この端末では学習履歴を保存できません（このページを閉じると履歴は消えます）
    </p>
  );
}
