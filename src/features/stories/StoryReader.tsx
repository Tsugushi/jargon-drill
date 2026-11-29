"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { StoryTermInfo } from "@/data/stories";
import type { StoryBlock, StoryInline } from "@/data/types";
import { SpeakButton } from "@/features/speech/SpeakButton";

type Props = {
  storyId: string;
  body: StoryBlock[];
  punchline: StoryBlock[];
  terms: StoryTermInfo[];
};

/**
 * S-8 の本文（features/stories.md 2章）。段落の中の用語を押すと、その段落の直後に意味のパネルを開く。
 * 別の話に移ったとき・別の画面から戻ったときは閉じた状態に戻す（Activity で状態が残るため、bfcacheId と話のIDを key にする）
 */
export function StoryReader(props: Props) {
  const { bfcacheId } = useRouter();
  return <Reader key={`${bfcacheId}:${props.storyId}`} {...props} />;
}

const plain = (inlines: StoryInline[]) => inlines.map((i) => i.text).join("");

function Reader({ body, punchline, terms }: Props) {
  const termById = new Map(terms.map((t) => [t.id, t]));
  // 開いている用語のボタン（「場所:段落の番号:用語ID」）。同時に1つだけ
  const [open, setOpen] = useState<string | null>(null);
  const triggers = useRef(new Map<string, HTMLButtonElement>());

  // Esc で閉じて、用語のボタンにフォーカスを戻す
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      triggers.current.get(open)?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const renderInlines = (inlines: StoryInline[], blockKey: string): ReactNode =>
    inlines.map((inl, i) => {
      if (inl.kind === "text") return <span key={i}>{inl.text}</span>;
      const key = `${blockKey}:${inl.termId}`;
      const expanded = open === key;
      return (
        <button
          key={i}
          ref={(el) => {
            if (el) triggers.current.set(key, el);
          }}
          type="button"
          lang="en"
          aria-expanded={expanded}
          aria-controls={`panel-${key}`}
          onClick={() => setOpen(expanded ? null : key)}
          className={`mx-0.5 rounded-md px-1.5 font-bold ${expanded ? "bg-primary text-on-primary" : "bg-surface-tint text-on-tint hover:bg-line"}`}
        >
          {inl.text}
        </button>
      );
    });

  const renderPanel = (blockKey: string) => {
    const openTerm = open?.startsWith(`${blockKey}:`)
      ? termById.get(open.slice(blockKey.length + 1))
      : undefined;
    if (!openTerm) return null;
    return (
      <div
        id={`panel-${open}`}
        role="region"
        aria-label={`${openTerm.term}の意味`}
        className="space-y-1.5 rounded-2xl border-2 border-primary bg-surface p-3.5 text-ink shadow-[0_4px_0_var(--primary)]"
      >
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold" lang="en">
            {openTerm.term}
          </span>
          <SpeakButton text={openTerm.term} label={openTerm.term} size="sm" />
          <span className="flex-1" />
          <Link
            href={`/terms#${openTerm.id}`}
            prefetch={false}
            className="text-sm font-bold text-on-tint underline underline-offset-2"
          >
            用語一覧で見る
          </Link>
        </div>
        <p className="text-sm leading-relaxed">{openTerm.meaningJa}</p>
      </div>
    );
  };

  const renderBlocks = (blocks: StoryBlock[], place: string) =>
    blocks.map((b, i) => {
      const blockKey = `${place}:${i}`;
      if (b.kind === "line") {
        return (
          <div key={blockKey} className="space-y-3">
            <div className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft font-bold text-on-accent-soft"
              >
                {b.speaker.slice(0, 1)}
              </span>
              <div className="min-w-0 flex-1 space-y-1 rounded-[4px_16px_16px_16px] border-2 border-line bg-surface p-3">
                <p className="text-xs font-bold text-muted">{b.speaker}</p>
                <div className="flex items-start gap-2">
                  <p lang="en" className="flex-1 leading-[1.8] font-medium">
                    {renderInlines(b.en, blockKey)}
                  </p>
                  <SpeakButton
                    text={plain(b.en)}
                    label={`${b.speaker}の台詞`}
                    size="sm"
                  />
                </div>
                <p className="text-sm text-muted">{b.ja}</p>
              </div>
            </div>
            {renderPanel(blockKey)}
          </div>
        );
      }
      return (
        <div key={blockKey} className="space-y-3">
          <p className="leading-[1.9]">{renderInlines(b.inlines, blockKey)}</p>
          {renderPanel(blockKey)}
        </div>
      );
    });

  return (
    <div className="space-y-5">
      <div className="space-y-4 text-base">{renderBlocks(body, "body")}</div>

      <section
        aria-label="オチ"
        className="space-y-3 rounded-2xl bg-accent-soft p-4 text-on-accent-soft"
      >
        <h2 className="text-xs font-bold">オチ</h2>
        <div className="space-y-4 text-base text-ink">
          {renderBlocks(punchline, "punchline")}
        </div>
      </section>

      <section
        aria-labelledby="story-terms"
        className="space-y-2 rounded-2xl border-2 border-line bg-surface px-4 pt-3 pb-1"
      >
        <h2 id="story-terms" className="text-[13px] font-bold text-muted">
          この話に出てきた表現
        </h2>
        <ul>
          {terms.map((t) => (
            <li
              key={t.id}
              className="flex items-center gap-2 border-b-2 border-line py-2.5 last:border-b-0"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-bold" lang="en">
                  {t.term}
                </span>
                <span className="block text-sm text-muted">{t.meaningJa}</span>
              </span>
              <SpeakButton text={t.term} label={t.term} size="sm" />
              <Link
                href={`/terms#${t.id}`}
                prefetch={false}
                aria-label={`${t.term}を用語一覧で見る`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-tint hover:bg-surface-tint"
              >
                <svg
                  aria-hidden="true"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
