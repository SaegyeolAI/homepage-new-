// 시험 전체 실행. 조각마다 앞에서(배경 아님) 차례로 돌리고, 결과를 증거 폴더 results/summary.json 에 모읍니다.
// 사용: node tests/run-all.mjs [조각 이름 ...]
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { SITE, EVIDENCE } from "./common.mjs";

const ALL = ["repo", "api", "preserve", "copy", "form", "responsive", "a11y", "theme", "fonts-csp", "nav", "perf"];
const pick = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const out = [];
for (const name of pick) {
  const t0 = Date.now();
  let ok = true, text = "";
  try {
    text = execFileSync("node", ["--no-warnings", `tests/${name}.spec.mjs`], { cwd: SITE, encoding: "utf8", timeout: 9 * 60 * 1000 });
  } catch (e) { ok = false; text = String(e.stdout || "") + String(e.stderr || e); }
  const sec = Math.round((Date.now() - t0) / 1000);
  const res = fs.existsSync(path.join(EVIDENCE, "results", `${name}.json`)) ? JSON.parse(fs.readFileSync(path.join(EVIDENCE, "results", `${name}.json`), "utf8")) : null;
  out.push({ name, seconds: sec, ran: ok, total: res && res.total, passed: res && res.passed });
  process.stdout.write(text);
  console.log(`  (${sec}s)`);
}
execFileSync("node", ["--no-warnings", "tests/screens.mjs"], { cwd: SITE, stdio: "ignore", timeout: 5 * 60 * 1000 });
// 조각만 다시 돌린 경우에도 앞선 결과를 남기고 이름별로 덮어씁니다(어느 조각을 다시 돌렸는지 rerun 에 기록).
const sp = path.join(EVIDENCE, "results", "summary.json");
const prev = fs.existsSync(sp) ? JSON.parse(fs.readFileSync(sp, "utf8")).runs : [];
const merged = [...prev.filter((r) => !out.some((o) => o.name === r.name)), ...out];
fs.writeFileSync(sp, JSON.stringify({ at: "local", runs: merged, lastInvocation: pick }, null, 1));
console.log(JSON.stringify(out));
