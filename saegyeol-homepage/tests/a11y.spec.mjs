// 접근성 시험 (acceptance "접근성", 명세 7-2). 대비 검사는 QA contrast2.py 의 CON 함수를 그대로 옮겼습니다(light 화면 기준).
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

const site = await openSite();
const checks = [];
const detail = { skip: [], landmarks: [], tab: [], sizes: [], contrast: [] };

for (const w of [1440, 390]) {
  const page = await site.page({ viewport: { width: w, height: 900 } });
  for (const s of SCREENS) {
    await site.goto(page, s);
    // 첫 Tab 정지점, Enter 뒤 초점, 해시 변화 없음
    const hash0 = await page.evaluate(() => location.hash);
    await page.keyboard.press("Tab");
    const first = await page.evaluate(() => document.activeElement.innerText);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
    const after = await page.evaluate(() => ({ inMain: document.getElementById("main").contains(document.activeElement), hash: location.hash }));
    detail.skip.push({ w, s, first, ...after, hash0 });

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
    }));
    detail.landmarks.push({ w, s, ...lm });

    // 크기: 머리 링크·버튼 44px, 버튼 44px, 푸터 법률 링크 24px
    const sz = await page.evaluate(() => {
      const h = (sel) => [...document.querySelectorAll(sel)].map((e) => Math.round(e.getBoundingClientRect().height * 10) / 10);
      return { header: h("header a, header button"), buttons: h("main .btn, main button, .closing .btn"), legal: h(".ft-legal") };
    });
    detail.sizes.push({ w, s, ...sz });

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
        return { tag: a.tagName.toLowerCase(), id: a.id, text: (a.getAttribute("aria-label") || a.innerText || a.name || "").slice(0, 30), outline: `${cs.outlineStyle} ${cs.outlineWidth}`, ok: cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2 };
      });
      if (!f) break;
      const key = `${f.tag}#${f.id}:${f.text}`;
      if (seen.length && seen[0].key === key) break;
      seen.push({ key, ...f });
    }
    detail.tab.push({ w, s, stops: seen.length, bad: seen.filter((x) => !x.ok) });

    if (w === 1440 || w === 390) {
      const bad = await page.evaluate(`(${CON})()`);
      await page.keyboard.press("Tab");
      const bad2 = await page.evaluate(`(${CON})()`);
      detail.contrast.push({ w, s, fails: bad, skipFocusedFails: bad2 });
    }
  }
}

// 움직임 줄이기
const rm = await site.page({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
await site.goto(rm, "contact");
const anim = await rm.evaluate(() => {
  const d = document.createElement("div"); d.className = "spin"; document.body.appendChild(d);
  return getComputedStyle(d).animationName;
});
const log = await site.close();

checks.push({ id: "첫 Tab 정지점 본문 바로가기, Enter 뒤 초점 #main 안, 해시 변화 없음 (7 × 2폭)", pass: detail.skip.every((x) => x.first === common.skip && x.inMain && x.hash === x.hash0), detail: detail.skip.filter((x) => !(x.first === common.skip && x.inMain && x.hash === x.hash0)) });
checks.push({ id: "랜드마크 header, nav 주 메뉴, main#main, footer", pass: detail.landmarks.every((x) => x.header === 1 && x.nav.includes(common.navLabel) && x.main === 1 && x.footer === 1), detail: null });
checks.push({ id: "화면마다 h1 1개", pass: detail.landmarks.every((x) => x.h1 === 1), detail: detail.landmarks.filter((x) => x.h1 !== 1).map((x) => [x.w, x.s, x.h1]) });
checks.push({ id: "현재 화면 메뉴에만 aria-current, 홈 0개", pass: detail.landmarks.every((x) => (NAV_FOR[x.s] ? x.current.length === 1 && x.current[0] === `#${NAV_FOR[x.s]}` : x.current.length === 0)), detail: detail.landmarks.map((x) => [x.w, x.s, x.current]) });
checks.push({ id: "Tab 전체 순회 초점 표시 없는 정지점 0", pass: detail.tab.every((x) => x.bad.length === 0 && x.stops > 5), detail: detail.tab.map((x) => ({ w: x.w, s: x.s, stops: x.stops, bad: x.bad })) });
checks.push({ id: "머리 링크·버튼 높이 44px 이상", pass: detail.sizes.every((x) => x.header.every((h) => h >= 44)), detail: detail.sizes.map((x) => [x.w, x.s, Math.min(...x.header)]) });
checks.push({ id: "본문·마무리 버튼 높이 44px 이상", pass: detail.sizes.every((x) => x.buttons.every((h) => h >= 44)), detail: detail.sizes.map((x) => [x.w, x.s, x.buttons.length ? Math.min(...x.buttons) : null]) });
checks.push({ id: "푸터 법률 링크 높이 24px 이상", pass: detail.sizes.every((x) => x.legal.length === 2 && x.legal.every((h) => h >= 24)), detail: detail.sizes.map((x) => [x.w, x.s, x.legal]) });
checks.push({ id: "role=table 0, #checks th scope=col", pass: detail.landmarks.every((x) => x.roleTable === 0) && detail.landmarks.filter((x) => x.s === "product").every((x) => x.thScope.length === 3 && x.thScope.every((v) => v === "col")), detail: detail.landmarks.filter((x) => x.s === "product").map((x) => x.thScope) });
checks.push({ id: "새 창 링크 이름에 새 창, rel noopener noreferrer", pass: detail.landmarks.every((x) => x.newWin.every((l) => l.name.includes(common.newWindow) && /noopener/.test(l.rel) && /noreferrer/.test(l.rel))), detail: [...new Set(detail.landmarks.flatMap((x) => x.newWin.map((l) => JSON.stringify(l))))] });
checks.push({ id: "화면 모드 버튼 aria-pressed", pass: detail.landmarks.every((x) => x.pressed === "false"), detail: null });
checks.push({ id: "대비 미달 0 (QA contrast2 CON, light, 7 × 2폭, 본문 바로가기 초점 포함)", pass: detail.contrast.every((x) => x.fails.length === 0 && x.skipFocusedFails.length === 0), detail: detail.contrast.filter((x) => x.fails.length || x.skipFocusedFails.length) });
checks.push({ id: "prefers-reduced-motion: reduce 이면 움직임 0", pass: anim === "none", detail: anim });
checks.push({ id: "127.0.0.1 밖 요청 0, CSP 위반 0", pass: log.external.length === 0 && log.csp.length === 0, detail: log });
save("a11y.json", { ...summary("a11y", checks), detail });
