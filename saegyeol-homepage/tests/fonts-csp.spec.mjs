// 글꼴과 CSP 시험 (acceptance "글꼴과 CSP", QA 27)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { openSite, save, summary, SITE, BASELINE_SITE, EVIDENCE } from "./common.mjs";
import { CSP, CSP_META } from "../scripts/csp.mjs";

// QA 27 (리뷰 B-1 반영): Pretendard 부분 집합은 OFL 수정판이라 Reserved Font Name 대신 SaegyeolText 이름을 씁니다
const FAMILY = "SaegyeolText";
const ORIGINAL_NAME0 = "Copyright © 2023 Kil Hyung-jin";
const RFN_LINE = "Copyright (c) 2021, Kil Hyung-jin (https://github.com/orioncactus/pretendard), with Reserved Font Name Pretendard.";
const ROUTES = ["home", "product", "faq", "contact", "team", "privacy", "terms", "pricing", "feature-shadow", "feature-pii", "feature-report", "zzz"];
const site = await openSite();
const checks = [];
const fontRows = [];
for (const w of [1440, 390]) {
  const page = await site.page({ viewport: { width: w, height: 900 } });
  for (const r of ROUTES) {
    await site.goto(page, r);
    await page.evaluate(() => document.fonts.ready);
    const f = await page.evaluate((FAMILY) => ({
      h1: getComputedStyle(document.querySelector("h1")).fontFamily.split(",")[0].replace(/["']/g, "").trim(),
      p: getComputedStyle(document.querySelector("main p")).fontFamily.split(",")[0].replace(/["']/g, "").trim(),
      loaded: [...document.fonts].filter((x) => x.family.replace(/["']/g, "") === FAMILY && x.status === "loaded").map((x) => x.weight),
    }), FAMILY);
    fontRows.push({ w, r, ...f });
    await site.harvest(page);
  }
}
// M-8 (HP-FE-05): 영어 화면 4개에서 SaegyeolText 로드된 굵기와, 본문 글자 몇 개에 대해 document.fonts.check (대체 글꼴 없음)
const m8 = [];
{
  const ctx = await site.context({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => { try { if (location.protocol === "http:") localStorage.setItem("saegyeol-lang-v1", "en"); } catch { /* */ } });
  const page = await ctx.newPage();
  for (const r of ["home", "product", "faq", "contact"]) {
    await site.goto(page, r);
    await page.evaluate(() => document.fonts.ready);
    m8.push({ r, ...(await page.evaluate((FAMILY) => {
      const sample = [...new Set(document.querySelector("main").innerText.replace(/\s+/g, ""))].join("");
      const missing = [...sample].filter((ch) => ![400, 600, 700].every((w) => document.fonts.check(`${w} 16px "${FAMILY}"`, ch)));
      return { chars: [...new Set(document.body.innerText.replace(/\s+/g, ""))].join(""), lang: document.documentElement.lang, loaded: [...document.fonts].filter((x) => x.family.replace(/["']/g, "") === FAMILY && x.status === "loaded").map((x) => x.weight).sort(), sampleChars: sample.length, missing: missing.slice(0, 20), h1: getComputedStyle(document.querySelector("h1")).fontFamily.split(",")[0].replace(/["']/g, "").trim() };
    }, FAMILY)) });
    await site.harvest(page);
  }
  // 화면 글자가 모두 부분 글꼴(400) cmap 안에 있는지 fontTools 로 확인(document.fonts.check 는 글자 없는 경우를 못 잡음)
  const allChars = [...new Set(m8.map((x) => x.chars).join(""))].join("");
  const cmapPy = "import sys,glob\nfrom fontTools.ttLib import TTFont\nf=TTFont(glob.glob(sys.argv[1]+'/SaegyeolText-400.*.woff')[0])\nc=f.getBestCmap()\nprint(''.join(ch for ch in sys.argv[2] if ord(ch) not in c))";
  const notInFont = execFileSync("python3", ["-I", "-c", cmapPy, path.join(SITE, "public", "fonts"), allChars], { encoding: "utf8" }).trim();
  m8.forEach((x) => { delete x.chars; });
  m8.push({ allChars: allChars.length, notInFont });
  fs.mkdirSync(path.join(EVIDENCE, "measure"), { recursive: true });
  fs.writeFileSync(path.join(EVIDENCE, "measure", "M-8.json"), JSON.stringify(m8, null, 1));
}
checks.push({ id: "M-8 영어 화면 4개: SaegyeolText 로드, main 글자 전부 document.fonts.check 통과(400·600·700), 화면 글자 전부 부분 글꼴 cmap 안(대체 글꼴 없음) (HP-FE-05)", pass: m8.length === 5 && m8[4].notInFont === "" && m8.slice(0, 4).every((x) => x.lang === "en" && x.loaded.length >= 1 && x.missing.length === 0 && x.h1 === FAMILY), detail: m8 });

const log = await site.close();
const fontOk = (x) => x.h1 === FAMILY && x.p === FAMILY && x.loaded.length >= 1;
checks.push({ id: "h1·p 계산된 font-family 첫 값 SaegyeolText, document.fonts 에 SaegyeolText loaded", pass: fontRows.every(fontOk), detail: fontRows.filter((x) => !fontOk(x)) });

// 글꼴 파일 안 이름: fontTools로 다시 읽어 name ID 0 원 저작권 줄 유지, ID 1·16 SaegyeolText, 모든 표에 "Pretendard" 0건
const FONT_DIR = path.join(SITE, "public", "fonts");
const PY = `
import glob, json, sys
from fontTools.ttLib import TTFont
out = []
for p in sorted(glob.glob(sys.argv[1] + "/*.woff")):
    f = TTFont(p)
    hits = sum(f.getTableData(t).count(b"Pretendard") + f.getTableData(t).count("Pretendard".encode("utf-16-be")) for t in f.keys() if t != "GlyphOrder")
    hits += sum("Pretendard" in r.toUnicode() for r in f["name"].names)
    n = f["name"]
    out.append({"file": p.rsplit("/", 1)[1], "id0": n.getDebugName(0), "id1": n.getDebugName(1), "id16": n.getDebugName(16), "hits": hits})
print(json.dumps(out, ensure_ascii=False))
`;
const fontFiles = JSON.parse(execFileSync("python3", ["-I", "-c", PY, FONT_DIR], { encoding: "utf8" }));
const fileOk = (x) => /^SaegyeolText-(400|600|700)\.[0-9a-f]{8}\.woff$/.test(x.file) && x.id0 === ORIGINAL_NAME0 && x.id1.startsWith(FAMILY) && x.id16 === FAMILY && x.hits === 0;
checks.push({ id: "글꼴 파일 3개: 이름 SaegyeolText-<굵기>.<해시8>.woff, name ID 0 원 저작권 줄, ID 1·16 SaegyeolText, Pretendard 0건", pass: fontFiles.length === 3 && fontFiles.every(fileOk), detail: fontFiles });
const ofl = fs.readFileSync(path.join(FONT_DIR, "OFL.txt"), "utf8");
const oflFlat = ofl.replace(/\s+/g, " ");
checks.push({ id: "OFL.txt 에 원 저작권 줄 전체(RFN 포함)와 OFL 1.1 전문", pass: oflFlat.includes(RFN_LINE) && oflFlat.includes("SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007") && oflFlat.includes("OTHER DEALINGS IN THE FONT SOFTWARE."), detail: null });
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
const base = JSON.parse(fs.readFileSync(path.join(BASELINE_SITE, "saegyeol-homepage", "vercel.json"), "utf8"));
const strip = (c) => JSON.stringify(c.headers.map((h) => ({ ...h, headers: h.headers.filter((x) => x.key !== "Content-Security-Policy") })));
checks.push({ id: "vercel.json 다른 헤더·캐시 규칙 그대로", pass: strip(base) === strip(vercel), detail: null });
checks.push({ id: "index.html 에 unpkg·Google Fonts·preconnect 없음", pass: !/unpkg|googleapis|gstatic|preconnect/.test(html), detail: null });
save("fonts-csp.json", summary("fonts-csp", checks));
