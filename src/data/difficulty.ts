// 難易度の定義（docs/data-model.md 2.6・Ph2.0）。IDは学習履歴やURLに使うため変更しない（basic-design.md D-11）。
export const DIFFICULTY_IDS = ["beginner", "intermediate", "advanced", "expert"] as const;

export type Difficulty = (typeof DIFFICULTY_IDS)[number];

export type DifficultyInfo = {
  id: Difficulty;
  name: string; // 表示名（Notionのセレクト名と同じ）
  targetRatio: number; // 目安の割合（V-9）
};

/** 易しい順。画面のチップや一覧の表示もこの順 */
export const DIFFICULTIES: readonly DifficultyInfo[] = [
  { id: "beginner", name: "初級", targetRatio: 0.25 },
  { id: "intermediate", name: "中級", targetRatio: 0.35 },
  { id: "advanced", name: "上級", targetRatio: 0.25 },
  { id: "expert", name: "超上級", targetRatio: 0.15 },
];

const byId = new Map(DIFFICULTIES.map((d) => [d.id, d]));
const byName = new Map(DIFFICULTIES.map((d) => [d.name, d]));

export function isDifficulty(value: string): value is Difficulty {
  return byId.has(value as Difficulty);
}

export function difficultyName(id: Difficulty): string {
  return byId.get(id)?.name ?? id;
}

export function difficultyIdFromName(name: string): Difficulty | undefined {
  return byName.get(name)?.id;
}

/** 選んだ難易度を正規化する：不正なIDを捨てて表の順に並べ、すべて（または0件）なら空配列＝すべて */
export function normalizeLevels(values: readonly unknown[]): Difficulty[] {
  const set = new Set(values.map(String));
  const levels = DIFFICULTY_IDS.filter((d) => set.has(d));
  return levels.length === DIFFICULTY_IDS.length ? [] : levels;
}
