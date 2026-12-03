// 用語データの検証（docs/data-model.md 2.3 の V-1〜V-10）。
// 同期スクリプトとユニットテストからのみ使う（zod はアプリの実行時バンドルに含めない）。
import { z } from "zod";
import { CATEGORY_IDS } from "./categories";
import { DIFFICULTIES, DIFFICULTY_IDS } from "./difficulty";
import { buildExclusionMap, type ExclusionPair } from "./exclusions";
import type { Term, TermsFile } from "./types";

const nonEmpty = z.string().trim().min(1);

const termSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "V-2: id は小文字英数字とハイフンのみ"),
  term: nonEmpty,
  meaningJa: nonEmpty,
  generalMeaningJa: nonEmpty.optional(),
  nuanceJa: nonEmpty,
  exampleEn: nonEmpty,
  exampleJa: nonEmpty,
  category: z.enum(CATEGORY_IDS),
  important: z.boolean(),
  // V-8（Ph2.0）。移行期間は省略可（V-10）。公開後の後片付けPRで必須にする（V-1）
  difficulty: z.enum(DIFFICULTY_IDS, { error: "V-8: 難易度が不正です" }).optional(),
  regionalNoteJa: nonEmpty.optional(),
  related: z.array(nonEmpty).optional(),
  distractorExclusions: z.array(z.string()).optional(),
});

const fileSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: z.string(),
  terms: z.array(termSchema),
});

export type ValidationResult = { errors: string[]; warnings: string[] };

/**
 * V-1〜V-10。synonymPairs を渡すと、類義語グループの組も誤答除外に含めて V-7 を確認する（SY-7）
 */
export function validateTerms(terms: readonly Term[], synonymPairs: readonly ExclusionPair[] = []): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // V-1, V-2（形式）
  terms.forEach((t, i) => {
    const r = termSchema.safeParse(t);
    if (!r.success) {
      for (const issue of r.error.issues) {
        errors.push(`V-1/V-2 [${t?.id ?? i}] ${issue.path.join(".")}: ${issue.message}`);
      }
    }
  });

  // V-2（重複）
  const ids = new Set<string>();
  for (const t of terms) {
    if (ids.has(t.id)) errors.push(`V-2 [${t.id}] id が重複しています`);
    ids.add(t.id);
  }

  // V-3
  for (const t of terms) {
    if (t.category === "business-usage" && !t.generalMeaningJa?.trim()) {
      errors.push(`V-3 [${t.id}] カテゴリ8は一般的な意味が必須です`);
    }
  }

  // V-4
  for (const t of terms) {
    for (const ex of t.distractorExclusions ?? []) {
      if (ex === t.id) errors.push(`V-4 [${t.id}] 誤答除外に自分自身が含まれています`);
      else if (!ids.has(ex)) errors.push(`V-4 [${t.id}] 誤答除外の ${ex} が存在しません`);
    }
  }

  // V-5
  if (terms.length < 4) errors.push(`V-5 用語が ${terms.length} 語しかありません（4語以上必要）`);
  for (const cat of CATEGORY_IDS) {
    const n = terms.filter((t) => t.category === cat).length;
    if (n > 0 && n < 4) warnings.push(`V-5 カテゴリ ${cat} が ${n} 語です（4語未満は他カテゴリから誤答を補います）`);
  }

  // V-6
  const seen = new Map<string, Term>();
  for (const t of terms) {
    const prev = seen.get(t.meaningJa);
    if (prev) {
      const msg = `V-6 [${t.id}] 意味が [${prev.id}] と同じです: ${t.meaningJa}`;
      if (prev.category === t.category) errors.push(msg);
      else warnings.push(msg);
    } else {
      seen.set(t.meaningJa, t);
    }
  }

  // V-7
  const exclusion = buildExclusionMap(terms, synonymPairs);
  for (const t of terms) {
    const excluded = exclusion.get(t.id) ?? new Set<string>();
    const candidates = terms.filter(
      (o) => o.id !== t.id && !excluded.has(o.id) && o.meaningJa !== t.meaningJa,
    ).length;
    if (candidates < 3) errors.push(`V-7 [${t.id}] 誤答の候補が ${candidates} 件しかありません（3件以上必要）`);
  }

  // V-10（移行期間）：難易度は全用語にあるか、全用語にないか
  const withLevel = terms.filter((t) => t.difficulty !== undefined).length;
  if (withLevel > 0 && withLevel < terms.length) {
    const missing = terms.filter((t) => t.difficulty === undefined).map((t) => t.id);
    errors.push(
      `V-10 難易度が一部の用語にしかありません（${withLevel}/${terms.length}語）。未設定: ${missing.slice(0, 10).join(", ")}${missing.length > 10 ? " ほか" : ""}`,
    );
  }

  // V-9（警告）：全用語に難易度があるときだけ確認する
  if (terms.length > 0 && withLevel === terms.length) {
    if (terms.length !== TARGET_TERM_COUNT) warnings.push(`V-9 用語が ${terms.length} 語です（目標 ${TARGET_TERM_COUNT} 語）`);
    for (const d of DIFFICULTIES) {
      const ratio = terms.filter((t) => t.difficulty === d.id).length / terms.length;
      if (Math.abs(ratio - d.targetRatio) * 100 >= 10) {
        warnings.push(
          `V-9 難易度「${d.name}」の割合が ${(ratio * 100).toFixed(1)}% です（目安 ${d.targetRatio * 100}%。10ポイント以上のずれ）`,
        );
      }
    }
  }

  return { errors, warnings };
}

/** Ph2.0 の収録語数（V-9） */
export const TARGET_TERM_COUNT = 500;

export function validateTermsFile(
  data: unknown,
  synonymPairs: readonly ExclusionPair[] = [],
): ValidationResult & { file?: TermsFile } {
  const r = fileSchema.safeParse(data);
  if (!r.success) {
    return {
      errors: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
      warnings: [],
    };
  }
  const file = r.data as TermsFile;
  return { ...validateTerms(file.terms, synonymPairs), file };
}
