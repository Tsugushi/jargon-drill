// ST の R-1 応答時間の計測（@perf）。他のテストと並行させないよう直列で実行する。
import { defineConfig } from "@playwright/test";
import base from "./playwright.st.config";

export default defineConfig({
  ...base,
  grep: /@perf/,
  grepInvert: undefined,
  workers: 1,
  reporter: [["list"], ["json", { outputFile: "st-results/perf.json" }]],
});
