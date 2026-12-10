// 접근성 시험 (acceptance "접근성", 명세 7-2). 대비 검사는 QA contrast2.py 의 CON 함수를 그대로 옮겼습니다.
// HP-FE-02 (DSN-20261205-01 1.8): 라이트·다크 두 모드에서 모두 돌립니다. 모드는 저장값(saegyeol-theme-v3)을 미리 넣어 고릅니다.
// 라이트 고정 영역(목업, 캡처 틀, 알림 면)은 계산된 색 그대로 재므로 라이트 기준으로 잽니다.
import { openSite, save, summary } from "./common.mjs";
import { common } from "../src/content/copy.ko.js";

const SCREENS = ["home", "product", "faq", "contact", "team", "privacy", "terms"];
const NAV_FOR = { product: "product", faq: "faq", contact: "contact" };
const CON = `() => {
 function lum(c){const m=c.match(/[\\d.]+/g); if(!m) return null; const [r,g,b,a]=m.map(Number); if(a===0) return null;
  return [r,g,b].map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}).reduce((s,v,i)=>s+v*[0.2126,0.7152,0.0722][i],0);}
 function bg(el){while(el){const c=getComputedStyle(el).backgroundColor; const m=c.match(/[\\d.]+/g); if(m && (m.length<4||Number(m[3])>0.5)) return c; el=el.parentElement;} return 'rgb(255,255,255)';}
 const bad=[]; const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 while(w.nextNode()){const t=w.currentNode; if(!t.textContent.trim()) continue; const el=t.parentElement; const cs=getComputedStyle(el);
  if(cs.visibility==='hidden'||cs.display==='none') continue;
  const L1=lum(cs.color), L2=lum(bg(el)); if(L1==null||L2==null) continue; const r=(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);
  const fs=parseFloat(cs.fontSize), fw=parseInt(cs.fontWeight); const large= fs>=24 || (fs>=18.66&&fw>=700);
  if(r < (large?3:4.5)) bad.push(t.textContent.trim().slice(0,30)+' '+r.toFixed(2)+' '+cs.color+' on '+bg(el));}
 return bad.slice(0,15);}`;

// 비텍스트 대비(UI 경계 3:1, WCAG 1.4.11): 입력칸·파일 칸·보조 버튼 테두리, 주 버튼 면을 놓인 면과 비교
const UI = `() => {
 function rgb(c){const m=c.match(/[\\d.]+/g); return m?m.map(Number):null;}
 function lum(c){const m=rgb(c); if(!m||m[3]===0) return null; return m.slice(0,3).map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}).reduce((s,v,i)=>s+v*[0.2126,0.7152,0.0722][i],0);}
 function bg(el){while(el){const c=getComputedStyle(el).backgroundColor; const m=rgb(c); if(m && (m.length<4||m[3]>0.5)) return c; el=el.parentElement;} return 'rgb(255,255,255)';}
 const ratio=(a,b)=>{const x=lum(a),y=lum(b); if(x==null||y==null) return null; return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);};
 const out=[];
 for(const el of document.querySelectorAll('.input, .dz-box, .btn-secondary, .btn-primary, .submit')){
  const cs=getComputedStyle(el); if(cs.display==='none'||!el.getClientRects().length) continue;
  const outer=bg(el.parentElement);
  const edge = (el.matches('.btn-primary, .submit')) ? cs.backgroundColor : cs.borderTopColor;
  const r=ratio(edge, outer); out.push({cls:el.className.split(' ').slice(0,2).join('.'), edge, outer, r: r && Number(r.toFixed(2))});
 }
 return out;}`;

const THEMES = ["light", "dark"];
const site = await openSite();
const checks = [];
const detail = { skip: [], landmarks: [], tab: [], sizes: [], contrast: [], ui: [] };

