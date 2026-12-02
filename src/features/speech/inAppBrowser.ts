// アプリ内ブラウザの判定と、外部ブラウザで開くURL（PRD v1.2 決定事項17・CR-001、basic-design.md 6.5）。
// 副作用のない関数だけを置く。

export type InAppKind = "line" | "other";

/** 案内を閉じたことを記録するキー（data-model.md 4.3） */
export const INAPP_NOTICE_DISMISSED_KEY = "jargon-drill:inapp-notice-dismissed";

/**
 * ユーザーエージェントからアプリ内ブラウザを判定する。通常のブラウザ（Safari・Chrome など）は null。
 * LINE は外部ブラウザで開く仕組み（openExternalBrowser=1）があるため区別する。
 * Android の LINE は WebView の印（; wv)）も含むので、先に LINE を判定する。
 */
export function detectInAppBrowser(userAgent: string): InAppKind | null {
  if (/\bLine\/\d/i.test(userAgent)) return "line";
  if (/FBAN|FBAV|FB_IAB|Instagram|Twitter|MicroMessenger|KAKAOTALK|; wv\)/.test(userAgent)) return "other";
  return null;
}

/** LINE で外部ブラウザを開くURL（同じページに openExternalBrowser=1 を付ける） */
export function externalBrowserUrl(href: string): string {
  const url = new URL(href);
  url.searchParams.set("openExternalBrowser", "1");
  return url.toString();
}
