/**
 * 星のアイコン（★／☆）。文字の ★☆ は使わない。
 * Windows の Chrome では ☆ などの記号を初めて描くときにシステムフォントの代替探索が走り、
 * 約0.3秒描画が止まる（ST-R02 で検出：最初の回答で解説の☆が出るたびに発生）。SVG ならフォントに依存しない。
 */
export function StarIcon({ filled, className = "" }: { filled: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      aria-hidden="true"
      focusable="false"
      className={`inline-block shrink-0 align-[-0.125em] ${className}`}
    >
      <path
        d="M12 2.5l2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.52l-5.88 3.09 1.12-6.55L2.48 9.42l6.58-.96L12 2.5z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={filled ? 0 : 1.8}
        strokeLinejoin="round"
      />
    </svg>
  );
}