for (const theme of THEMES) for (const w of [1440, 390]) {
  const ctx = await site.context({ viewport: { width: w, height: 900 } });
  await ctx.addInitScript((t) => { try { if (location.protocol === "http:") localStorage.setItem("saegyeol-theme-v3", t); } catch { /* about:blank */ } }, theme);
  const page = await ctx.newPage();
  for (const s of SCREENS) {
    await site.goto(page, s);
    // 첫 Tab 정지점, Enter 뒤 초점, 해시 변화 없음
    const hash0 = await page.evaluate(() => location.hash);
    await page.keyboard.press("Tab");
    const first = await page.evaluate(() => document.activeElement.innerText);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
    const after = await page.evaluate(() => ({ inMain: document.getElementById("main").contains(document.activeElement), hash: location.hash }));
    detail.skip.push({ theme, w, s, first, ...after, hash0 });

    // 랜드마크, h1, aria-current
    const lm = await page.evaluate(() => ({
      header: document.querySelectorAll("header").length,
      nav: [...document.querySelectorAll("nav")].map((n) => n.getAttribute("aria-label")),
      main: document.querySelectorAll("main#main").length,
      footer: document.querySelectorAll("footer").length,
      h1: document.querySelectorAll("h1").length,
      current: [...document.querySelectorAll("[aria-current='page']")].map((a) => a.getAttribute("href")),
      roleTable: document.querySelectorAll("[role=table]").length,
      thScope: [...document.querySelectorAll("#checks th")].map((t) => t.getAttribute("scope")),
      newWin: [...document.querySelectorAll("a[target=_blank]")].map((a) => ({ name: a.getAttribute("aria-label") || a.innerText, rel: a.rel })),
      pressed: document.querySelector("header button[aria-pressed]")?.getAttribute("aria-pressed"),
      toggleLabel: document.querySelector("header button[aria-pressed]")?.getAttribute("aria-label"),
      dataTheme: document.documentElement.getAttribute("data-theme"),
    }));
    detail.landmarks.push({ theme, w, s, ...lm });

    // 크기: 머리 링크·버튼 44px, 버튼 44px, 푸터 법률 링크 24px
    const sz = await page.evaluate(() => {
      const h = (sel) => [...document.querySelectorAll(sel)].map((e) => Math.round(e.getBoundingClientRect().height * 10) / 10);
      return { header: h("header a, header button"), buttons: h("main .btn, main button, .closing .btn"), legal: h(".ft-legal") };
    });
    detail.sizes.push({ theme, w, s, ...sz });

    // Tab 전체 순회: 초점 표시(outline 2px 이상)
    await page.evaluate(() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
    await site.goto(page, s);
    const seen = [];
    for (let i = 0; i < 120; i++) {
      await page.keyboard.press("Tab");
      const f = await page.evaluate(() => {
        const a = document.activeElement;
        if (!a || a === document.body) return null;
        let el = a;
        if (a.type === "file") el = a.closest(".dz").querySelector(".dz-box");
        const cs = getComputedStyle(el);
        // 초점 링 대비: 링 색과 링이 그려지는 바깥 면(부모 쪽 첫 불투명 배경) 3:1 이상
        const lum = (c) => { const m = c.match(/[\d.]+/g); if (!m) return null; return m.slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((s2, v, i) => s2 + v * [0.2126, 0.7152, 0.0722][i], 0); };
        let p = el.parentElement, back = "rgb(255, 255, 255)";
        while (p) { const c = getComputedStyle(p).backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m.length < 4 || Number(m[3]) > 0.5)) { back = c; break; } p = p.parentElement; }
        const L1 = lum(cs.outlineColor), L2 = lum(back);
        const ring = L1 == null || L2 == null ? null : Number(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)).toFixed(2));
        return { tag: a.tagName.toLowerCase(), id: a.id, text: (a.getAttribute("aria-label") || a.innerText || a.name || "").slice(0, 30), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, back, ring, ok: cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2 && ring != null && ring >= 3 };
      });
      if (!f) break;
      const key = `${f.tag}#${f.id}:${f.text}`;
      if (seen.length && seen[0].key === key) break;
      seen.push({ key, ...f });
    }
    detail.tab.push({ theme, w, s, stops: seen.length, bad: seen.filter((x) => !x.ok) });

    if (w === 1440 || w === 390) {
      const bad = await page.evaluate(`(${CON})()`);
      const ui = await page.evaluate(`(${UI})()`);
      await page.keyboard.press("Tab");
      const bad2 = await page.evaluate(`(${CON})()`);
      detail.contrast.push({ theme, w, s, fails: bad, skipFocusedFails: bad2 });
      detail.ui.push({ theme, w, s, items: ui.length, fails: ui.filter((x) => x.r == null || x.r < 3) });
    }
    // 오류 상태(빈 칸 제출)도 대비를 잽니다 (DSN-20261205-01 1.8-5)
    if (s === "contact") {
      await page.click("#cf-form button[type=submit]");
      await page.waitForTimeout(150);
      const errFails = await page.evaluate(`(${CON})()`);
      const errUi = await page.evaluate(`(${UI})()`);
      const errs = await page.evaluate(() => [...document.querySelectorAll(".field-err")].map((e) => ({ icon: !!e.querySelector("svg"), text: e.innerText.trim().length > 0 })));
      detail.contrast.push({ theme, w, s: "contact-error", fails: errFails, skipFocusedFails: [], errs });
      detail.ui.push({ theme, w, s: "contact-error", items: errUi.length, fails: errUi.filter((x) => x.r == null || x.r < 3) });
    }
  }
}

