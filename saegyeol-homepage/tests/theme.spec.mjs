// 다크 화면 시험 (HP-FE-02, DSN-20261205-01 1.2~1.8). 대비는 a11y.spec, 가로 넘침은 responsive.spec 이 두 모드로 봅니다.
// 여기서는 첫 그림 깜빡임, theme-color, 로고 교체, 라이트 고정 영역, 판정 배지·알림 면 고정, 팔레트 변수 grep(1.8-3), 팀 카드 폭(F-7)을 봅니다.
import fs from "node:fs";
import path from "node:path";
import { openSite, save, summary, SITE, EVIDENCE } from "./common.mjs";
import { toolRequire } from "./harness.mjs";

const sharp = toolRequire("sharp");
const KEY = "saegyeol-theme-v3";
const DEEP = "rgb(8, 26, 46)";
const WHITE = "rgb(255, 255, 255)";
const NAVY = "rgb(15, 39, 66)";
const checks = [];
const add = (id, pass, detail) => checks.push({ id, pass, detail });
fs.mkdirSync(path.join(EVIDENCE, "screens"), { recursive: true });

const site = await openSite();
async function themedPage(theme, opts = {}) {
  const ctx = await site.context({ viewport: { width: 1440, height: 900 }, ...opts });
  if (theme !== null) await ctx.addInitScript(([k, t]) => { try { if (location.protocol === "http:") localStorage.setItem(k, t); } catch { /* about:blank */ } }, [KEY, theme]);
  return { ctx, page: await ctx.newPage() };
}

// 1) 첫 그림 깜빡임 (1.6, 1.8-4): app.js 를 3초 늦추고 느린 망(지연 400ms, 400kbps)에서 첫 그림 시점의 data-theme 과 화면 색을 봅니다.
//    data-theme 바뀜을 MutationObserver 로 시각과 함께 남기고 first-paint 시각과 비교합니다.
const firstPaint = [];
for (const [stored, expect] of [["dark", "dark"], ["light", "light"], ["blue", "light"], [null, "light"]]) {
  const { ctx, page } = await themedPage(stored);
  await ctx.addInitScript(() => {
    window.__themeLog = [];
    new MutationObserver((ms) => { for (const m of ms) if (m.attributeName === "data-theme") window.__themeLog.push([performance.now(), m.target.getAttribute("data-theme")]); })
      .observe(document, { attributes: true, subtree: true, attributeFilter: ["data-theme"] });
  });
  await ctx.route(/\/app\.js/, async (route) => { await new Promise((r) => setTimeout(r, 3000)); return route.fallback(); });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: (400 * 1000) / 8, uploadThroughput: (400 * 1000) / 8 });
  await page.goto("about:blank");
  await page.goto(`${site.origin}/#home`, { waitUntil: "commit" });
  // 스타일시트가 붙고 app.js 가 아직 안 돈 때(#root 비어 있음)를 기다려 찍음
  await page.waitForFunction(() => document.styleSheets.length > 0 && document.body && getComputedStyle(document.body).fontFamily.includes("SaegyeolText"), null, { timeout: 15000 });
  const early = await page.evaluate(() => ({ attr: document.documentElement.getAttribute("data-theme"), rootEmpty: !document.getElementById("root").firstChild, bodyBg: getComputedStyle(document.body).backgroundColor }));
  const shot = await page.screenshot({ clip: { x: 0, y: 0, width: 40, height: 40 } });
  const { data } = await sharp(shot).raw().toBuffer({ resolveWithObject: true });
  const px = `rgb(${data[0]}, ${data[1]}, ${data[2]})`;
  await page.waitForSelector("#main", { timeout: 20000 });
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => {
    const fp = performance.getEntriesByType("paint").find((e) => e.name === "first-paint");
    return { log: window.__themeLog, firstPaint: fp ? fp.startTime : null, attr: document.documentElement.getAttribute("data-theme") };
  });
  const changesAfterPaint = after.log.filter(([t]) => after.firstPaint != null && t > after.firstPaint);
  // 첫 그림 뒤 data-theme 이 다른 값으로 바뀐 적이 없어야 함(같은 값 다시 붙이기는 화면 변화 없음)
  const flipped = changesAfterPaint.filter(([, v]) => v !== expect);
  const bgExpect = expect === "dark" ? DEEP : WHITE;
  firstPaint.push({ stored, expect, early, px, ...after, flipped });
  add(`첫 그림 모드: 저장값 ${stored} → ${expect}, app.js 전(#root 비어 있음) 화면 색 ${bgExpect}, 첫 그림 뒤 모드 바뀜 0`,
    early.rootEmpty && early.attr === expect && early.bodyBg === bgExpect && px === bgExpect && after.attr === expect && flipped.length === 0 && after.firstPaint != null,
    { early, px, firstPaint: after.firstPaint, log: after.log });
  if (stored === "dark") await page.screenshot({ path: path.join(EVIDENCE, "screens", "dark-first-paint-full.png") }); // 이미지 이름: dark-first-paint-full.png (증거 스크린샷)
  await site.harvest(page);
  await ctx.close();
}

