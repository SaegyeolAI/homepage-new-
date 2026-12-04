// 보존 목록 시험 (acceptance "보존"): baseline.json(467db06)과 구현본을 같은 추출기(tests/preserve.mjs)로 뽑아 P-id 별로 비교합니다.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { extract } from "./preserve.mjs";
import { save, summary, SITE, EVIDENCE } from "./common.mjs";
import { links } from "../src/content/links.js";

const base = JSON.parse(fs.readFileSync(path.join(EVIDENCE, "baseline.json"), "utf8"));
const impl = await extract({ target: "v2", root: path.join(SITE, "public"), vercel: path.join(SITE, "vercel.json") });
fs.writeFileSync(path.join(EVIDENCE, "results", "preserve-v2.json"), JSON.stringify(impl, null, 1));

const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const req = (r) => (r ? { method: r.method, path: r.path, contentType: r.contentType, fields: r.fields.map((f) => f.name), file: r.fields.some((f) => f.file) } : null);
const stripQuery = (u) => u.split("?")[0];
const ext = (data, host) => data.links.filter((l) => l.href.includes(host));
const checks = [];
const add = (id, pass, baseline, implementation, note = "") => checks.push({ id, pass, detail: { baseline, implementation, note } });

// P-01
add("P-01 문의 제출(파일 없음) 요청 모양", eq(req(base.contactNoFile), req(impl.contactNoFile)), req(base.contactNoFile), req(impl.contactNoFile));
add("P-01 문의 제출(파일 있음) 요청 모양", eq(req(base.contactWithFile), req(impl.contactWithFile)), req(base.contactWithFile), req(impl.contactWithFile));
// P-02
add("P-02 60초 안 재제출 0건, 키 기록, 61초 뒤 1건", eq(base.cooldown, impl.cooldown) && impl.cooldown.secondWithin60s === 0 && impl.cooldown.after61s === 1, base.cooldown, impl.cooldown);
// P-03
add("P-03 accept 글자 같음", base.contactAccept === impl.contactAccept && base.recruitAccept === impl.recruitAccept, [base.contactAccept, base.recruitAccept], [impl.contactAccept, impl.recruitAccept]);
// 대표 결정으로 바뀐 보존 항목(BE-10, 2026-12-04): 기준선은 4.5MB 경계, 구현본 기대값은 4MB 경계. 기준선 값은 기록만 하고 구현본을 4MB 기대값과 비교합니다.
const FOUR_MB = 4 * 1024 * 1024;
const uploadExpect = { overLimitFileRequests: 0, atLimitIncluded: true, atLimitSize: FOUR_MB };
add("P-03 4MB+1 요청 0, 4MB 포함 (대표 결정 BE-10 으로 4.5MB에서 바뀜)", eq(impl.upload, uploadExpect) && base.upload.overLimitFileRequests === 0 && base.upload.atLimitIncluded, base.upload, impl.upload, "대표 결정 2026-12-04 BE-10: 기대값 4MB");
// P-04, P-09: package.json·lock diff 0. api/*.js 는 대표 결정(2026-12-04)으로 허락된 BE-10(상한 4MB)·BE-26(readFile try) 줄만 바뀜
const pkgDiff = execFileSync("git", ["diff", "467db06", "--", "package.json", "package-lock.json"], { cwd: SITE, encoding: "utf8" });
add("P-04·P-09 package.json, lock diff 0", pkgDiff === "", "", pkgDiff.slice(0, 300));
const apiDiff = execFileSync("git", ["diff", "-U0", "467db06", "--", "api"], { cwd: SITE, encoding: "utf8" });
const apiFiles = [...apiDiff.matchAll(/^\+\+\+ b\/(.+)$/gm)].map((m) => m[1].replace(/^saegyeol-homepage\//, ""));
const apiChanged = apiDiff.split("\n").filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---)/.test(l));
const BE_ALLOWED = [
  /^[+-]\/\/ (파일 업로드 크기 제한|이보다 큰 값을|낮게 두어 파일과)/, /^[+-]const FILE_LIMIT = (4\.5|4) \* 1024 \* 1024;$/,
  /^-    const buffer = await fs\.readFile\(uploadedFile\.filepath\);$/, /^\+    \/\/ BE-26: /, /^\+    let buffer;$/, /^\+    try \{$/,
  /^\+      buffer = await fs\.readFile\(uploadedFile\.filepath\);$/, /^\+    \} catch \{$/, /^\+      console\.error\("(문의|채용 지원) 첨부 파일 읽기 오류"\);$/,
  /^\+      return res\.status\(500\)\.json\(\{ error: "메일 전송 중 오류가 발생했습니다\." \}\);$/, /^\+    \}$/,
];
const apiBad = apiChanged.filter((l) => !BE_ALLOWED.some((re) => re.test(l)));
add("P-04 api/*.js diff 가 대표 결정 BE-10·BE-26 허락 줄 안에만(_utils·contact·recruit)", apiFiles.every((f) => ["api/_utils.js", "api/contact.js", "api/recruit.js"].includes(f)) && apiBad.length === 0, "", { files: apiFiles, notAllowed: apiBad }, "대표 결정 2026-12-04 BE-10·BE-26");
// server.js diff 가 helmet CSP 지시어 줄과 대표 결정 BE-10 상한 줄(FILE_LIMIT 와 그 주석) 안에만
const sdiff = execFileSync("git", ["diff", "-U0", "467db06", "--", "server.js"], { cwd: SITE, encoding: "utf8" });
// 들여쓰기 없는 줄(FILE_LIMIT 와 주석)도 보도록 모든 바뀐 줄을 봅니다.
const changed = sdiff.split("\n").filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---)/.test(l));
const cspKeys = /^(?:[+-])\s+(defaultSrc|scriptSrc|styleSrc|fontSrc|imgSrc|connectSrc|frameSrc|frameAncestors|objectSrc|baseUri|formAction|upgradeInsecureRequests):/;
const be10Server = /^[+-](\/\/ (파일 업로드 크기 제한|프론트엔드\((MAX_UPLOAD_BYTES|src\/content\/limits\.js)\) 및 서버리스 핸들러)|const FILE_LIMIT = (4\.5|4) \* 1024 \* 1024;$)/;
add("server.js diff 가 helmet CSP 지시어 줄과 BE-10 상한 줄 안에만", changed.length > 0 && changed.every((l) => cspKeys.test(l) || be10Server.test(l)), "", changed);
// P-05, P-06
const mailtoImpl = impl.links.filter((l) => l.href.startsWith("mailto:") && !l.href.includes("watson"));
const csTexts = Object.values(impl.mailText).flat().filter((m) => !m.startsWith("watson"));
add("P-05·P-06 CS 메일 mailto·글자가 모두 links.csMail, mailto:contact@ 1개 이상",
  mailtoImpl.every((l) => l.href === `mailto:${links.csMail}`) && csTexts.every((m) => m === links.csMail) && mailtoImpl.some((l) => l.href === "mailto:contact@saegyeol.ai.kr"),
  base.links.filter((l) => l.href.startsWith("mailto:")).map((l) => l.href), { mailto: [...new Set(mailtoImpl.map((l) => l.href))], texts: [...new Set(csTexts)] });
