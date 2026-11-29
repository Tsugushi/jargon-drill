// ST（システムテスト）用の Playwright 設定（docs/st-plan.md）。
// 既定で本番URLに対して実行する。ローカルで試すときは ST_BASE_URL=http://localhost:3100 を指定する。
import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.ST_BASE_URL ?? "https://jargon-drill.vercel.app";

export default defineConfig({
  testDir: "./tests/st",
  fullyParallel: true,
  retries: 1,
  workers: 4,
  timeout: 60_000,
  reporter: [["list"], ["json", { outputFile: process.argv.includes("@perf") && !process.argv.includes("--grep-invert") ? "st-results/perf.json" : "st-results/results.json" }]],
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    // 主対象：全ケース
    { name: "chromium-mobile", use: { ...devices["Pixel 7"] } },
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit-iphone15", use: { ...devices["iPhone 15"] } },
    // 補助：主要フロー（@core）のみ
    { name: "webkit-iphone-se", use: { ...devices["iPhone SE"] }, grep: /@core/ },
    // Firefox はこの実行環境（サンドボックス）では起動できないため、ST_FIREFOX=1 のときだけ実行する
    ...(process.env.ST_FIREFOX ? [{ name: "firefox-desktop", use: { ...devices["Desktop Firefox"] }, grep: /@core/ }] : []),
  ],
});