// 1-1) 주소창 색 첫 값 (REV-FE-20261205-02 리더 결정): app.js 를 빈 본문으로 바꿔 아예 돌지 않게 하고, theme-boot.js 만으로 meta theme-color 가 저장 모드 값인지 봅니다.
//      값은 빌드가 tokens.css --c-theme-color 에서 넣으므로 여기서도 tokens.css 에서 읽어 비교합니다.
const tokensCss = fs.readFileSync(path.join(SITE, "src", "styles", "tokens.css"), "utf8");
const tokenColor = (sel) => [...tokensCss.matchAll(new RegExp(`${sel.replace(/[[\]"]/g, "\\$&")} \\{[^}]*?--c-theme-color:\\s*(#[0-9A-Fa-f]{6})`, "g"))].map((m) => m[1].toUpperCase());
const TC = { light: tokenColor(":root")[0], dark: tokenColor('[data-theme="dark"]')[0] };
const noApp = [];
for (const [stored, expect] of [["dark", "dark"], ["light", "light"], ["blue", "light"], [null, "light"]]) {
  const { ctx, page } = await themedPage(stored);
  await ctx.route(/\/app\.js/, (route) => route.fulfill({ status: 200, contentType: "application/javascript", body: "" }));
  await page.goto(`${site.origin}/#home`);
  await page.waitForLoadState("load");
  const r = await page.evaluate(() => ({ attr: document.documentElement.getAttribute("data-theme"), meta: document.querySelector('meta[name="theme-color"]').getAttribute("content").toUpperCase(), rootEmpty: !document.getElementById("root").firstChild }));
  noApp.push({ stored, expect, ...r });
  await site.harvest(page);
  await ctx.close();
}
add(`app.js 막음: 저장값 dark → meta theme-color ${TC.dark}, light·잘못된 값·없음 → ${TC.light} (theme-boot.js 만으로, 값은 tokens.css 에서)`,
  TC.light === "#FFFFFF" && TC.dark === "#081A2E" && noApp.every((x) => x.rootEmpty && x.attr === x.expect && x.meta === TC[x.expect]), { TC, noApp });

// 2) index.html: 인라인 스크립트 0, theme-boot.js 가 스타일시트 앞, defer 없음 (CSP script-src 'self' 유지)
const html = fs.readFileSync(path.join(SITE, "public", "index.html"), "utf8");
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].map((m) => ({ attrs: m[1], body: m[2].trim() }));
const bootIdx = html.indexOf('src="/theme-boot.js'), cssIdx = html.indexOf('rel="stylesheet"'), cspIdx = html.indexOf("Content-Security-Policy");
const boot = scripts.find((s) => s.attrs.includes("theme-boot.js"));
// HP-FE-05 FL-1: 줄 수 규칙 "5줄 이내" → "주석 제외 8줄 이내, 빌드 결과 2,560바이트 이하"(언어 초기화 한 줄을 더함)
const bootBuf = fs.readFileSync(path.join(SITE, "public", "theme-boot.js"));
const bootCodeLines = bootBuf.toString("utf8").split("\n").filter((l) => l.trim() && !l.trim().startsWith("//")).length;
add("index.html 인라인 스크립트 0, theme-boot.js 는 CSP meta 뒤·스타일시트 앞, defer·async 없음, 파일 주석 제외 8줄 이내·2,560바이트 이하 (v3: FL-1)",
  scripts.every((s) => /\bsrc=/.test(s.attrs) && s.body === "") && boot && !/defer|async/.test(boot.attrs) && cspIdx < bootIdx && bootIdx < cssIdx
  && bootCodeLines <= 8 && bootBuf.length <= 2560,
  { scripts, bootIdx, cssIdx, cspIdx, bootCodeLines, bootBytes: bootBuf.length });

