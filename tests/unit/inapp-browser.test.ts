// アプリ内ブラウザの判定と外部ブラウザURL（CR-001、basic-design.md 6.5）
import { describe, expect, it } from "vitest";
import { detectInAppBrowser, externalBrowserUrl } from "@/features/speech/inAppBrowser";

const UA = {
  lineAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Line/14.20.1/IAB",
  lineIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.20.0",
  instagram:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0",
  facebook: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 [FBAN/FBIOS;FBAV/480.0]",
  androidWebView:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36",
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  safariIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  desktopChrome:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

describe("detectInAppBrowser", () => {
  it("LINE は Android・iPhone とも line と判定する（Android の WebView 印より優先）", () => {
    expect(detectInAppBrowser(UA.lineAndroid)).toBe("line");
    expect(detectInAppBrowser(UA.lineIos)).toBe("line");
  });

  it("LINE 以外のアプリ内ブラウザは other", () => {
    expect(detectInAppBrowser(UA.instagram)).toBe("other");
    expect(detectInAppBrowser(UA.facebook)).toBe("other");
    expect(detectInAppBrowser(UA.androidWebView)).toBe("other");
  });

  it("通常のブラウザは null", () => {
    expect(detectInAppBrowser(UA.chromeAndroid)).toBeNull();
    expect(detectInAppBrowser(UA.safariIos)).toBeNull();
    expect(detectInAppBrowser(UA.desktopChrome)).toBeNull();
    expect(detectInAppBrowser("")).toBeNull();
  });
});

describe("externalBrowserUrl", () => {
  it("openExternalBrowser=1 を付け、パス・既存のクエリ・ハッシュは残す", () => {
    expect(externalBrowserUrl("https://jargon-drill.vercel.app/")).toBe(
      "https://jargon-drill.vercel.app/?openExternalBrowser=1",
    );
    expect(externalBrowserUrl("https://jargon-drill.vercel.app/stories/s01?a=b#x")).toBe(
      "https://jargon-drill.vercel.app/stories/s01?a=b&openExternalBrowser=1#x",
    );
  });

  it("すでに付いていても重複させない", () => {
    expect(externalBrowserUrl("https://jargon-drill.vercel.app/?openExternalBrowser=1")).toBe(
      "https://jargon-drill.vercel.app/?openExternalBrowser=1",
    );
  });
});
