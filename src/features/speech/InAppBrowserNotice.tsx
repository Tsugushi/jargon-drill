"use client";

import { useState, useSyncExternalStore } from "react";
import { detectInAppBrowser, externalBrowserUrl, INAPP_NOTICE_DISMISSED_KEY, type InAppKind } from "./inAppBrowser";
import { isSpeechSupported } from "./speech";

const noopSubscribe = () => () => {};

/** 案内を出すべきか（アプリ内ブラウザで、音声が使えず、まだ閉じていない） */
function readKind(): InAppKind | null {
  if (isSpeechSupported()) return null;
  const kind = detectInAppBrowser(navigator.userAgent);
  if (!kind) return null;
  try {
    if (localStorage.getItem(INAPP_NOTICE_DISMISSED_KEY) === "1") return null;
  } catch {
    // 保存できない環境では毎回表示する（data-model.md 4.3）
  }
  return kind;
}

/**
 * 外部ブラウザで開く案内（screens.md 2章、CR-001）。
 * サーバーでは描画せず、ブラウザで判定してから表示する（対象はアプリ内ブラウザの利用者だけ）
 */
export function InAppBrowserNotice() {
  const kind = useSyncExternalStore(noopSubscribe, readKind, () => null);
  const [closed, setClosed] = useState(false);
  if (!kind || closed) return null;

  const close = () => {
    try {
      localStorage.setItem(INAPP_NOTICE_DISMISSED_KEY, "1");
    } catch {
      // 保存できなくても、この画面では閉じる
    }
    setClosed(true);
  };

  return (
    <section aria-label="外部ブラウザで開く案内" className="bg-accent-soft text-on-accent-soft">
      <div className="mx-auto flex w-full max-w-xl items-start gap-3 px-4 py-3 sm:px-5">
        <div className="flex-1 space-y-1 text-sm leading-relaxed">
          <p className="font-bold">このアプリ内ブラウザでは音声を再生できません。</p>
          {kind === "line" ? (
            <p>
              Safari／Chrome で開くと音声が使えます。
              <a href={externalBrowserUrl(window.location.href)} className="ml-1 font-bold underline underline-offset-2">
                ブラウザで開く
              </a>
            </p>
          ) : (
            <p>Safari／Chrome で開くと音声が使えます。メニューの「ブラウザで開く」から開いてください。</p>
          )}
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="案内を閉じる"
          className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-bg/60"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </section>
  );
}
