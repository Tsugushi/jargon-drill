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

  // アイコンだけのボタンは 44×44px 以上（visual-design.md 5章）。sm は余白の少ない場所向けにアイコンだけ小さくする
  const icon = size === "sm" ? 16 : 18;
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
      className={`press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary shadow-[0_3px_0_var(--primary-strong)] disabled:cursor-not-allowed disabled:opacity-40 ${playing ? "ring-2 ring-[var(--focus)] ring-offset-2" : ""}`}
    >
      {/* 絵文字は端末の書体を探す処理で初回の描画が止まることがあるため SVG にする（#11 と同じ理由） */}
      <svg aria-hidden="true" width={icon} height={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 5L6 9H3v6h3l5 4z" />
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        <path d="M18.5 5.5a9 9 0 0 1 0 13" />
      </svg>
    </button>
  );
}

export function RateToggle() {
  const { progress, setRate } = useProgress();
  const rate = progress.settings.speechRate;
  return (
    <div role="group" aria-label="読み上げ速度" className="inline-flex rounded-full border-2 border-line bg-surface p-0.5 text-sm">
      {(["normal", "slow"] as const).map((r) => (
        <button
          key={r}
          type="button"
          aria-pressed={rate === r}
          onClick={() => setRate(r)}
          className={`rounded-full px-3 py-1 ${rate === r ? "bg-primary font-bold text-on-primary" : "text-muted"}`}
        >
          {r === "normal" ? "通常" : "ゆっくり"}
        </button>
      ))}
    </div>
  );
}
