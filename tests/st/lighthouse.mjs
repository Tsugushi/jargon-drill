// ST-P01：Lighthouse（モバイル既定：シミュレートした低速4G・CPU 4倍低速化）で各ページを3回計測し、中央値を出す。
// 使い方: CHROME_PATH=<chrome.exe> node tests/st/lighthouse.mjs [baseURL]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const base = process.argv[2] ?? "https://jargon-drill.vercel.app";
const pages = ["/", "/quiz?src=all&n=10", "/review", "/terms"];
const RUNS = 3;
const chrome = process.env.CHROME_PATH;
mkdirSync("st-results/lighthouse", { recursive: true });

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const result = {};
for (const path of pages) {
  const runs = [];
  for (let i = 0; i < RUNS; i++) {
    const out = `st-results/lighthouse/${path.replace(/[^a-z0-9]+/gi, "_") || "root"}-${i}.json`;
    // シェルを介さずに Lighthouse の CLI を Node で直接実行する（Windows で引数の空白が分割されないように）
    execFileSync(
      process.execPath,
      ["node_modules/lighthouse/cli/index.js", base + path, "--only-categories=performance", "--output=json", `--output-path=${out}`, "--quiet",
        "--chrome-flags=--headless=new --no-sandbox", ...(chrome ? [`--chrome-path=${chrome}`] : [])],
      { stdio: "inherit" },
    );
    const lhr = JSON.parse(readFileSync(out, "utf8"));
    const a = lhr.audits;
    runs.push({
      score: Math.round(lhr.categories.performance.score * 100),
      fcp: a["first-contentful-paint"].numericValue,
      lcp: a["largest-contentful-paint"].numericValue,
      tbt: a["total-blocking-time"].numericValue,
      cls: a["cumulative-layout-shift"].numericValue,
      bytes: a["total-byte-weight"].numericValue,
    });
  }
  result[path] = Object.fromEntries(
    Object.keys(runs[0]).map((k) => [k, k === "cls" ? +median(runs.map((r) => r[k])).toFixed(3) : Math.round(median(runs.map((r) => r[k])))]),
  );
  console.log(path, JSON.stringify(result[path]));
}
writeFileSync("st-results/lighthouse/summary.json", JSON.stringify({ base, measuredAt: new Date().toISOString(), result }, null, 2));
