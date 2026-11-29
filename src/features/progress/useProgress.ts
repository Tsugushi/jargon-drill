"use client";

import { useCallback, useSyncExternalStore } from "react";
import { getTerm } from "@/data";
import {
  existingIds,
  recordAnswer,
  setLastSetup,
  setSpeechRate,
  toggleBookmark,
  type Progress,
  type SpeechRate,
} from "./review";
import { progressStore, SERVER_SNAPSHOT } from "./store";

const isKnown = (id: string) => Boolean(getTerm(id));
const nowIso = () => new Date().toISOString();

export function useProgress() {
  const progress = useSyncExternalStore(
    progressStore.subscribe,
    progressStore.getSnapshot,
    progressStore.getServerSnapshot,
  );
  const hydrated = progress !== SERVER_SNAPSHOT;

  const answer = useCallback((termId: string, correct: boolean) => {
    let change: ReturnType<typeof recordAnswer>["change"] = "none";
    progressStore.update((p) => {
      const r = recordAnswer(p, termId, correct, nowIso());
      change = r.change;
      return r.progress;
    });
    return change;
  }, []);

  const bookmark = useCallback((termId: string) => {
    progressStore.update((p) => toggleBookmark(p, termId, nowIso()));
  }, []);

  const setRate = useCallback((rate: SpeechRate) => {
    progressStore.update((p) => setSpeechRate(p, rate));
  }, []);

  const saveSetup = useCallback((s: NonNullable<Progress["settings"]["lastSetup"]>) => {
    progressStore.update((p) => setLastSetup(p, s));
  }, []);

  return {
    progress,
    hydrated,
    storageStatus: hydrated ? progressStore.getStatus() : "ok",
    reviewIds: existingIds(progress.review, isKnown),
    bookmarkIds: existingIds(progress.bookmarks, isKnown),
    answer,
    bookmark,
    setRate,
    saveSetup,
  };
}