// HP-FE-05 FL-1: boot 파일 안 언어 키 글자 = limits.js LANG_KEY (THEME_KEY 도 같은 방식으로 봄)
{
  const { LANG_KEY, THEME_KEY } = await import(path.join(SITE, "src", "content", "limits.js"));
  const src = fs.readFileSync(path.join(SITE, "src", "theme-boot.js"), "utf8");
  const keys = [...src.matchAll(/localStorage\.getItem\("([^"]+)"\)/g)].map((m) => m[1]);
  add("theme-boot.js 안 저장 키 글자 = limits.js THEME_KEY·LANG_KEY (HP-FE-05 FL-1)", keys.length === 2 && keys[0] === THEME_KEY && keys[1] === LANG_KEY && LANG_KEY === "saegyeol-lang-v1", { keys, THEME_KEY, LANG_KEY });
}

// HP-FE-05 FL-1: app.js 막음 상태에서 저장값 en → html[lang=en][data-lang=en], 없음·fr·저장소 막힘 → ko (theme-boot.js 만으로)
{
  const rows = [];
  for (const [stored, expect] of [["en", "en"], [null, "ko"], ["fr", "ko"], ["BLOCKED", "ko"]]) {
    const ctx = await site.context({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript((v) => {
      if (location.protocol !== "http:") return;
      if (v === "BLOCKED") Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } });
      else if (v !== null) localStorage.setItem("saegyeol-lang-v1", v);
    }, stored);
    await ctx.route(/\/app\.js/, (route) => route.fulfill({ status: 200, contentType: "application/javascript", body: "" }));
    const page = await ctx.newPage();
    await page.goto(`${site.origin}/#home`);
    await page.waitForLoadState("load");
    rows.push({ stored, expect, ...(await page.evaluate(() => ({ lang: document.documentElement.getAttribute("lang"), dataLang: document.documentElement.getAttribute("data-lang"), theme: document.documentElement.getAttribute("data-theme"), rootEmpty: !document.getElementById("root").firstChild }))) });
    await site.harvest(page);
    await ctx.close();
  }
  add("app.js 막음: 저장값 en → html lang·data-lang en, 없음·fr·저장소 막힘 → ko, 테마는 그대로 라이트 (첫 그림 전 boot, HP-FE-05 FL-1)", rows.every((x) => x.rootEmpty && x.lang === x.expect && x.dataLang === x.expect && x.theme === "light"), rows);
}

// 3) theme-color, 전환, 저장값
{
  const { page } = await themedPage("dark");
  await site.goto(page, "home");
  const meta = () => page.evaluate(() => document.querySelector('meta[name="theme-color"]').getAttribute("content").toUpperCase());
  const d = await meta();
  await page.click("header button[aria-pressed]");
  await page.waitForTimeout(150);
  const l = await meta();
  const st = await page.evaluate((k) => ({ attr: document.documentElement.getAttribute("data-theme"), stored: localStorage.getItem(k), scheme: getComputedStyle(document.documentElement).colorScheme }), KEY);
  await page.click("header button[aria-pressed]");
  await page.waitForTimeout(150);
  const d2 = await meta();
  const st2 = await page.evaluate((k) => ({ attr: document.documentElement.getAttribute("data-theme"), stored: localStorage.getItem(k), scheme: getComputedStyle(document.documentElement).colorScheme }), KEY);
  add("theme-color 다크 #081A2E ↔ 라이트 #FFFFFF, color-scheme dark ↔ light, 저장 키 saegyeol-theme-v3", d === "#081A2E" && l === "#FFFFFF" && d2 === "#081A2E" && st.attr === "light" && st.stored === "light" && st.scheme === "light" && st2.attr === "dark" && st2.stored === "dark" && st2.scheme === "dark", { d, l, d2, st, st2 });
  await site.harvest(page);
}