// ---- HP-FE-05 ----
const v3 = {};
{
  const pg = await site.page({ viewport: { width: 1440, height: 900 } });
  // 첫 그림부터 있는 토스트 알림 자리 두 개(비어 있고 자리 차지 없음)
  await pg.goto(`${site.origin}/#home`);
  await pg.waitForSelector("#main");
  v3.slots = await pg.evaluate(() => {
    const r = document.querySelector(".toast-region");
    return r ? { status: r.querySelectorAll(":scope > [role=status]").length, alert: r.querySelectorAll(":scope > [role=alert]").length, empty: r.innerText.trim() === "", h: Math.round(r.getBoundingClientRect().height), inMain: !!r.closest("main"), afterFooter: !!(document.querySelector("footer").compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING) } : null;
  });
  // 언어 버튼 이름 = 보이는 글자, 구분선 aria-hidden, 본문 바로가기 z-index > 헤더
  v3.header = await pg.evaluate(() => {
    const b = document.querySelector(".hd-lang");
    const skip = document.querySelector(".skip"), hd = document.querySelector("header.hd");
    return { name: b.innerText, label: b.getAttribute("aria-label"), lang: b.getAttribute("lang"), sep: document.querySelector(".hd-sep").getAttribute("aria-hidden"), skipZ: Number(getComputedStyle(skip).zIndex), hdZ: Number(getComputedStyle(hd).zIndex) };
  });
  // Tab 순서 (design-spec 1.6): 본문 바로가기 → 로고 → 여울 → 자주 묻는 질문 → 문의 → 언어 → 다크 모드 (→ main 안). PC·모바일 같음
  v3.tab = {};
  for (const w of [1440, 390]) {
    await pg.setViewportSize({ width: w, height: 900 });
    await site.goto(pg, "home");
    const order = [];
    for (let i = 0; i < 7; i++) {
      await pg.keyboard.press("Tab");
      order.push(await pg.evaluate(() => { const a = document.activeElement; return a.classList.contains("skip") ? "skip" : a.classList.contains("brand") ? "brand" : a.classList.contains("hd-link") ? a.getAttribute("href") : a.classList.contains("hd-lang") ? "lang" : a.classList.contains("hd-toggle") ? "theme" : a.tagName; }));
    }
    v3.tab[w] = order;
  }
  // 토스트 닫기 버튼 이름 2.13
  const ctx = await site.context({ viewport: { width: 1440, height: 900 } });
  await ctx.route("**/api/contact", (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" }));
  const tp = await ctx.newPage();
  await site.goto(tp, "contact");
  await tp.fill("#cf-name", "시험 이름");
  await tp.fill("#cf-email", "tester@example.com");
  await tp.fill("#cf-msg", "시험 문의 내용입니다.");
  await tp.click("#cf-form button[type=submit]");
  await tp.waitForSelector(".toast-close");
  v3.close = await tp.evaluate(() => document.querySelector(".toast-close").getAttribute("aria-label"));
  // 영어 화면 법률 본문 감싸개 lang="ko", 안내 상자 1개 / 한국어 화면에는 안내 상자 0
  const ectx = await site.context({ viewport: { width: 1440, height: 900 } });
  await ectx.addInitScript(() => { try { if (location.protocol === "http:") localStorage.setItem("saegyeol-lang-v1", "en"); } catch { /* */ } });
  const ep = await ectx.newPage();
  v3.legal = [];
  for (const r of ["privacy", "terms"]) {
    await site.goto(ep, r);
    v3.legal.push(await ep.evaluate(() => ({ lang: document.documentElement.lang, wrap: document.querySelector("main h1").closest("[lang]").getAttribute("lang"), notes: document.querySelectorAll("main .legal-note").length })));
    await site.goto(pg, r);
    v3.legal.push(await pg.evaluate(() => ({ lang: document.documentElement.lang, wrap: document.querySelector("main h1").closest("[lang]").getAttribute("lang"), notes: document.querySelectorAll("main .legal-note").length })));
  }
}
checks.push({ id: "토스트 알림 자리 role=status·role=alert 상자가 첫 그림부터 있음(비어 있고 높이 0, main 밖 푸터 뒤) (HP-FE-05 FL-7)", pass: !!v3.slots && v3.slots.status === 1 && v3.slots.alert === 1 && v3.slots.empty && v3.slots.h === 0 && !v3.slots.inMain && v3.slots.afterFooter, detail: v3.slots });
checks.push({ id: "언어 버튼 이름 = 보이는 글자(aria-label 없음, lang=en), 구분선 aria-hidden, 본문 바로가기 z-index > 헤더 (HP-FE-05 FL-9)", pass: v3.header.name === common.langToggle && v3.header.label === null && v3.header.lang === "en" && v3.header.sep === "true" && v3.header.skipZ > v3.header.hdZ, detail: v3.header });
const TAB_EXPECT = ["skip", "brand", "#product", "#faq", "#contact", "lang", "theme"];
checks.push({ id: "Tab 순서 본문 바로가기 → 로고 → 여울 → 자주 묻는 질문 → 문의 → 언어 → 다크 모드 (1440·390, design-spec 1.6)", pass: [1440, 390].every((w) => JSON.stringify(v3.tab[w]) === JSON.stringify(TAB_EXPECT)), detail: v3.tab });
checks.push({ id: "토스트 닫기 버튼 이름 2.13 \"알림 닫기\" (HP-FE-05 FL-7)", pass: v3.close === common.toastClose && v3.close === "알림 닫기", detail: v3.close });
checks.push({ id: "법률 본문 감싸개 lang=ko(두 언어), 영어 화면에만 안내 상자 1개 (HP-FE-05 FL-2)", pass: v3.legal.length === 4 && v3.legal.every((x) => x.wrap === "ko" && x.notes === (x.lang === "en" ? 1 : 0)) && v3.legal.filter((x) => x.lang === "en").length === 2, detail: v3.legal });

// 움직임 줄이기
const rm = await site.page({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
await site.goto(rm, "contact");
const anim = await rm.evaluate(() => {
  const d = document.createElement("div"); d.className = "spin"; document.body.appendChild(d);
  return getComputedStyle(d).animationName;
});
const log = await site.close();

checks.push({ id: "모드가 저장값대로 붙음 (light·dark)", pass: detail.landmarks.every((x) => x.dataTheme === x.theme), detail: detail.landmarks.filter((x) => x.dataTheme !== x.theme).map((x) => [x.theme, x.w, x.s, x.dataTheme]) });
checks.push({ id: "첫 Tab 정지점 본문 바로가기, Enter 뒤 초점 #main 안, 해시 변화 없음 (7 × 2폭 × 2모드)", pass: detail.skip.every((x) => x.first === common.skip && x.inMain && x.hash === x.hash0), detail: detail.skip.filter((x) => !(x.first === common.skip && x.inMain && x.hash === x.hash0)) });
checks.push({ id: "랜드마크 header, nav 주 메뉴, main#main, footer", pass: detail.landmarks.every((x) => x.header === 1 && x.nav.includes(common.navLabel) && x.main === 1 && x.footer === 1), detail: null });
checks.push({ id: "화면마다 h1 1개", pass: detail.landmarks.every((x) => x.h1 === 1), detail: detail.landmarks.filter((x) => x.h1 !== 1).map((x) => [x.w, x.s, x.h1]) });
checks.push({ id: "현재 화면 메뉴에만 aria-current, 홈 0개", pass: detail.landmarks.every((x) => (NAV_FOR[x.s] ? x.current.length === 1 && x.current[0] === `#${NAV_FOR[x.s]}` : x.current.length === 0)), detail: detail.landmarks.map((x) => [x.w, x.s, x.current]) });
checks.push({ id: "Tab 전체 순회 초점 표시 없는 정지점 0, 초점 링 2px 이상·놓인 면과 3:1 이상 (2모드)", pass: detail.tab.every((x) => x.bad.length === 0 && x.stops > 5), detail: detail.tab.map((x) => ({ theme: x.theme, w: x.w, s: x.s, stops: x.stops, bad: x.bad })) });
checks.push({ id: "머리 링크·버튼 높이 44px 이상", pass: detail.sizes.every((x) => x.header.every((h) => h >= 44)), detail: detail.sizes.map((x) => [x.w, x.s, Math.min(...x.header)]) });
checks.push({ id: "본문·마무리 버튼 높이 44px 이상", pass: detail.sizes.every((x) => x.buttons.every((h) => h >= 44)), detail: detail.sizes.map((x) => [x.w, x.s, x.buttons.length ? Math.min(...x.buttons) : null]) });
checks.push({ id: "푸터 법률 링크 높이 24px 이상", pass: detail.sizes.every((x) => x.legal.length === 2 && x.legal.every((h) => h >= 24)), detail: detail.sizes.map((x) => [x.w, x.s, x.legal]) });
checks.push({ id: "role=table 0, #checks th scope=col", pass: detail.landmarks.every((x) => x.roleTable === 0) && detail.landmarks.filter((x) => x.s === "product").every((x) => x.thScope.length === 3 && x.thScope.every((v) => v === "col")), detail: detail.landmarks.filter((x) => x.s === "product").map((x) => x.thScope) });
checks.push({ id: "새 창 링크 이름에 새 창, rel noopener noreferrer", pass: detail.landmarks.every((x) => x.newWin.every((l) => l.name.includes(common.newWindow) && /noopener/.test(l.rel) && /noreferrer/.test(l.rel))), detail: [...new Set(detail.landmarks.flatMap((x) => x.newWin.map((l) => JSON.stringify(l))))] });
checks.push({ id: "화면 모드 버튼 라벨 \"다크 모드\", aria-pressed 가 다크에서 true·라이트에서 false", pass: detail.landmarks.every((x) => x.toggleLabel === common.themeToggle && x.pressed === String(x.theme === "dark")), detail: detail.landmarks.filter((x) => !(x.toggleLabel === common.themeToggle && x.pressed === String(x.theme === "dark"))).map((x) => [x.theme, x.w, x.s, x.toggleLabel, x.pressed]) });
for (const theme of THEMES) {
  const rows = detail.contrast.filter((x) => x.theme === theme);
  checks.push({ id: `대비 미달 0 (QA contrast2 CON, ${theme}, 7 × 2폭 + 문의 오류 상태, 본문 4.5:1·큰 글자 3:1, 본문 바로가기 초점 포함)`, pass: rows.length === 16 && rows.every((x) => x.fails.length === 0 && x.skipFocusedFails.length === 0), detail: rows.filter((x) => x.fails.length || x.skipFocusedFails.length) });
  const ui = detail.ui.filter((x) => x.theme === theme);
  checks.push({ id: `UI 경계 대비 3:1 미달 0 (${theme}, 입력칸·파일 칸·보조 버튼 테두리, 주 버튼 면)`, pass: ui.length === 16 && ui.some((x) => x.items > 0) && ui.every((x) => x.fails.length === 0), detail: ui.filter((x) => x.fails.length) });
}
checks.push({ id: "문의 오류 상태: 칸 아래 오류가 아이콘과 문장으로 보임 (2모드 × 2폭)", pass: detail.contrast.filter((x) => x.s === "contact-error").every((x) => x.errs.length === 3 && x.errs.every((e) => e.icon && e.text)), detail: detail.contrast.filter((x) => x.s === "contact-error").map((x) => [x.theme, x.w, x.errs]) });
checks.push({ id: "prefers-reduced-motion: reduce 이면 움직임 0", pass: anim === "none", detail: anim });
checks.push({ id: "127.0.0.1 밖 요청 0, CSP 위반 0", pass: log.external.length === 0 && log.csp.length === 0, detail: log });
save("a11y.json", { ...summary("a11y", checks), detail });
