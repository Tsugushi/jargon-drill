// Web Speech API ラッパー（docs/basic-design.md 6.5、ADR 0004）。外からは speak / stopSpeaking / isSpeechSupported だけを使う。
import type { SpeechRate } from "@/features/progress/review";

export const RATE_VALUE: Record<SpeechRate, number> = { normal: 1.0, slow: 0.7 };
const LANG = "en-US";

type VoiceLike = Pick<SpeechSynthesisVoice, "lang" | "name" | "localService" | "default">;

export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance === "function"
  );
}

/** en-US → en-* の順に声を選ぶ。なければ undefined（lang 指定のみで読み上げる） */
export function pickVoice<V extends VoiceLike>(voices: readonly V[]): V | undefined {
  const norm = (l: string) => l.replace("_", "-").toLowerCase();
  const us = voices.filter((v) => norm(v.lang) === "en-us");
  if (us.length) return us.find((v) => v.localService) ?? us[0];
  return voices.find((v) => norm(v.lang).startsWith("en"));
}

export function speak(text: string, rate: SpeechRate, hooks?: { onEnd?: () => void }): boolean {
  if (!isSpeechSupported()) return false;
  const synth = window.speechSynthesis;
  synth.cancel(); // 再生中の音声を止めてから読み上げる（連打で重ならない）
  const u = new SpeechSynthesisUtterance(text);
  u.lang = LANG;
  u.rate = RATE_VALUE[rate];
  const voice = pickVoice(synth.getVoices());
  if (voice) u.voice = voice as SpeechSynthesisVoice;
  if (hooks?.onEnd) {
    u.onend = hooks.onEnd;
    u.onerror = hooks.onEnd;
  }
  synth.speak(u);
  return true;
}

export function stopSpeaking(): void {
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}
