// ST-P01：Lighthouse の計測結果（st-results/lighthouse/*.json）を集計して中央値を出す。
//
// 計測（モバイル既定：シミュレートした低速4G・CPU 4倍低速化、各ページ3回）はシェルから実行する。
// Node の子プロセスから起動すると、この開発環境のサンドボックスで Chrome が起動できないため（spawn UNKNOWN）。
//
//   for p in "/" "/quiz?src=all&n=10" "/review" "/terms"; do
//     name=$(echo "$p" | sed 's/[^a-zA-Z0-9]\+/_/g')
//     for i in 0 1 2; do
//       node node_modules/lighthouse/cli/index.js "https://jargon-drill.vercel.app$p" --only-categories=performance \
//         --output=json --output-path="st-results/lighthouse/${name}-$i.json" --quiet \
//         "--chrome-flags=--headless=new --no-sandbox" --chrome-path="<chrome.exe>"
//     done
//   done
//   node tests/st/lighthouse.mjs
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const DIR = "st-results/lighthouse";
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const groups = {};
for (const f of readdirSync(DIR).filter((f) => /-\d+\.json$/.test(f))) {
  const lhr = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8"));
  const page = new URL(lhr.finalDisplayedUrl ?? lhr.finalUrl).pathname + new URL(lhr.finalDisplayedUrl ?? lhr.finalUrl).search;
  const a = lhr.audits;
  (groups[page] ??= []).push({
    score: Math.round(lhr.categories.performance.score * 100),
    fcp: a["first-contentful-paint"].numericValue,
    lcp: a["largest-contentful-paint"].numericValue,
    tbt: a["total-blocking-time"].numericValue,
    cls: a["cumulative-layout-shift"].numericValue,
    kb: a["total-byte-weight"].numericValue / 1024,
    throttling: `${lhr.configSettings.formFactor} rtt=${lhr.configSettings.throttling.rttMs}ms down=${Math.round(lhr.configSettings.throttling.throughputKbps)}kbps cpu×${lhr.configSettings.throttling.cpuSlowdownMultiplier}`,
  });
}
const result = {};
for (const [page, runs] of Object.entries(groups)) {
  result[page] = {
    runs: runs.length,
    score: median(runs.map((r) => r.score)),
    fcpMs: Math.round(median(runs.map((r) => r.fcp))),
    lcpMs: Math.round(median(runs.map((r) => r.lcp))),
    tbtMs: Math.round(median(runs.map((r) => r.tbt))),
    cls: +median(runs.map((r) => r.cls)).toFixed(3),
    totalKB: Math.round(median(runs.map((r) => r.kb))),
    conditions: runs[0].throttling,
  };
  console.log(page, JSON.stringify(result[page]));
}
writeFileSync(`${DIR}/summary.json`, JSON.stringify({ measuredAt: new Date().toISOString(), result }, null, 2));