// 4) 로고 (1.4): 모드마다 보이는 로고가 한 장씩(머리·푸터), 다크는 투명 흰 로고. 이미지 이름: logo-white-h64.png
const logoRows = [];
for (const theme of ["light", "dark"]) {
  const { page } = await themedPage(theme);
  await site.goto(page, "home");
  await page.evaluate(() => Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })))));
  const r = await page.evaluate(() => [...document.querySelectorAll("img.logo")].filter((i) => getComputedStyle(i).display !== "none" && i.getClientRects().length).map((i) => ({ src: new URL(i.currentSrc).pathname, w: i.naturalWidth, alt: i.alt, inHeader: !!i.closest("header") })));
  logoRows.push({ theme, r });
  await site.harvest(page);
}
const want = { light: "/logo-h64.png", dark: "/logo-white-h64.png" }; // 이미지 이름: logo-h64.png, logo-white-h64.png
add("보이는 로고: 라이트 logo-h64.png, 다크 logo-white-h64.png, 머리·푸터 각 1장, 푸터만 대체 글 \"새결 로고\"", logoRows.every(({ theme, r }) => r.length === 2 && r.every((x) => x.src === want[theme] && x.w === 64) && r.find((x) => x.inHeader).alt === "" && r.find((x) => !x.inHeader).alt === "새결 로고"), logoRows); // 이미지 이름: logo-h64.png, logo-white-h64.png
{
  const { data, info } = await sharp(path.join(SITE, "public", "logo-white-h64.png")).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); // 이미지 이름: logo-white-h64.png
  const a = (x, y) => data[(y * info.width + x) * 4 + 3];
  let opaque = 0, nonWhite = 0;
  for (let i = 0; i < data.length; i += 4) { if (data[i + 3] > 200) { opaque++; if (data[i] < 240 || data[i + 1] < 240 || data[i + 2] < 240) nonWhite++; } }
  add("logo-white-h64.png 64×64, 네 모서리 투명, 불투명 화소는 흰색", info.width === 64 && info.height === 64 && [a(0, 0), a(63, 0), a(0, 63), a(63, 63)].every((v) => v === 0) && opaque > 100 && nonWhite === 0, { size: [info.width, info.height], opaque, nonWhite }); // 이미지 이름: logo-white-h64.png
}

// 5) 라이트 고정 영역·고정 배지·다크 블록 (1.2, 1.3, 1.4)
const fixed = {};
for (const theme of ["light", "dark"]) {
  const { page } = await themedPage(theme);
  await site.goto(page, "home");
  const home = await page.evaluate(() => {
    const cs = (sel, p) => { const e = document.querySelector(sel); return e ? getComputedStyle(e)[p] : null; };
    return {
      mockBg: cs(".mock", "backgroundColor"), mockPromptBg: cs(".mock-prompt", "backgroundColor"), mockShadow: cs(".mock", "boxShadow"), mockFt: cs(".mock-ft", "color"), mockBody: cs(".mock-body", "backgroundColor"), mockNote: cs(".mock-note", "color"),
      badges: [...document.querySelectorAll(".badge")].map((b) => [b.className, getComputedStyle(b).color, getComputedStyle(b).backgroundColor]),
    };
  });
  await site.goto(page, "product");
  const prod = await page.evaluate(() => {
    const cs = (sel, p) => { const e = document.querySelector(sel); return e ? getComputedStyle(e)[p] : null; };
    return {
      closingShadow: cs(".closing", "boxShadow"), closingBg: cs(".closing", "backgroundColor"),
      bwBg: cs(".bw", "backgroundColor"), bwBody: cs(".bw-body", "backgroundColor"),
      // HP-FE-03: 자리표시(.ph) 대신 실제 화면 img 3장. 감싸는 .bw 의 --c-bg 와 img 의 filter
      shots: [...document.querySelectorAll(".bw img.shot")].map((e) => ({ src: e.getAttribute("src"), filter: getComputedStyle(e).filter, bwBgToken: getComputedStyle(e.closest(".bw")).getPropertyValue("--c-bg").trim() })),
      badges: [...document.querySelectorAll(".badge")].map((b) => [b.className, getComputedStyle(b).color, getComputedStyle(b).backgroundColor]),
    };
  });
  fixed[theme] = { home, prod };
  await site.harvest(page);
}
const L = fixed.light, D = fixed.dark;
add("히어로 목업·제품 캡처 틀은 다크에서도 라이트 면·글자(1.3), 다크 그림자 none",
  D.home.mockBg === WHITE && D.home.mockFt === NAVY && D.home.mockBody === L.home.mockBody && D.prod.bwBg === WHITE && D.prod.bwBody === L.prod.bwBody && D.home.mockShadow === "none" && L.home.mockShadow !== "none",
  { light: L, dark: D });
