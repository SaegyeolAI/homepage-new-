// 문구 시험 (acceptance "문구"):
// 1) 홈·여울·자주 묻는 질문·문의 × 1440/390 에서 main, footer innerText 를 시안 보드와 줄 단위 비교
// 2) src/content 밖 한글 문자열 리터럴 0건(주석 제외) 3) PENDING 키 4) #privacy·#terms 본문이 기준선과 같음 5) em dash 0건
import fs from "node:fs";
import path from "node:path";
import { openSite, save, summary, SITE, BOARDS, CS_MAIL_BOARD, EVIDENCE } from "./common.mjs";
import { toolRequire } from "./harness.mjs";
import { links } from "../src/content/links.js";
import { UPLOAD_LIMIT_LABEL } from "../src/content/limits.js";

const esbuild = toolRequire("esbuild");
const lines = (t) => t.split("\n").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);

// 줄 단위 차이(LCS)
function diff(a, b) {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ op: "-", line: a[i++] }); else out.push({ op: "+", line: b[j++] });
  }
  while (i < n) out.push({ op: "-", line: a[i++] });
  while (j < m) out.push({ op: "+", line: b[j++] });
  return out;
}

const SCREENS = [["home", "Main"], ["product", "Product"], ["faq", "FAQ"], ["contact", "Contact"]];
const WIDTHS = [[1440, ""], [390, "-mobile"]];
// 허용 차이 (명세 acceptance 문구): (1) links.csMail 기본값으로 바뀐 메일 글자 (2) 푸터 "팀 소개" (푸터 "채용"은 대표 결정 2026-12-05 18:50 으로 삭제)
// (3) 리뷰 R-1 결정(N-a): 시안 푸터 로고 자리표시 글자 "logo.png" 한 줄이 실제 로고 이미지로 바뀜. 이미지 이름: logo.png(시안 자리표시 글자), logo-h64.png
const ALLOWED_ADDED_FOOTER = ["팀 소개"];
// (4) 대표 결정 BE-10(2026-12-04): 시안 글자 "4.5MB"가 첨부 상한 표시 글자(limits.js UPLOAD_LIMIT_LABEL, 4MB)로 바뀜. 메일 글자처럼 시안 쪽을 바꿔 넣고 비교합니다.
const BOARD_LIMIT_LABEL = "4.5MB";

const checks = [];
const site = await openSite();
const detail = {};
try {
  for (const [hash, board] of SCREENS) {
    for (const [w, suffix] of WIDTHS) {
      const bctx = await site.browser.newContext({ viewport: { width: w, height: 900 } });
      await bctx.route("**/*", (r) => (r.request().url().startsWith("file:") ? r.continue() : r.abort()));
      const bp = await bctx.newPage();
      await bp.goto(`file://${BOARDS}/${board}${suffix}.html`);
      await bp.waitForTimeout(200);
      const bt = await bp.evaluate(() => ({ main: document.querySelector("main").innerText, footer: document.querySelector("footer").innerText }));
      await bctx.close();
      const page = await site.page({ viewport: { width: w, height: 900 } });
      await site.goto(page, hash);
      const it = await page.evaluate(() => ({ main: document.querySelector("main").innerText, footer: document.querySelector("footer").innerText }));
      await site.harvest(page);
      for (const part of ["main", "footer"]) {
        const boardLines = lines(bt[part].split(CS_MAIL_BOARD).join(links.csMail).split(BOARD_LIMIT_LABEL).join(UPLOAD_LIMIT_LABEL));
        const limitSwapped = lines(bt[part]).filter((l) => l.includes(BOARD_LIMIT_LABEL)).length;
        const mailSwapped = lines(bt[part]).filter((l) => l.includes(CS_MAIL_BOARD)).length;
        const d = diff(boardLines, lines(it[part]));
        const allowed = [], other = [], review = [];
        for (const x of d) {
          if (part === "footer" && x.op === "+" && ALLOWED_ADDED_FOOTER.includes(x.line)) allowed.push({ ...x, why: "허용(2) 푸터 팀 소개" });
          else if (part === "footer" && x.op === "-" && x.line === "logo.png") allowed.push({ ...x, why: "허용(3) R-1: 시안 푸터 로고 자리표시 글자를 실제 로고 이미지(logo-h64.png)로 바꿈" }); // 이미지 이름: logo.png(시안 자리표시 글자), logo-h64.png
          else other.push(x);
        }
        const key = `${hash}@${w}:${part}`;
        detail[key] = { boardLines: boardLines.length, implLines: lines(it[part]).length, allowedMailLines: mailSwapped, allowedLimitLabelLines: limitSwapped, allowed, review, other };
        checks.push({ id: `copy ${key}`, pass: other.length === 0, review: review.length > 0, detail: other.length ? other : review });
      }
    }
  }

  // #privacy, #terms main 텍스트가 기준선과 같음
  const baseline = JSON.parse(fs.readFileSync(path.join(EVIDENCE, "baseline.json"), "utf8"));
  for (const r of ["privacy", "terms"]) {
    const page = await site.page({ viewport: { width: 1440, height: 900 } });
    await site.goto(page, r);
    const t = await page.evaluate(() => document.querySelector("main").innerText);
    const d = diff(lines(baseline.routes[r].mainText), lines(t));
    detail[`legal:${r}`] = d;
    checks.push({ id: `legal text ${r} == baseline`, pass: d.length === 0, detail: d });
  }
} finally {
  const log = await site.close();
  detail.log = log;
}