// P-07a, P-07b, P-10
for (const [id, host] of [["P-07a 황지후 노션", "Hwang-Jihoo"], ["P-07b 신유승 노션", "PoRTfoLio"], ["P-10 인스타그램", "instagram.com"]]) {
  const b = ext(base, host), i = ext(impl, host);
  const ok = i.length > 0 && i.every((l) => stripQuery(l.href) === stripQuery(b[0].href) && l.target === "_blank" && /noreferrer/.test(l.rel || ""));
  add(`${id} 주소(쿼리 제외)·새 창·noreferrer`, ok, b.map((l) => [l.href, l.target, l.rel]), i.map((l) => [l.href, l.target, l.rel, l.label]));
}
// P-11
const EXPECT = { home: "home", team: "team", product: "product", pricing: "product", privacy: "privacy", terms: "terms", "feature-shadow": "product", "feature-pii": "product", "feature-report": "product", faq: "faq", contact: "contact", "(none)": "home", zzz: "home" };
const TITLE = { home: "새결 | 보안을 더 쉽게", product: "여울 | 새결", faq: "자주 묻는 질문 | 새결", contact: "문의 | 새결", team: "팀 소개 | 새결", privacy: "개인정보처리방침 | 새결", terms: "이용약관 | 새결" };
const routeRows = Object.entries(EXPECT).map(([h, screen]) => {
  const r = impl.routes[h];
  const ok = r && r.title === TITLE[screen] && r.bodyTextLen > 200 && r.h1.length === 1 && r.finalHash === (base.routes[h] && ["faq", "contact"].includes(h) ? `#${h}` : base.routes[h].finalHash);
  return { hash: h, expect: screen, title: r && r.title, finalHash: r && r.finalHash, baselineFinalHash: base.routes[h] && base.routes[h].finalHash, ok };
});
add("P-11 해시 11개 + 해시 없음 + 모르는 해시 도착 화면(ADR-2), 빈 화면 0", routeRows.every((r) => r.ok), null, routeRows);
// P-12
add("P-12 로고 → 홈, scrollY 0", impl.logo.hash === "#home" && impl.logo.scrollY === 0, base.logo, impl.logo);
// P-13
add("P-13 법률 링크 → 처리방침·약관 화면", impl.legal.privacy.hash === "#privacy" && impl.legal.terms.hash === "#terms" && impl.legal.privacy.title === base.legal.privacy.title && impl.legal.terms.title === base.legal.terms.title, base.legal, impl.legal);
// P-14
add("P-14 처리방침 본문 watson@ 글자", (impl.mailText.privacy || []).includes("watson@saegyeol.ai.kr") && base.routes.privacy.mainText === impl.routes.privacy.mainText, base.mailText.privacy, impl.mailText.privacy);
// P-15
add("P-15 화면 모드 light↔dark, saegyeol-theme-v3, 새로 고침 뒤 유지", eq(base.theme, impl.theme), base.theme, impl.theme);
add("P-15·P-02 localStorage 키 집합 같음(새 키 없음)", eq(base.storage, impl.storage), base.storage, impl.storage);
// P-16
add("P-16 푸터 팀 소개 → #team", impl.footerTeam.hash === "#team" && impl.footerTeam.title === base.footerTeam.title, base.footerTeam, impl.footerTeam);
add("P-16 푸터 채용 → #team 채용 섹션 제목이 첫 화면 안", impl.footerRecruit.hash === "#team" && impl.footerRecruit.headingInViewport, base.footerRecruit, impl.footerRecruit);
// P-17 (대표 결정 3 기본값: 사라짐 허용)
add("P-17 플랜 자동 입력: v2 에 플랜 버튼 없음(대표 결정 3 기본값으로 사라짐, 기록만)", impl.pricingAutofill === null, base.pricingAutofill, impl.pricingAutofill, "대표 결정 3 (다)");
// P-18
const metaRows = ["home", "product", "faq", "contact", "team", "privacy", "terms"].map((h) => ({ hash: h, title: impl.routes[h].title, description: impl.routes[h].description }));
add("P-18 경로별 탭 제목·설명을 JS 로 바꿈", metaRows.every((r) => r.title && r.description) && new Set(metaRows.map((r) => r.title)).size === 7, null, metaRows);
// P-19
add("P-19 정적 파일 200, canonical 같음", eq(base.statics, impl.statics) && base.canonical === impl.canonical, { statics: base.statics, canonical: base.canonical }, { statics: impl.statics, canonical: impl.canonical });
// P-08
add("P-08 채용 제출 요청 모양", eq(req(base.recruitFull), req(impl.recruitFull)), req(base.recruitFull), req(impl.recruitFull));
add("P-08 셋 중 하나라도 비면 요청 0, 상한(4MB, 대표 결정 BE-10)+1 요청 0", eq(base.recruitMissing, impl.recruitMissing) && impl.recruitOverLimitRequests === 0, { missing: base.recruitMissing, over: base.recruitOverLimitRequests }, { missing: impl.recruitMissing, over: impl.recruitOverLimitRequests });
// 실행 중 외부 요청·CSP·console
add("추출 중 127.0.0.1 밖 요청 0, CSP 위반 0, console error 0", impl.external.length === 0 && impl.csp.length === 0 && impl.consoleErrors.length === 0, null, { external: impl.external, csp: impl.csp, console: impl.consoleErrors });

const res = summary("preserve", checks);
save("preserve.json", res);
