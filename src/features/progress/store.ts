// 学習履歴の保存（docs/basic-design.md 6.4、data-model.md 4章）。
// localStorage の1キーに保存。使えない・壊れている場合もアプリは動き続ける。
import { CATEGORY_IDS } from "@/data/categories";
import { normalizeLevels } from "@/data/difficulty";
import { QUESTION_COUNTS } from "@/features/quiz/setup";
import { emptyProgress, type Progress } from "./review";

export const STORAGE_KEY = "jargon-drill:progress";
export const CORRUPT_KEY = "jargon-drill:progress:corrupt";

export type StorageStatus = "ok" | "unavailable";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** 保存データを読み、最新形式に変換する。読めない場合は null */
export function migrate(raw: unknown): Progress | null {
  if (!isObj(raw) || raw.version !== 1) return null;
  if (!isObj(raw.review) || !isObj(raw.bookmarks) || !isObj(raw.stats) || !isObj(raw.settings)) return null;
  const base = emptyProgress();

  const review: Progress["review"] = {};
  for (const [id, v] of Object.entries(raw.review)) {
    if (isObj(v) && (v.streak === 0 || v.streak === 1)) {
      review[id] = { streak: v.streak, addedAt: String(v.addedAt ?? "") };
    }
  }
  const bookmarks: Progress["bookmarks"] = {};
  for (const [id, v] of Object.entries(raw.bookmarks)) {
    if (isObj(v)) bookmarks[id] = { addedAt: String(v.addedAt ?? "") };
  }
  const stats: Progress["stats"] = {};
  for (const [id, v] of Object.entries(raw.stats)) {
    if (isObj(v) && typeof v.correct === "number" && typeof v.wrong === "number") {
      stats[id] = { correct: v.correct, wrong: v.wrong, lastAnsweredAt: String(v.lastAnsweredAt ?? "") };
    }
  }
  const s = raw.settings;
  const settings: Progress["settings"] = {
    speechRate: s.speechRate === "slow" ? "slow" : base.settings.speechRate,
  };
  if (isObj(s.lastSetup)) {
    const ls = s.lastSetup;
    const count = (QUESTION_COUNTS as readonly number[]).includes(Number(ls.count)) ? Number(ls.count) : 10;
    settings.lastSetup = {
      categories: Array.isArray(ls.categories)
        ? ls.categories.filter((c): c is (typeof CATEGORY_IDS)[number] =>
            (CATEGORY_IDS as readonly string[]).includes(String(c)),
          )
        : [],
      importantOnly: ls.importantOnly === true,
      count: count as 5 | 10 | 20,
    };
    // Ph2.0：ない・不正な値はすべての難易度（version は 1 のまま）
    const levels = Array.isArray(ls.levels) ? normalizeLevels(ls.levels) : [];
    if (levels.length) settings.lastSetup.levels = levels;
  }
  return { version: 1, review, bookmarks, stats, settings };
}

export type ProgressStore = {
  getSnapshot(): Progress;
  getServerSnapshot(): Progress;
  subscribe(listener: () => void): () => void;
  update(fn: (p: Progress) => Progress): void;
  getStatus(): StorageStatus;
};

/** SSR・静的生成時は「履歴なし」として描画する（参照を固定して useSyncExternalStore に渡す） */
export const SERVER_SNAPSHOT: Progress = Object.freeze(emptyProgress()) as Progress;

export function createProgressStore(getStorage: () => StorageLike | null): ProgressStore {
  let state: Progress | null = null;
  let status: StorageStatus = "ok";
  const listeners = new Set<() => void>();

  const storage = (): StorageLike | null => {
    try {
      return getStorage();
    } catch {
      return null;
    }
  };

  const load = (): Progress => {
    const s = storage();
    if (!s) {
      status = "unavailable";
      return emptyProgress();
    }
    let raw: string | null;
    try {
      raw = s.getItem(STORAGE_KEY);
    } catch {
      status = "unavailable";
      return emptyProgress();
    }
    if (raw === null) return emptyProgress();
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = undefined;
    }
    const p = migrate(parsed);
    if (p) return p;
    try {
      s.setItem(CORRUPT_KEY, raw);
    } catch {
      /* 退避できなくても続行 */
    }
    return emptyProgress();
  };

  const persist = (p: Progress) => {
    const s = storage();
    if (!s) {
      status = "unavailable";
      return;
    }
    try {
      s.setItem(STORAGE_KEY, JSON.stringify(p));
    } catch {
      status = "unavailable"; // 容量超過など。メモリ上の状態で続行する
    }
  };

  const notify = () => listeners.forEach((l) => l());

  const onStorage = (e: StorageEvent) => {
    // key === null は他タブでの localStorage.clear()
    if (e.key !== null && e.key !== STORAGE_KEY) return;
    state = load();
    notify();
  };

  const getSnapshot = (): Progress => {
    if (state === null) state = load();
    return state;
  };

  return {
    getSnapshot,
    getServerSnapshot() {
      return SERVER_SNAPSHOT;
    },
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1 && typeof window !== "undefined") window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && typeof window !== "undefined") window.removeEventListener("storage", onStorage);
      };
    },
    update(fn) {
      const next = fn(getSnapshot());
      state = next;
      persist(next);
      notify();
    },
    getStatus() {
      getSnapshot();
      return status;
    },
  };
}

/** アプリで使う既定のストア */
export const progressStore = createProgressStore(() =>
  typeof window === "undefined" ? null : window.localStorage,
);
