// 사이트 안 이동 시험 (ADR-1, ADR-2): 섹션 이동은 해시를 바꾸지 않고 스크롤, v1 경로는 여울 섹션으로
import { openSite, save, summary } from "./common.mjs";

const site = await openSite();
const checks = [];
const page = await site.page({ viewport: { width: 1440, height: 900 } });
const inView = (id) => page.evaluate((i) => { const r = document.getElementById(i).getBoundingClientRect(); const hd = document.querySelector("header.hd").getBoundingClientRect(); return { top: Math.round(r.top), hdBottom: Math.round(hd.bottom), hash: location.hash }; }, id);
// HP-FE-05 FL-9: 고정 헤더라 섹션 위 끝은 화면 맨 위(0)가 아니라 헤더 아래 끝(scroll-padding-top = --hd-h, 1440 에서 72px)에 맞춰 멈춥니다
const atHeader = (r) => Math.abs(r.top - r.hdBottom) <= 2 && r.hdBottom === 72;

for (const [hash, id] of [["pricing", "pricing"], ["feature-shadow", "checks"], ["feature-pii", "checks"], ["feature-report", "checks"]]) {
  await site.goto(page, hash);
  await page.waitForTimeout(300);
  const r = await inView(id);
  checks.push({ id: `#${hash} → 여울 화면 #${id} 섹션으로 스크롤, 해시 유지 (v3: FL-9 헤더 아래 끝)`, pass: atHeader(r) && r.hash === `#${hash}`, detail: r });
}
for (const [label, from, sel, id, expectHash] of [
  ["여울 히어로 점검 흐름 보기", "product", "main a:has-text('점검 흐름 보기')", "flow", "#product"],
  ["푸터 점검 항목", "home", "footer a:text-is('점검 항목')", "checks", "#product"],
  ["푸터 회사 소개", "product", "footer a:text-is('회사 소개')", "company", "#home"],
  ["여울 마무리 회사 소개", "product", ".closing a:has-text('회사 소개')", "company", "#home"],
  ["홈 점검 항목 자세히 보기", "home", "main a:has-text('점검 항목 자세히 보기')", "checks", "#product"],
]) {
  await site.goto(page, from);
  await page.locator(sel).first().click();
  await page.waitForTimeout(1200);
  const r = await inView(id);
  checks.push({ id: `${label} → #${id} 로 스크롤, 해시 ${expectHash} (v3: FL-9 헤더 아래 끝)`, pass: atHeader(r) && r.hash === expectHash, detail: r });
}
// 브라우저 뒤로 가기: 해시 이동 기록을 따라 화면이 바뀜
await site.goto(page, "home");
await page.click("header nav a:text-is('여울')");
await page.waitForTimeout(300);
await page.goBack();
await page.waitForTimeout(400);
const back = await page.evaluate(() => ({ hash: location.hash, h1: document.querySelector("h1").innerText }));
checks.push({ id: "뒤로 가기 → 홈 화면", pass: back.hash === "#home", detail: back });