add("판정 배지 글자·면 색이 두 모드에서 같음(1.2 바뀌지 않는 값)", JSON.stringify(L.home.badges) === JSON.stringify(D.home.badges) && JSON.stringify(L.prod.badges) === JSON.stringify(D.prod.badges) && L.prod.badges.length > 0, { light: [L.home.badges, L.prod.badges], dark: [D.home.badges, D.prod.badges] });
// 명세 1.1.0 (REV-DSN-20261205-02 B-1): 다크 .closing 면은 #1E3A5C, 경계선 값은 투명(선언은 site.css 에 남김)
const BLOCK_DARK = "rgb(30, 58, 92)";
add("마무리 CTA: 라이트 면 네이비, 다크 면 #1E3A5C, 다크 경계선 #1E3A5C 없음(투명)", L.prod.closingBg === NAVY && D.prod.closingBg === BLOCK_DARK && !D.prod.closingShadow.includes(BLOCK_DARK) && !L.prod.closingShadow.includes(BLOCK_DARK), { light: [L.prod.closingBg, L.prod.closingShadow], dark: [D.prod.closingBg, D.prod.closingShadow] });
add("히어로 목업 수정 요청문 블록(.mock-prompt) 면은 다크에서도 네이비 #0F2742(라이트 고정 블록)", D.home.mockPromptBg === NAVY && L.home.mockPromptBg === NAVY, { light: L.home.mockPromptBg, dark: D.home.mockPromptBg });
// HP-FE-03: 자리표시(.ph-report)를 실제 화면으로 바꿔 "틀 밖 자리표시" 검사를 이 검사로 바꿈(1.4 제품 캡처 줄: 라이트 고정 틀 안, filter 없음)
add("여울 실제 화면 img 3장은 두 모드 모두 filter none, 감싸는 .bw 의 --c-bg #FFFFFF(라이트 고정, 1.3·1.4, HP-FE-03)",
  [L, D].every((M) => M.prod.shots.length === 3 && M.prod.shots.every((x) => x.filter === "none" && x.bwBgToken.toUpperCase() === "#FFFFFF")), { light: L.prod.shots, dark: D.prod.shots });

// 6) 알림 면 라이트 고정 (1.2, 1.7): 서버 오류 알림과 성공 알림을 다크로 띄움
const alerts = {};
for (const theme of ["light", "dark"]) {
  alerts[theme] = {};
  for (const [status, body] of [[500, '{"error":"x"}'], [200, '{"ok":true}']]) {
    const { ctx, page } = await themedPage(theme);
    await ctx.route("**/api/contact", (r) => r.fulfill({ status, contentType: "application/json", body }));
    await site.goto(page, "contact");
    await page.fill("#cf-name", "시험 이름");
    await page.fill("#cf-email", "tester@example.com");
    await page.fill("#cf-msg", "시험 문의 내용입니다.");
    await page.click("#cf-form button[type=submit]");
    // HP-FE-05 FL-7: 양식 안 결과 상자 대신 토스트(성공 .toast-success, 서버 오류 .toast-error). 면은 같은 라이트 고정 블록
    const sel = status === 200 ? ".toast-success" : ".toast-error";
    await page.waitForSelector(sel, { timeout: 5000 });
    alerts[theme][status] = await page.evaluate((s) => {
      const box = document.querySelector(s);
      const ic = box.querySelector("svg");
      return { bg: getComputedStyle(box).backgroundColor, text: getComputedStyle(box.querySelector(".toast-text")).color, icon: getComputedStyle(ic).color };
    }, sel);
    if (theme === "dark") await page.screenshot({ path: path.join(EVIDENCE, "screens", `dark-state-${status}.png`) }); // 이미지 이름: dark-state-<상태코드>.png (증거 스크린샷)
    await site.harvest(page);
  }
}
add("알림 면(오류 토스트, 성공 토스트)·안 글자·아이콘 색이 다크에서도 라이트와 같음, 글자 네이비 (v3: FL-7)", JSON.stringify(alerts.light) === JSON.stringify(alerts.dark) && alerts.dark[500].text === NAVY && alerts.dark[200].text === NAVY && alerts.dark[200].bg === "rgb(230, 238, 250)", alerts);

