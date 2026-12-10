// 반응형 시험 (acceptance "반응형", QA 18 확인 기준): 화면 7개 × 390~1440 10px 간격 + 783·784 에서 가로 넘침 0건,
// 783px 에서 #checks 카드 배치, 784px 에서 표 배치. HP-FE-02: 라이트·다크 두 모드에서 모두 봅니다(DSN-20261205-01 1.8).
import fs from "node:fs";
import path from "node:path";
import { openSite, save, summary, EVIDENCE } from "./common.mjs";

const SCREENS = ["home", "product", "faq", "contact", "team", "privacy", "terms"];
const widths = [];
for (let w = 390; w <= 1440; w += 10) widths.push(w);
widths.push(783, 784);
widths.sort((a, b) => a - b);

const THEMES = ["light", "dark"];
const site = await openSite();
const checks = [];
const overflow = [];
const applied = [];
for (const theme of THEMES) {
const ctx = await site.context({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript((t) => { try { if (location.protocol === "http:") localStorage.setItem("saegyeol-theme-v3", t); } catch { /* about:blank */ } }, theme);
const page = await ctx.newPage();
for (const s of SCREENS) {
  await site.goto(page, s);
  for (const w of widths) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(30);
    const r = await page.evaluate(() => {
      const d = document.documentElement;
      const wide = [];
      if (d.scrollWidth > d.clientWidth) {
        for (const el of document.querySelectorAll("body *")) {
          const b = el.getBoundingClientRect();
          if (b.right > d.clientWidth + 0.5 && b.width > 0) wide.push(`${el.tagName.toLowerCase()}.${el.className}`.slice(0, 60));
          if (wide.length > 4) break;
        }
      }
      return { sw: d.scrollWidth, cw: d.clientWidth, wide };
    });
    if (r.sw > r.cw) overflow.push({ theme, screen: s, width: w, ...r });
  }
  applied.push({ theme, s, attr: await page.evaluate(() => document.documentElement.getAttribute("data-theme")) });
}
}
checks.push({ id: `가로 넘침 0건 (화면 7 × 폭 ${widths.length}개 × 모드 2)`, pass: overflow.length === 0 && applied.every((a) => a.attr === a.theme), detail: { overflow: overflow.slice(0, 20), applied: applied.filter((a) => a.attr !== a.theme) } });
const page = await site.page({ viewport: { width: 1440, height: 900 } });

const layout = {};
for (const w of [783, 784]) {
  await page.setViewportSize({ width: w, height: 900 });
  await site.goto(page, "product");
  layout[w] = await page.evaluate(() => ({
    cards: getComputedStyle(document.querySelector(".checks-cards")).display,
    table: getComputedStyle(document.querySelector(".checks-table")).display,
  }));
  await page.locator("#checks").screenshot({ path: path.join(EVIDENCE, "screens", `checks-${w}.png`) }); // 이미지 이름: checks-783.png, checks-784.png (증거 스크린샷)
}
checks.push({ id: "783px #checks 카드 배치", pass: layout[783].cards !== "none" && layout[783].table === "none", detail: layout[783] });
checks.push({ id: "784px #checks 표 배치", pass: layout[784].cards === "none" && layout[784].table !== "none", detail: layout[784] });
// ---- HP-FE-05 측정 M-1~M-8 (명세 4장, 기준 7장 K-1·K-2: Chromium headless, deviceScaleFactor 1, 글꼴 로드 뒤, 라이트, 한국어. M-7 은 영어) ----
const MEASURE = path.join(EVIDENCE, "measure");
fs.mkdirSync(MEASURE, { recursive: true });
fs.mkdirSync(path.join(EVIDENCE, "screens"), { recursive: true });
const putM = (id, data) => fs.writeFileSync(path.join(MEASURE, `${id}.json`), JSON.stringify(data, null, 1));
async function openAt(w, h, hash, { lang = null, theme = null } = {}) {
  const ctx = await site.context({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await ctx.addInitScript(([l, t]) => { try { if (location.protocol === "http:") { if (l) localStorage.setItem("saegyeol-lang-v1", l); if (t) localStorage.setItem("saegyeol-theme-v3", t); } } catch { /* */ } }, [lang, theme]);
  const pg = await ctx.newPage();
  await site.goto(pg, hash);
  await pg.evaluate(() => document.fonts.ready);
  await pg.evaluate(() => window.scrollTo(0, 0));
  await pg.waitForTimeout(300);
  return pg;
}
// M-1: PC 4화면 첫 화면(스크롤 0)에서 목업 아래 설명(.mock-note) 아래 끝 <= 화면 높이 - 16
{
  const PCS = [["PC-A", 1536, 701], ["PC-B", 1440, 789], ["PC-C", 1366, 657], ["PC-D", 1920, 969]];
  const rows = [];
  for (const [name, w, h] of PCS) {
    const pg = await openAt(w, h, "home");
    const bottom = await pg.evaluate(() => document.querySelector(".mock-note").getBoundingClientRect().bottom);
    rows.push({ name, w, h, noteBottom: Math.round(bottom * 10) / 10, limit: h - 16, ok: bottom <= h - 16 });
    if (name === "PC-A" || name === "PC-C") {
      await pg.screenshot({ path: path.join(EVIDENCE, "screens", `M1-${name}-home-light.png`) }); // 이미지 이름: M1-PC-A-home-light.png, M1-PC-C-home-light.png (증거 스크린샷)
      const dk = await openAt(w, h, "home", { theme: "dark" });
      await dk.screenshot({ path: path.join(EVIDENCE, "screens", `M1-${name}-home-dark.png`) }); // 이미지 이름: M1-PC-A-home-dark.png, M1-PC-C-home-dark.png (증거 스크린샷)
    }
  }
  putM("M-1", rows);
  checks.push({ id: "M-1 PC-A 1536×701·PC-B 1440×789·PC-C 1366×657·PC-D 1920×969 첫 화면에서 목업 아래 설명 아래 끝 <= 화면 높이 - 16 (HP-FE-05 지시 3)", pass: rows.every((r) => r.ok), detail: rows });
}
// M-2: 1440×789 600px 목업 안 칩 묶음, 발견 설명, 요청문 첫 문장이 각각 한 줄
{
  const pg = await openAt(1440, 789, "home");
  const m = await pg.evaluate(() => {
    const lines = (rects) => new Set([...rects].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size;
    const chips = document.querySelector(".mock-chips");
    const chipTops = new Set([...chips.children].map((c) => Math.round(c.getBoundingClientRect().top))).size;
    const fb = document.querySelector(".mock-fb");
    const fbRange = document.createRange(); fbRange.selectNodeContents(fb);
    const pt = document.querySelector(".mock-prompt-text").firstChild;
    const end = pt.textContent.indexOf("\n");
    const pr = document.createRange(); pr.setStart(pt, 0); pr.setEnd(pt, end);
    return { mockWidth: Math.round(document.querySelector(".mock").getBoundingClientRect().width), chipsLines: chipTops, findingLines: lines(fbRange.getClientRects()), promptFirstLines: lines(pr.getClientRects()) };
  });
  putM("M-2", m);
  checks.push({ id: "M-2 1440×789 목업(600px) 안 칩 묶음·발견 설명·요청문 첫 문장 각 1줄 (design-spec 3.3)", pass: m.mockWidth === 600 && m.chipsLines === 1 && m.findingLines === 1 && m.promptFirstLines === 1, detail: m });
}
// M-3: MO-B 390×844 목업 감싸개 높이 <= 744 (MO-A 360×640 은 기록만, 리더 결정 L-5)
{
  const rows = [];
  for (const [name, w, h] of [["MO-B", 390, 844], ["MO-A", 360, 640]]) {
    const pg = await openAt(w, h, "home");
    const mh = await pg.evaluate(() => document.querySelector(".mock-wrap").getBoundingClientRect().height);
    rows.push({ name, w, h, mockWrapHeight: Math.round(mh * 10) / 10, limit: name === "MO-B" ? h - 100 : null });
    if (name === "MO-B") await pg.screenshot({ path: path.join(EVIDENCE, "screens", "M3-MO-B-home-390.png") }); // 이미지 이름: M3-MO-B-home-390.png (증거 스크린샷)
  }
  putM("M-3", rows);
  checks.push({ id: "M-3 MO-B 390×844 목업 감싸개 높이 <= 744 (MO-A 360×640 은 measure/M-3.json 기록만)", pass: rows[0].mockWrapHeight <= 744, detail: rows });
}
// M-4 (기록만): PC-A·PC-C 홈·팀 열고 300ms 뒤 data-snap-auto
{
  const rows = [];
  for (const [name, w, h] of [["PC-A", 1536, 701], ["PC-C", 1366, 657]]) for (const hash of ["home", "team"]) {
    const pg = await openAt(w, h, hash);
    rows.push({ name, hash, ...(await pg.evaluate(() => ({ snap: document.documentElement.dataset.snap, auto: document.documentElement.dataset.snapAuto, secs: [...document.querySelectorAll("main .sec")].map((x) => Math.round(x.getBoundingClientRect().height)), room: innerHeight - parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--hd-h")) }))) });
  }
  putM("M-4", rows);
  // M-5: 이 환경에 사파리가 없어 측정 불가. QA·대표 실기기로 넘김
  putM("M-5", { status: "측정 불가", reason: "작업 환경에 Safari 17 이 없음(Chromium headless 만). QA·대표 실기기 확인으로 넘김" });
  // M-6 (기록만, Chromium 근사, Ctrl+F UI 아님): mandatory 로 정해진 화면에서 window.find 뒤 선택 범위가 뷰포트 안인지
  const m6 = [];
  for (const r of rows.filter((x) => x.auto === "mandatory")) {
    const [w, h] = r.name === "PC-A" ? [1536, 701] : [1366, 657];
    const pg = await openAt(w, h, r.hash);
    const out = await pg.evaluate(() => {
      const secs = [...document.querySelectorAll("main .sec")];
      const last = secs[secs.length - 1];
      const word = (last.querySelector("p, h2, h3") || last).innerText.trim().split(/\s+/).slice(0, 3).join(" ");
      const found = window.find(word);
      return { word, found };
    });
    await pg.waitForTimeout(600);
    const pos = await pg.evaluate(() => { const s = getSelection(); if (!s.rangeCount) return null; const b = s.getRangeAt(0).getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), vh: innerHeight, inView: b.top >= 0 && b.bottom <= innerHeight }; });
    m6.push({ name: r.name, hash: r.hash, ...out, pos, note: "Chromium 근사, Ctrl+F UI 아님" });
  }
  putM("M-6", m6.length ? m6 : { note: "PC-A·PC-C 에서 mandatory 로 정해진 화면 없음(M-4), 측정 대상 없음", m4: rows.map((x) => [x.name, x.hash, x.auto]) });
}
// M-7: 영어 화면 360×640 헤더 높이 101 이하(2줄+선), 가로 넘침 없음
{
  const pg = await openAt(360, 640, "home", { lang: "en" });
  const m = await pg.evaluate(() => ({ lang: document.documentElement.lang, header: Math.round(document.querySelector("header.hd").getBoundingClientRect().height * 10) / 10, scrollWidth: document.documentElement.scrollWidth, navTops: new Set([...document.querySelectorAll(".hd-link")].map((a) => Math.round(a.getBoundingClientRect().top))).size }));
  await pg.screenshot({ path: path.join(EVIDENCE, "screens", "M7-360-en-header.png"), clip: { x: 0, y: 0, width: 360, height: 160 } }); // 이미지 이름: M7-360-en-header.png (증거 스크린샷)
  putM("M-7", m);
  checks.push({ id: "M-7 영어 화면 360×640 헤더 높이 <= 101px(2줄, 메뉴 한 줄), scrollWidth <= 360", pass: m.lang === "en" && m.header <= 101 && m.scrollWidth <= 360 && m.navTops === 1, detail: m });
}

const log = await site.close();
checks.push({ id: "127.0.0.1 밖 요청 0", pass: log.external.length === 0, detail: log.external });
save("responsive.json", summary("responsive", checks));
