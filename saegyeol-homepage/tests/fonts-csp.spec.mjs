// 글꼴과 CSP 시험 (acceptance "글꼴과 CSP", QA 27)
import fs from "node:fs";
import path from "node:path";
import { openSite, save, summary, SITE } from "./common.mjs";
import { CSP, CSP_META } from "../scripts/csp.mjs";

const ROUTES = ["home", "product", "faq", "contact", "team", "privacy", "terms", "pricing", "feature-shadow", "feature-pii", "feature-report", "zzz"];
const site = await openSite();
const checks = [];
const fontRows = [];
for (const w of [1440, 390]) {
  const page = await site.page({ viewport: { width: w, height: 900 } });
  for (const r of ROUTES) {
    await site.goto(page, r);
    await page.evaluate(() => document.fonts.ready);
    const f = await page.evaluate(() => ({
      h1: getComputedStyle(document.querySelector("h1")).fontFamily.split(",")[0].replace(/["']/g, "").trim(),
      p: getComputedStyle(document.querySelector("main p")).fontFamily.split(",")[0].replace(/["']/g, "").trim(),
      loaded: [...document.fonts].filter((x) => x.family.replace(/["']/g, "") === "Pretendard" && x.status === "loaded").map((x) => x.weight),
    }));
    fontRows.push({ w, r, ...f });
    await site.harvest(page);
  }
}
const log = await site.close();
checks.push({ id: "h1·p 계산된 font-family 첫 값 Pretendard, document.fonts 에 Pretendard loaded", pass: fontRows.every((x) => x.h1 === "Pretendard" && x.p === "Pretendard" && x.loaded.length >= 1), detail: fontRows.filter((x) => !(x.h1 === "Pretendard" && x.p === "Pretendard" && x.loaded.length >= 1)) });
checks.push({ id: "127.0.0.1 밖 요청 0", pass: log.external.length === 0, detail: log.external });
checks.push({ id: "securitypolicyviolation 0", pass: log.csp.length === 0, detail: log.csp });
checks.push({ id: "console error 0, pageerror 0", pass: log.console.length === 0 && log.pageErrors.length === 0, detail: { console: log.console, pageErrors: log.pageErrors } });

// CSP 세 곳 비교
const vercel = JSON.parse(fs.readFileSync(path.join(SITE, "vercel.json"), "utf8"));
const vCsp = vercel.headers.flatMap((h) => h.headers).find((h) => h.key === "Content-Security-Policy").value;
const html = fs.readFileSync(path.join(SITE, "public", "index.html"), "utf8");
const mCsp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1];
const server = fs.readFileSync(path.join(SITE, "server.js"), "utf8");
const block = server.slice(server.indexOf("directives: {"), server.indexOf("},", server.indexOf("directives: {")));
const kebab = (k) => k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
const sCsp = [...block.matchAll(/(\w+): \[([^\]]*)\]/g)].map(([, k, v]) => (v.trim() ? `${kebab(k)} ${v.split(",").map((x) => x.trim().replace(/^"|"$/g, "")).join(" ")}` : kebab(k))).join("; ");
checks.push({ id: "vercel.json CSP == ADR-9", pass: vCsp === CSP, detail: vCsp });
checks.push({ id: "index.html meta CSP == ADR-9 (frame-ancestors 제외)", pass: mCsp === CSP_META, detail: mCsp });
checks.push({ id: "server.js helmet CSP == ADR-9", pass: sCsp === CSP, detail: sCsp });
// 다른 보안 헤더 7종과 캐시 규칙은 그대로
const base = JSON.parse(fs.readFileSync("/home/claude/homepage-work/fe-evidence-HP-FE-01/baseline-site/saegyeol-homepage/vercel.json", "utf8"));
const strip = (c) => JSON.stringify(c.headers.map((h) => ({ ...h, headers: h.headers.filter((x) => x.key !== "Content-Security-Policy") })));
checks.push({ id: "vercel.json 다른 헤더·캐시 규칙 그대로", pass: strip(base) === strip(vercel), detail: null });
checks.push({ id: "index.html 에 unpkg·Google Fonts·preconnect 없음", pass: !/unpkg|googleapis|gstatic|preconnect/.test(html), detail: null });
save("fonts-csp.json", summary("fonts-csp", checks));
