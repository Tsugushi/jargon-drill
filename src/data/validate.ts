// 用語データの検証（docs/data-model.md 2.3 の V-1〜V-7）。
// 同期スクリプトとユニットテストからのみ使う（zod はアプリの実行時バンドルに含めない）。
import { z } from "zod";
import { CATEGORY_IDS } from "./categories";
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

/** 誤答除外を双方向に展開したマップ（id → 除外する id の集合） */
export function buildExclusionMap(terms: readonly Term[]): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  const add = (a: string, b: string) => {
    if (!map.has(a)) map.set(a, new Set());
    map.get(a)!.add(b);
  };
  for (const t of terms) {
    for (const other of t.distractorExclusions ?? []) {
      add(t.id, other);
      add(other, t.id);
    }
  }
  return map;
}

export function validateTerms(terms: readonly Term[]): ValidationResult {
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
  const exclusion = buildExclusionMap(terms);
  for (const t of terms) {
    const excluded = exclusion.get(t.id) ?? new Set<string>();
    const candidates = terms.filter(
      (o) => o.id !== t.id && !excluded.has(o.id) && o.meaningJa !== t.meaningJa,
    ).length;
    if (candidates < 3) errors.push(`V-7 [${t.id}] 誤答の候補が ${candidates} 件しかありません（3件以上必要）`);
  }

  return { errors, warnings };
}

export function validateTermsFile(data: unknown): ValidationResult & { file?: TermsFile } {
  const r = fileSchema.safeParse(data);
  if (!r.success) {
    return {
      errors: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
      warnings: [],
    };
  }
  const file = r.data as TermsFile;
  return { ...validateTerms(file.terms), file };
}