// ---- HP-FE-05 ----
// 언어 전환 (AC-H7): 버튼 누르면 en, html lang, 버튼 글자·lang, 초점 유지, 숨은 알림 2.12, 탭 제목·설명, 새로고침 뒤 유지, 다시 누르면 ko
{
  const { COPY } = await import("../src/content/copy.js").catch(() => ({ COPY: null }));
  const p2 = await site.page({ viewport: { width: 1440, height: 900 } });
  await site.goto(p2, "faq");
  const read = () => p2.evaluate(() => ({ lang: document.documentElement.lang, dataLang: document.documentElement.dataset.lang, btn: document.querySelector(".hd-lang").innerText, btnLang: document.querySelector(".hd-lang").getAttribute("lang"),
    focus: document.activeElement === document.querySelector(".hd-lang"), live: document.querySelector("header [role=status]").innerText, title: document.title, desc: document.querySelector('meta[name="description"]').content,
    stored: localStorage.getItem("saegyeol-lang-v1"), aria: [document.querySelector(".hd-lang").hasAttribute("aria-label"), document.querySelector(".hd-lang").hasAttribute("aria-pressed")] }));
  const before = await read();
  await p2.focus(".hd-lang");
  await p2.keyboard.press("Enter");
  await p2.waitForTimeout(200);
  const en = await read();
  await p2.reload();
  await p2.waitForSelector("#main");
  await p2.waitForTimeout(250);
  const reloaded = await read();
  await p2.click(".hd-lang");
  await p2.waitForTimeout(200);
  const back = await read();
  const EN = COPY ? COPY.en : null, KO = COPY ? COPY.ko : null;
  const ok = !!EN && before.lang === "ko" && before.btn === KO.common.langToggle && before.btnLang === "en" && before.live === ""
    && en.lang === "en" && en.dataLang === "en" && en.btn === "한국어" && en.btnLang === "ko" && en.focus && en.live === EN.common.langChanged && en.title === EN.pages.faq[0] && en.desc === EN.pages.faq[1] && en.stored === "en"
    && reloaded.lang === "en" && reloaded.btn === "한국어" && back.lang === "ko" && back.btn === KO.common.langToggle && back.live === KO.common.langChanged && back.title === KO.pages.faq[0] && back.stored === "ko"
    && [before, en].every((x) => !x.aria[0] && !x.aria[1]);
  checks.push({ id: "언어 버튼: en 전환 → html lang·data-lang en, 버튼 글자·lang 바뀜, 초점 유지, 숨은 알림 2.12, 탭 제목·설명 영어, 새로고침 뒤 유지, 다시 누르면 ko (HP-FE-05 AC-H7)", pass: ok, detail: { before, en, reloaded, back } });
}
// FL-4: ?lang=en 은 읽지 않음(저장값 없으면 한국어)
{
  const p3 = await site.page({ viewport: { width: 1440, height: 900 } });
  await p3.goto(`${site.origin}/?lang=en#home`);
  await p3.waitForSelector("#main");
  const r = await p3.evaluate(() => ({ lang: document.documentElement.lang, btn: document.querySelector(".hd-lang").innerText }));
  checks.push({ id: "/?lang=en#home 으로 열어도 저장값이 없으면 한국어 (HP-FE-05 FL-4, 영어 주소 없음은 의도)", pass: r.lang === "ko" && r.btn === "En", detail: r });
}
// FL-9 고정 헤더: sticky·top 0, 스크롤 뒤 data-scrolled, 앵커 이동 뒤 섹션 위 끝이 헤더 아래(가림 없음), 낮은 화면(479 이하)에서 static
{
  const p4 = await site.page({ viewport: { width: 1440, height: 900 } });
  await site.goto(p4, "home");
  const s0 = await p4.evaluate(() => { const h = document.querySelector("header.hd"); const cs = getComputedStyle(h); return { position: cs.position, top: cs.top, scrolled: h.dataset.scrolled, z: cs.zIndex, height: h.getBoundingClientRect().height }; });
  await p4.evaluate(() => window.scrollTo(0, 600));
  await p4.waitForTimeout(300);
  const s1 = await p4.evaluate(() => { const h = document.querySelector("header.hd"); return { scrolled: h.dataset.scrolled, top: Math.round(h.getBoundingClientRect().top), shadow: getComputedStyle(h).boxShadow }; });
  await site.goto(p4, "product");
  await p4.click("footer a[href='#product']:has-text('점검 항목')");
  await p4.waitForTimeout(1200);
  const anchor = await p4.evaluate(() => ({ sec: Math.round(document.getElementById("checks").getBoundingClientRect().top), h2: Math.round(document.querySelector("#checks h2").getBoundingClientRect().top), hd: Math.round(document.querySelector("header.hd").getBoundingClientRect().bottom) }));
  await p4.setViewportSize({ width: 1440, height: 470 });
  await p4.waitForTimeout(200);
  const low = await p4.evaluate(() => ({ position: getComputedStyle(document.querySelector("header.hd")).position, pad: getComputedStyle(document.documentElement).scrollPaddingTop }));
  checks.push({ id: "헤더 position sticky·top 0·z 40, 스크롤 뒤 data-scrolled=true(그림자), #product → #checks 이동 뒤 섹션 위 끝이 헤더 아래(가림 없음), 보이는 높이 479 이하에서 static (HP-FE-05 FL-9, AC-H2)",
    pass: s0.position === "sticky" && s0.top === "0px" && s0.scrolled === "false" && s0.z === "40" && s0.height === 72 && s1.scrolled === "true" && s1.top === 0 && s1.shadow.includes("24px")
      && anchor.sec >= anchor.hd - 1 && anchor.h2 > anchor.hd && low.position === "static" && low.pad === "0px",
    detail: { s0, s1, anchor, low } });
}
// FL-8 스냅 값 (design-spec 4.2, M-4 행): PC 홈 data-snap ∈ {mandatory, proximity}, 문의 none, 여울·FAQ proximity, 법률 none, 모바일 홈 proximity, 움직임 줄이기에서 computed none
{
  const p5 = await site.page({ viewport: { width: 1440, height: 900 } });
  const snap = async (h) => { await site.goto(p5, h); await p5.waitForTimeout(300); return p5.evaluate(() => ({ snap: document.documentElement.dataset.snap, auto: document.documentElement.dataset.snapAuto || null, css: getComputedStyle(document.documentElement).scrollSnapType })); };
  const pc = { home: await snap("home"), team: await snap("team"), product: await snap("product"), faq: await snap("faq"), contact: await snap("contact"), privacy: await snap("privacy"), terms: await snap("terms") };
  await p5.setViewportSize({ width: 390, height: 844 });
  const mobileHome = await snap("home");
  const p6 = await site.page({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await site.goto(p6, "product");
  const reduced = await p6.evaluate(() => ({ snap: document.documentElement.dataset.snap, css: getComputedStyle(document.documentElement).scrollSnapType }));
  // computed 값: proximity 는 기본값이라 "y" 로만 나옴
  const cssOf = (v) => (v === "none" ? "none" : v === "proximity" ? "y" : `y ${v}`);
  const ok = ["mandatory", "proximity"].includes(pc.home.snap) && pc.home.auto === pc.home.snap && ["mandatory", "proximity"].includes(pc.team.snap)
    && pc.product.snap === "proximity" && pc.faq.snap === "proximity" && pc.contact.snap === "none" && pc.privacy.snap === "none" && pc.terms.snap === "none"
    && Object.values(pc).every((x) => x.css === cssOf(x.snap)) && mobileHome.snap === "proximity" && reduced.snap === "proximity" && reduced.css === "none";
  checks.push({ id: "스냅: PC 홈·팀 자동(mandatory|proximity, data-snap-auto 같음), 여울·FAQ proximity, 문의·처리방침·약관 none, 모바일 홈 proximity, 움직임 줄이기에서 computed none (HP-FE-05 FL-8, AC-H4)", pass: ok, detail: { pc, mobileHome, reduced } });
}
// 지시 8 채우기 (design-spec 5장, AC-H6): 대상 규칙에 background: 축약형 0, 지울 호버 규칙(배경 바꾸는 :hover) 0, hover·focus-visible 에서 background-size 100% 100%, 움직임 줄이기에서 transition none
{
  const fs = await import("node:fs");
  const pathMod = await import("node:path");
  const { SITE } = await import("./common.mjs");
  const TARGET = /^\.(btn|btn-primary|btn-secondary|btn-primary-dark|btn-secondary-dark|submit|hd-lang|hd-toggle)(?![\w-])/;
  const shorthand = [], hoverBg = [];
  for (const f of ["components.css", "site.css"]) {
    const css = fs.readFileSync(pathMod.join(SITE, "src", "styles", f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const sels = m[1].split(",").map((x) => x.trim());
      if (!sels.some((x) => TARGET.test(x))) continue;
      if (/(^|[;\s])background\s*:/.test(m[2])) shorthand.push(`${f}: ${m[1].trim()}`);
      if (sels.some((x) => TARGET.test(x) && /:hover/.test(x)) && /background(-color|-image)?\s*:/.test(m[2])) hoverBg.push(`${f}: ${m[1].trim()}`);
    }
  }
  const p7 = await site.page({ viewport: { width: 1440, height: 900 } });
  const fill = [];
  for (const [h, sel] of [["home", "main .btn-primary"], ["home", "main .btn-secondary"], ["faq", ".closing .btn-primary-dark"], ["faq", ".closing .btn-secondary-dark"], ["contact", "#cf-form .submit"], ["home", "header .hd-lang"], ["home", "header .hd-toggle"]]) {
    await site.goto(p7, h);
    const loc = p7.locator(sel).first();
    await loc.scrollIntoViewIfNeeded();
    await loc.hover();
    await p7.waitForTimeout(350);
    const hover = await loc.evaluate((e) => getComputedStyle(e).backgroundSize);
    await p7.mouse.move(1, 1);
    await p7.waitForTimeout(350);
    const rest = await loc.evaluate((e) => getComputedStyle(e).backgroundSize);
    await loc.focus();
    await p7.keyboard.press("Shift+Tab");
    await p7.keyboard.press("Tab");
    await p7.waitForTimeout(350);
    const focus = await loc.evaluate((e) => ({ size: getComputedStyle(e).backgroundSize, fv: e.matches(":focus-visible") }));
    fill.push({ sel, hover, rest, focus });
  }
  const p8 = await site.page({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await site.goto(p8, "home");
  const rm = await p8.evaluate(() => [".btn-primary", ".hd-lang", ".hd-toggle"].map((s) => getComputedStyle(document.querySelector(s)).transitionDuration));
  checks.push({ id: "채우기: 대상 규칙 background 축약형 0, 배경 바꾸는 호버 규칙 0, 대상 7종 hover·focus-visible 에서 background-size 100% 100%·기본 0%, 움직임 줄이기에서 transition 0s (HP-FE-05 지시 8, AC-H6)",
    pass: shorthand.length === 0 && hoverBg.length === 0 && fill.length === 7 && fill.every((x) => x.hover === "100% 100%" && x.rest === "0% 100%" && x.focus.fv && x.focus.size === "100% 100%") && rm.every((d) => /^0s(, 0s)*$/.test(d)),
    detail: { shorthand, hoverBg, fill, rm } });
}

const log = await site.close();
checks.push({ id: "127.0.0.1 밖 요청 0, console error 0", pass: log.external.length === 0 && log.console.length === 0, detail: log });
save("nav.json", summary("nav", checks));
