// 시험 공통: 서버·브라우저 열기, 결과 저장 위치
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startServer } from "./serve.mjs";
import { launch, newContext, collectCsp } from "./harness.mjs";

export const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const EVIDENCE = process.env.EVIDENCE_DIR || "/home/claude/homepage-work/fe-evidence-HP-FE-02";
// 467db06 기준선 사이트 사본(tests/baseline-build.mjs 로 만듦). 작업 번호와 관계없는 고정 기준이라 HP-FE-01 증거 폴더에 둡니다. 환경 변수로 덮을 수 있습니다
export const BASELINE_SITE = process.env.BASELINE_SITE || "/home/claude/homepage-work/fe-evidence-HP-FE-01/baseline-site";
export const BOARDS = process.env.BOARDS_DIR || "/mnt/user-data/outputs/homepage-v2-draft";
export const CS_MAIL_BOARD = "contactsaegyeol@saegyeol.ai.kr";
// 여울 실제 화면 원본 폴더(HP-FE-03 4.6, repo.spec R-IMG-2). 경로가 없으면 R-IMG-2 는 실패로 셉니다
export const REAL_SCREENS = process.env.REAL_SCREENS_DIR || "/home/claude/homepage-work/real-screens";
// 처리방침·약관 예정 배포일(HP-FE-04 K-1, 5장). 시행일은 이 날 + 7일입니다. 배포 직전에 그날 날짜로 덮어 copy.spec C-L5 를 돌립니다
export const LEGAL_PUBLISH_DATE = process.env.LEGAL_PUBLISH_DATE || "2026-12-07";

export async function openSite() {
  const srv = await startServer({ root: path.join(SITE, "public"), vercel: path.join(SITE, "vercel.json") });
  const browser = await launch();
  const all = { external: [], console: [], pageErrors: [], csp: [] };
  const ctxs = [];
  return {
    origin: srv.origin,
    browser,
    async context(opts = {}) {
      const { ctx, log } = await newContext(browser, srv.origin, opts);
      ctxs.push({ ctx, log });
      return ctx;
    },
    async page(opts = {}) {
      const ctx = await this.context(opts);
      return ctx.newPage();
    },
    async goto(page, hash) {
      await page.goto("about:blank");
      await page.goto(`${srv.origin}/${hash ? "#" + hash : ""}`);
      await page.waitForSelector("#main", { timeout: 10000 });
      await page.waitForTimeout(250);
    },
    async harvest(page) { all.csp.push(...(await collectCsp(page))); },
    async close() {
      for (const { ctx, log } of ctxs) {
        all.external.push(...log.external); all.console.push(...log.console); all.pageErrors.push(...log.pageErrors);
        await ctx.close().catch(() => {});
      }
      await browser.close();
      await srv.close();
      return all;
    },
  };
}

export function save(name, data) {
  fs.mkdirSync(path.join(EVIDENCE, "results"), { recursive: true });
  const p = path.join(EVIDENCE, "results", name);
  fs.writeFileSync(p, JSON.stringify(data, null, 1));
  return p;
}

export function summary(name, checks) {
  const failed = checks.filter((c) => !c.pass);
  console.log(`${name}: ${checks.length - failed.length}/${checks.length} pass`);
  for (const f of failed) console.log("  FAIL", f.id, JSON.stringify(f.detail ?? "").slice(0, 400));
  for (const r of checks.filter((c) => c.pass && c.review)) console.log("  REVIEW", r.id, JSON.stringify(r.detail ?? "").slice(0, 200));
  return { name, total: checks.length, passed: checks.length - failed.length, checks };
}
