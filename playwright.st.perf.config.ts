// ST の R-1 応答時間の計測（@perf）。他のテストと並行させないよう直列で実行する。
import { defineConfig } from "@playwright/test";
import base from "./playwright.st.config";

export default defineConfig({
  ...base,
  grep: /@perf/,
  grepInvert: undefined,
  workers: 1,
  // プロジェクト単位の grep（iPhone SE の @core など）を外し、@perf だけを実行する
  projects: base.projects?.map((p) => ({ ...p, grep: undefined })),
  reporter: [["list"], ["json", { outputFile: "st-results/perf.json" }]],
});
