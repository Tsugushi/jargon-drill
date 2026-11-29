"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useProgress } from "@/features/progress/useProgress";
import { isSpeechSupported, speak, stopSpeaking } from "./speech";

const noopSubscribe = () => () => {};

export function SpeakButton({ text, label, size = "md" }: { text: string; label: string; size?: "sm" | "md" }) {
  const supported = useSyncExternalStore(noopSubscribe, isSpeechSupported, () => true);
  const { progress } = useProgress();
  const [playing, setPlaying] = useState(false);

  // このボタンで再生を始めたか。音声エンジンには、ユーザーが再生を押すまで触れない
  // （Chromium では speechSynthesis への最初のアクセスで音声エンジンの初期化が走り、
  //   約0.5秒画面が止まる。マウント時や後片付けで触ると、最初の回答や「次へ」で固まる：ST-R02）
  // ※ A を再生した後に B を再生し、A が先に画面から消えると B の再生も止まる。
  //   読み上げは常に1つ（再生のたびに前を止める）で、画面を離れたら止める目的に合うため許容する
  const startedRef = useRef(false);

  // 画面を離れたら（ページ移動で非表示になったときも）読み上げを止める。
  // Cache Components ではページが破棄されず <Activity> で隠されるため、後片付けで止める必要がある
  useLayoutEffect(() => {
    return () => {
      if (startedRef.current && isSpeechSupported() && window.speechSynthesis.speaking) stopSpeaking();
      startedRef.current = false;
      setPlaying(false);
    };
  }, []);

  const dim = size === "sm" ? "h-9 w-9 text-base" : "h-11 w-11 text-lg";
  return (
    <button
      type="button"
      onClick={() => {
        if (speak(text, progress.settings.speechRate, { onEnd: () => setPlaying(false) })) {
          startedRef.current = true;
          setPlaying(true);
        }
      }}
      disabled={!supported}
      aria-label={supported ? `${label}を再生` : "このブラウザは音声読み上げに対応していません"}
      title={supported ? `${label}を再生` : "このブラウザは音声読み上げに対応していません"}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-zinc-300 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 ${dim} ${playing ? "ring-2 ring-sky-500" : ""}`}
    >
      <span aria-hidden="true">🔊</span>
    </button>
  );
}

export function RateToggle() {
  const { progress, setRate } = useProgress();
  const rate = progress.settings.speechRate;
  return (
    <div role="group" aria-label="読み上げ速度" className="inline-flex rounded-full border border-zinc-300 p-0.5 text-sm dark:border-zinc-700">
      {(["normal", "slow"] as const).map((r) => (
        <button
          key={r}
          type="button"
          aria-pressed={rate === r}
          onClick={() => setRate(r)}
          className={`rounded-full px-3 py-1 ${rate === r ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "text-zinc-600 dark:text-zinc-300"}`}
        >
          {r === "normal" ? "通常" : "ゆっくり"}
        </button>
      ))}
    </div>
  );
}