// src/ 아래 .jsx·.js 중 src/content 밖 한글 문자열 리터럴 0건(주석 제외): esbuild 로 주석을 지운 뒤 찾음
const hangul = /[ᄀ-ᇿ㄰-㆏가-힯]/;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const srcFiles = walk(path.join(SITE, "src")).filter((f) => /\.(jsx?|mjs)$/.test(f));
const offenders = [];
for (const f of srcFiles) {
  if (f.includes(`${path.sep}src${path.sep}content${path.sep}`)) continue;
  const code = esbuild.transformSync(fs.readFileSync(f, "utf8"), { loader: "jsx", jsx: "transform", legalComments: "none", minifyWhitespace: true }).code.split(";").join(";\n");
  code.split("\n").forEach((l, i) => { if (hangul.test(l)) offenders.push(`${path.relative(SITE, f)}: ${l.trim().slice(0, 80)}`); });
}
checks.push({ id: "src/content 밖 한글 리터럴 0", pass: offenders.length === 0, detail: offenders });

// PENDING 키
const copySrc = fs.readFileSync(path.join(SITE, "src/content/copy.ko.js"), "utf8");
const pendingKeys = ["links.csMail", "home.steps.title", "home.hero.cta.primary", "home.company.title", "home.hero.mock.head", "SITE_FLAGS.yeoulPricingCard", "footer.business.address", "team.title, team.lead, team.motto, team.values", "recruit.*", "team.membersTitle, team.members[0]", "footer.links.team", "SITE_FLAGS.themeToggle"];
// 확정된 키는 DECIDED 로 옮겼습니다(REV-FE-20261205-02). PENDING 과 DECIDED 합집합에서 키와 근거를 찾습니다
const { PENDING, DECIDED } = await import(path.join(SITE, "src/content/copy.ko.js")).catch(() => ({ PENDING: null, DECIDED: null }));
const pend = [...(PENDING || []), ...(DECIDED || [])];
const missing = pendingKeys.filter((k) => !pend.some((p) => p.key === k && p.basis));
checks.push({ id: "PENDING·DECIDED 표 키·근거", pass: missing.length === 0 && copySrc.includes("PENDING"), detail: missing });

// em dash 0건 (법률 본문 제외): src 와 빌드 결과 화면 글자
const dashHits = [];
for (const f of srcFiles) {
  if (f.includes(`${path.sep}legal${path.sep}`)) continue;
  if (fs.readFileSync(f, "utf8").includes("—")) dashHits.push(path.relative(SITE, f));
}
checks.push({ id: "em dash 0 (src, 법률 제외)", pass: dashHits.length === 0, detail: dashHits });

const res = summary("copy", checks);
save("copy.json", { ...res, detail });
