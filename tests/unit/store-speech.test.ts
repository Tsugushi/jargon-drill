import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyProgress, toggleBookmark } from "@/features/progress/review";
import { CORRUPT_KEY, createProgressStore, migrate, SERVER_SNAPSHOT, STORAGE_KEY } from "@/features/progress/store";
import { pickVoice, RATE_VALUE, speak } from "@/features/speech/speech";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe("progress store", () => {
  it("保存して読み直せる", () => {
    const s = memoryStorage();
    const store = createProgressStore(() => s);
    store.update((p) => toggleBookmark(p, "deck", "t"));
    const again = createProgressStore(() => s);
    expect(again.getSnapshot().bookmarks.deck).toEqual({ addedAt: "t" });
    expect(again.getStatus()).toBe("ok");
  });

  it("getSnapshot は変更がなければ同じ参照を返し、サーバー用は固定の空データ", () => {
    const store = createProgressStore(() => memoryStorage());
    expect(store.getSnapshot()).toBe(store.getSnapshot());
    expect(store.getServerSnapshot()).toBe(SERVER_SNAPSHOT);
  });

  it("壊れたデータは退避してから初期化する", () => {
    const s = memoryStorage({ [STORAGE_KEY]: "{not json" });
    const store = createProgressStore(() => s);
    expect(store.getSnapshot()).toEqual(emptyProgress());
    expect(s.data.get(CORRUPT_KEY)).toBe("{not json");
  });

  it("localStorage が使えなくてもメモリ上で動き、状態を unavailable にする", () => {
    const store = createProgressStore(() => {
      throw new Error("SecurityError");
    });
    store.update((p) => toggleBookmark(p, "deck", "t"));
    expect(store.getSnapshot().bookmarks.deck).toBeDefined();
    expect(store.getStatus()).toBe("unavailable");
  });

  it("書き込みに失敗しても（容量超過など）メモリ上で続行する", () => {
    const s = memoryStorage();
    s.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    const store = createProgressStore(() => s);
    store.update((p) => toggleBookmark(p, "deck", "t"));
    expect(store.getSnapshot().bookmarks.deck).toBeDefined();
    expect(store.getStatus()).toBe("unavailable");
  });

  it("変更を購読者に通知する", () => {
    const store = createProgressStore(() => memoryStorage());
    const fn = vi.fn();
    const unsub = store.subscribe(fn);
    store.update((p) => p);
    expect(fn).toHaveBeenCalledTimes(1);
    unsub();
  });

  it("migrate は不正な値を落として読み込む", () => {
    const p = migrate({
      version: 1,
      review: { a: { streak: 1, addedAt: "x" }, b: { streak: 5 } },
      bookmarks: { c: { addedAt: "y" } },
      stats: { a: { correct: 1, wrong: 2, lastAnsweredAt: "z" }, d: { correct: "x" } },
      settings: { speechRate: "slow", lastSetup: { categories: ["meeting", "nope"], importantOnly: true, count: 7 } },
    })!;
    expect(Object.keys(p.review)).toEqual(["a"]);
    expect(Object.keys(p.stats)).toEqual(["a"]);
    expect(p.settings).toEqual({ speechRate: "slow", lastSetup: { categories: ["meeting"], importantOnly: true, count: 10 } });
    expect(migrate({ version: 2 })).toBeNull();
  });

  it("migrate：lastSetup.levels（Ph2.0）は不正値を捨て、ない・すべてなら省略（＝すべて）", () => {
    const withLevels = (levels: unknown) =>
      migrate({
        version: 1,
        review: {},
        bookmarks: {},
        stats: {},
        settings: { speechRate: "normal", lastSetup: { categories: [], importantOnly: false, count: 10, levels } },
      })!.settings.lastSetup;
    expect(withLevels(["expert", "nope", "beginner"])?.levels).toEqual(["beginner", "expert"]);
    expect(withLevels(undefined)).not.toHaveProperty("levels");
    expect(withLevels("expert")).not.toHaveProperty("levels");
    expect(withLevels(["nope"])).not.toHaveProperty("levels");
    expect(withLevels(["beginner", "intermediate", "advanced", "expert"])).not.toHaveProperty("levels");
    expect(migrate("nope")).toBeNull();
  });
});

describe("speech", () => {
  const voice = (lang: string, name: string, localService = false) => ({ lang, name, localService, default: false });

  it("en-US（ローカル優先）→ en-* の順に声を選ぶ", () => {
    expect(pickVoice([voice("ja-JP", "ja"), voice("en-GB", "gb"), voice("en-US", "us1"), voice("en-US", "us2", true)])?.name).toBe("us2");
    expect(pickVoice([voice("ja-JP", "ja"), voice("en_GB", "gb")])?.name).toBe("gb");
    expect(pickVoice([voice("ja-JP", "ja")])).toBeUndefined();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("非対応ブラウザでは false を返す", () => {
    vi.stubGlobal("speechSynthesis", undefined);
    // jsdom には speechSynthesis がないため、そのままで非対応扱いになる
    expect(speak("deck", "normal")).toBe(false);
  });

  it("再生前に前の音声を止め、en-US と速度を指定して読み上げる", () => {
    const calls: string[] = [];
    const spoken: { text: string; lang: string; rate: number }[] = [];
    class FakeUtterance {
      lang = "";
      rate = 1;
      voice: unknown = null;
      onend: unknown = null;
      onerror: unknown = null;
      constructor(public text: string) {}
    }
    vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
    vi.stubGlobal("speechSynthesis", {
      cancel: () => calls.push("cancel"),
      getVoices: () => [],
      speak: (u: FakeUtterance) => {
        calls.push("speak");
        spoken.push({ text: u.text, lang: u.lang, rate: u.rate });
      },
    });
    expect(speak("circle back", "slow")).toBe(true);
    expect(calls).toEqual(["cancel", "speak"]);
    expect(spoken[0]).toEqual({ text: "circle back", lang: "en-US", rate: RATE_VALUE.slow });
  });
});