// 7) 빈 칸 제출 오류(다크) 스크린샷과 오류 글자색 (1.7, 1.8-5)
{
  const { page } = await themedPage("dark");
  await site.goto(page, "contact");
  await page.click("#cf-form button[type=submit]");
  await page.waitForTimeout(150);
  const e = await page.evaluate(() => [...document.querySelectorAll(".field-err")].map((x) => ({ color: getComputedStyle(x).color, icon: getComputedStyle(x.querySelector("svg")).color })));
  const border = await page.evaluate(() => getComputedStyle(document.querySelector(".input.is-err")).borderTopColor);
  await page.locator("#cf-form").screenshot({ path: path.join(EVIDENCE, "screens", "dark-state-required.png") }); // 이미지 이름: dark-state-required.png (증거 스크린샷)
  add("다크 빈 칸 오류: 글자·아이콘·칸 테두리 #FF6B6B", e.length === 3 && e.every((x) => x.color === "rgb(255, 107, 107)" && x.icon === "rgb(255, 107, 107)") && border === "rgb(255, 107, 107)", { e, border });
  await site.harvest(page);
}

// 8) 팀 카드 (F-6, F-7): 1장, 1440 에서 폭 480 이하, 두 모드
const team = [];
for (const theme of ["light", "dark"]) {
  const { page } = await themedPage(theme);
  await site.goto(page, "team");
  team.push({ theme, ...(await page.evaluate(() => ({ cards: [...document.querySelectorAll(".member")].map((c) => Math.round(c.getBoundingClientRect().width)), notionApp: document.querySelectorAll('a[href*="app.notion.com"]').length }))) });
  await site.harvest(page);
}
add("팀 카드 1장, 1440 폭에서 카드 폭 480 이하, 두 번째 팀원 노션 링크 0", team.every((t) => t.cards.length === 1 && t.cards[0] <= 480 && t.cards[0] > 300 && t.notionApp === 0), team);

const log = await site.close();
// 6) 에서 일부러 돌려준 500 응답의 브라우저 기록 줄은 뺍니다
const consoleOther = log.console.filter((m) => !/status of 500/.test(m));
add("127.0.0.1 밖 요청 0, CSP 위반 0, console error 0(일부러 만든 500 응답 기록 제외), pageerror 0", log.external.length === 0 && log.csp.length === 0 && consoleOther.length === 0 && log.pageErrors.length === 0, log);

// 9) 1.8-3 grep: base·components·site.css 의 팔레트 변수는 1.5 표 예외 줄에만
const PALETTE = /var\(--(navy|white|reef|mist|foam|tide)\)/;
const ALLOWED = [
  /^\.on-dark a:focus-visible/, /^\.t-white /, /^\.h2\.t-white /, /^\.badge-(confirmed|review|notfound|unchecked|urgent|free) /,
  /^\.btn-(primary|secondary)-dark(:hover)? /, /^\.bw-dot /, /^\.mock-prompt-text /, /^  background: var\(--c-num-bg\); color: var\(--white\);/,
];
const grepHits = [];
for (const f of ["base.css", "components.css", "site.css"]) {
  fs.readFileSync(path.join(SITE, "src", "styles", f), "utf8").split("\n").forEach((l, i) => {
    if (PALETTE.test(l) && !ALLOWED.some((re) => re.test(l))) grepHits.push(`${f}:${i + 1}: ${l.trim().slice(0, 100)}`);
  });
}
add("1.8-3: base·components·site.css 에 var(--navy|white|reef|mist|foam|tide) 가 1.5 표 예외 줄 말고 0건", grepHits.length === 0, grepHits);

save("theme.json", { ...summary("theme", checks), firstPaint });
