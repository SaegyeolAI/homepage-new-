// 보존 목록(명세 5장 P-01~P-19) 추출기. 기준선(467db06)과 구현본을 같은 스크립트로 뽑습니다.
// 화면 구조가 달라 요소를 찾는 방법만 ADAPTERS 로 나누고, 뽑는 값과 모양은 같습니다.
// 사용: node tests/preserve.mjs --target v1|v2 --root <public> --vercel <vercel.json> --out <json>
import fs from "node:fs";
import { startServer } from "./serve.mjs";
import { launch, newContext, collectCsp } from "./harness.mjs";

// 첨부 상한: 기준선 v1(467db06)은 4.5MB, 구현본 v2 는 BE-10 대표 결정(2026-12-04)으로 4MB. 대표 결정으로 바뀐 보존 항목(P-03, P-08).
import { UPLOAD_LIMIT_BYTES } from "../src/content/limits.js";
const LIMITS = { v1: 4.5 * 1024 * 1024, v2: UPLOAD_LIMIT_BYTES };
const ROUTES_V1 = ["home", "team", "product", "pricing", "privacy", "terms", "feature-shadow", "feature-pii", "feature-report"];
const ROUTES_ALL = [...ROUTES_V1, "faq", "contact"];

// 채용(P-03 채용 accept, P-08, P-16 채용 링크)은 대표 결정 2026-12-05 18:50 으로 폐지했습니다. recruit·recruitHeading 은 기준선(v1) 어댑터에만 남깁니다(baseline.json 기록용).
// v2 는 폐지 검사에 필요한 값(recruitForms, recruitFileInputs, footerRecruitLinks, recruitEl, teamTop, recruitHash, recruitRequests)만 뽑습니다.
export const ADAPTERS = {
  v1: {
    routes: ROUTES_V1,
    contact: { route: "home", name: "#cfv2-name", email: "#cfv2-email", message: "#cfv2-msg", file: "#contact input[type=file]", form: "#contact form" },
    recruit: { route: "team", name: "#recruit input[type=text]", email: "#recruit input[type=email]", file: "#recruit input[type=file]", form: "#recruit form" },
    theme: ".theme-toggle",
    logo: "nav .brand",
    footerLink: (text) => `footer li:text-is("${text}"), footer a:text-is("${text}")`,
    recruitHeading: "#recruit h2",
    pricingPlanButton: ".pricing-card button",
  },
  v2: {
    routes: ROUTES_ALL,
    contact: { route: "contact", name: "#cf-name", email: "#cf-email", message: "#cf-msg", file: "#cf-file", form: "form#cf-form" },
    theme: "header button[aria-pressed]",
    logo: "header a.brand",
    footerLink: (text) => `footer a:text-is("${text}")`,
    pricingPlanButton: null,
  },
};

function parseMultipart(req) {
  const ct = req.headers()["content-type"] || "";
  const m = ct.match(/boundary=(.+)$/);
  const buf = req.postDataBuffer();
  if (!m || !buf) return { contentType: ct.split(";")[0], fields: [] };
  const text = buf.toString("latin1");
  const parts = text.split("--" + m[1]).slice(1, -1);
  const fields = parts.map((p) => {
    const head = p.slice(0, p.indexOf("\r\n\r\n"));
    const name = (head.match(/name="([^"]*)"/) || [])[1];
    const filename = (head.match(/filename="([^"]*)"/) || [])[1];
    const body = p.slice(p.indexOf("\r\n\r\n") + 4, -2);
    return filename !== undefined ? { name, file: true, filename, size: body.length } : { name, file: false };
  });
  return { contentType: ct.split(";")[0], fields };
}

async function routeApi(ctx, path, record, respond = () => ({ status: 200, body: '{"ok":true}' })) {
  await ctx.route(`**${path}`, async (route) => {
    const req = route.request();
    const mp = parseMultipart(req);
    record.push({ method: req.method(), path: new URL(req.url()).pathname, ...mp });
    const r = respond(record.length);
    await route.fulfill({ status: r.status, contentType: r.contentType || "application/json", body: r.body });
  });
}

const settle = (page, ms = 400) => page.waitForTimeout(ms);

async function open(page, origin, hash) {
  // 매번 새로 읽습니다(같은 문서 안 해시 이동이면 이전 입력값이 남아 결과가 섞임).
  await page.goto("about:blank");
  await page.goto(`${origin}/${hash ? "#" + hash : ""}`);
  await page.waitForSelector("#root *", { timeout: 10000 });
  await settle(page);
}

async function fillContact(page, a, { file } = {}) {
  await page.fill(a.contact.name, "시험 이름");
  await page.fill(a.contact.email, "tester@example.com");
  await page.fill(a.contact.message, "시험 문의 내용입니다.");
  if (file) await page.setInputFiles(a.contact.file, file);
}

const pdf = (size, name = "test.pdf") => ({ name, mimeType: "application/pdf", buffer: Buffer.alloc(size, 0x41) });

async function storageSpy(ctx) {
  await ctx.addInitScript(() => {
    window.__ls = { get: [], set: [] };
    const g = Storage.prototype.getItem, s = Storage.prototype.setItem;
    Storage.prototype.getItem = function (k) { window.__ls.get.push(k); return g.call(this, k); };
    Storage.prototype.setItem = function (k, v) { window.__ls.set.push(k); return s.call(this, k, v); };
  });
}

export async function extract({ target, root, vercel }) {
  const a = ADAPTERS[target];
  const LIMIT = LIMITS[target];
  const srv = await startServer({ root, vercel });
  const origin = srv.origin;
  const browser = await launch();
  const out = { target, routes: {}, links: [], mailText: {}, storage: { get: [], set: [] }, external: [], csp: [], consoleErrors: [] };
  // v2: 추출 전체에서 /api/recruit 로 나간 요청 수(P-08 폐지 검사). 모든 ctx 에 같은 기록기를 겁니다
  if (target === "v2") out.recruitRequests = 0;
  const openCtx = async (opts) => {
    const r = await newContext(browser, origin, opts);
    if (target === "v2") r.ctx.on("request", (q) => { if (new URL(q.url()).pathname === "/api/recruit") out.recruitRequests += 1; });
    return r;
  };
  const done = async (ctx, log, page) => {
    if (page) out.csp.push(...(await collectCsp(page)));
    out.external.push(...log.external);
    out.consoleErrors.push(...log.console, ...log.pageErrors);
    const ls = page ? await page.evaluate(() => window.__ls || { get: [], set: [] }).catch(() => ({ get: [], set: [] })) : { get: [], set: [] };
    out.storage.get.push(...ls.get); out.storage.set.push(...ls.set);
    await ctx.close();
  };
  try {
    // P-11, P-18: 해시별 도착 화면 + 모든 링크(P-05, P-07, P-10) + CS 메일 글자(P-06)
    {
      const { ctx, log } = await openCtx({ viewport: { width: 1440, height: 900 } });
      await storageSpy(ctx);
      const page = await ctx.newPage();
      for (const h of [...ROUTES_ALL, "", "zzz"]) {
        await open(page, origin, h);
        if (h) await page.evaluate(() => window.scrollTo(0, 0));
        const info = await page.evaluate(() => ({
          title: document.title,
          description: document.querySelector('meta[name="description"]')?.content || "",
          finalHash: location.hash,
          h1: [...document.querySelectorAll("h1")].map((e) => e.innerText.trim()),
          bodyTextLen: document.getElementById("root").innerText.trim().length,
          mainText: (document.querySelector("main") || document.getElementById("root")).innerText,
          anchors: [...document.querySelectorAll("a[href]")].map((e) => ({ href: e.getAttribute("href"), target: e.getAttribute("target"), rel: e.getAttribute("rel"), text: e.innerText.trim(), label: e.getAttribute("aria-label") })),
          mails: (document.getElementById("root").innerText.match(/[A-Za-z0-9._-]+@saegyeol\.ai\.kr/g) || []),
          accepts: [...document.querySelectorAll("input[type=file]")].map((e) => e.getAttribute("accept")),
        }));
        out.routes[h || "(none)"] = { title: info.title, description: info.description, finalHash: info.finalHash, h1: info.h1, bodyTextLen: info.bodyTextLen, accepts: info.accepts };
        if (h === "privacy" || h === "terms") out.routes[h].mainText = info.mainText;
        out.mailText[h || "(none)"] = info.mails;
        for (const l of info.anchors) if (!out.links.some((x) => x.href === l.href && x.text === l.text)) out.links.push({ ...l, route: h });
      }
      await done(ctx, log, page);
    }

    // P-01, P-02: 문의 제출(파일 없음 → 60초 안 재제출 → 시계 61초 → 재제출), 파일 있는 제출
    {
      const { ctx, log } = await openCtx({ viewport: { width: 1440, height: 900 } });
      await storageSpy(ctx);
      const reqs = [];
      await routeApi(ctx, "/api/contact", reqs);
      const page = await ctx.newPage();
      await page.clock.install();
      await open(page, origin, a.contact.route);
      await fillContact(page, a);
      await page.click(`${a.contact.form} button[type=submit]`);
      await settle(page, 600);
      const afterFirst = reqs.length;
      const lsVal = await page.evaluate(() => localStorage.getItem("saegyeol-last-submit"));
      await fillContact(page, a);
      await page.click(`${a.contact.form} button[type=submit]`);
      await settle(page, 600);
      const afterSecond = reqs.length;
      await page.clock.fastForward("01:01");
      await settle(page, 300);
      await fillContact(page, a);
      await page.click(`${a.contact.form} button[type=submit]`);
      await settle(page, 600);
      out.contactNoFile = reqs[0] || null;
      out.cooldown = { firstRequests: afterFirst, secondWithin60s: afterSecond - afterFirst, lastSubmitWritten: lsVal !== null, after61s: reqs.length - afterSecond };
      await done(ctx, log, page);
    }
    {
      const { ctx, log } = await openCtx({ viewport: { width: 1440, height: 900 } });
      const reqs = [];
      await routeApi(ctx, "/api/contact", reqs);
      const page = await ctx.newPage();
      page.on("dialog", (d) => d.dismiss());
      await open(page, origin, a.contact.route);
      out.contactAccept = await page.getAttribute(a.contact.file, "accept");
      // P-03: 상한(v1 4.5MB, v2 4MB) + 1 바이트는 보내지 않음
      await fillContact(page, a, { file: pdf(LIMIT + 1, "over.pdf") });
      await settle(page, 200);
      await page.click(`${a.contact.form} button[type=submit]`);
      await settle(page, 600);
      const over = reqs.filter((r) => r.fields.some((f) => f.file)).length;
      // 상한 정확히는 요청에 포함
      await page.evaluate(() => localStorage.removeItem("saegyeol-last-submit"));
      await open(page, origin, a.contact.route);
      await fillContact(page, a, { file: pdf(LIMIT, "exact.pdf") });
      await page.click(`${a.contact.form} button[type=submit]`);
      await settle(page, 800);
      const withFile = reqs.find((r) => r.fields.some((f) => f.file && f.filename === "exact.pdf"));
      out.contactWithFile = withFile || null;
      out.upload = { overLimitFileRequests: over, atLimitIncluded: !!withFile, atLimitSize: withFile ? withFile.fields.find((f) => f.file).size : null };
      await done(ctx, log, page);
    }

    // P-08: 채용 제출, 셋 중 하나라도 비면 요청 0 (기준선 v1 만)
    if (a.recruit) {
      const { ctx, log } = await openCtx({ viewport: { width: 1440, height: 900 } });
      const reqs = [];
      await routeApi(ctx, "/api/recruit", reqs);
      const page = await ctx.newPage();
      page.on("dialog", (d) => d.dismiss());
      const r = a.recruit;
      const submitVia = () => page.evaluate((sel) => document.querySelector(sel).requestSubmit(), r.form);
      const missing = {};
      for (const skip of ["name", "email", "file"]) {
        await open(page, origin, r.route);
        const before = reqs.length;
        if (skip !== "name") await page.fill(r.name, "지원자");
        if (skip !== "email") await page.fill(r.email, "apply@example.com");
        if (skip !== "file") await page.setInputFiles(r.file, pdf(1024, "cv.pdf"));
        await submitVia();
        await settle(page, 500);
        missing[skip] = reqs.length - before;
      }
      await open(page, origin, r.route);
      out.recruitAccept = await page.getAttribute(r.file, "accept");
      await page.fill(r.name, "지원자");
      await page.fill(r.email, "apply@example.com");
      await page.setInputFiles(r.file, pdf(1024, "cv.pdf"));
      await submitVia();
      await settle(page, 600);
      out.recruitFull = reqs[reqs.length - 1] || null;
      out.recruitMissing = missing;
      // 상한 + 1 은 보내지 않음
      await open(page, origin, r.route);
      const b2 = reqs.length;
      await page.fill(r.name, "지원자");
      await page.fill(r.email, "apply@example.com");
      await page.setInputFiles(r.file, pdf(LIMIT + 1, "big.pdf"));
      await submitVia();
      await settle(page, 500);
      out.recruitOverLimitRequests = reqs.length - b2;
      await done(ctx, log, page);
    } else {
      // v2: 채용 폐지(대표 결정 2026-12-05 18:50). 팀 소개 화면의 양식·첨부 칸 수만 셈
      const { ctx, log } = await openCtx({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      await open(page, origin, "team");
      const team = await page.evaluate(() => ({ forms: document.querySelectorAll("form").length, files: document.querySelectorAll("input[type=file]").length }));
      out.recruitForms = team.forms;
      out.recruitFileInputs = team.files;
      await done(ctx, log, page);
    }

    // P-12 로고 → 홈, scrollY 0 / P-13 법률 링크 / P-16 팀 소개(채용 링크는 v1 만, v2 는 폐지 확인) / P-15 화면 모드
    {
      const { ctx, log } = await openCtx({ viewport: { width: 1440, height: 900 } });
      await storageSpy(ctx);
      const page = await ctx.newPage();
      await open(page, origin, "product");
      await page.evaluate(() => window.scrollTo(0, 1500));
      await page.click(a.logo);
      await settle(page, 600);
      out.logo = await page.evaluate(() => ({ hash: location.hash, title: document.title, scrollY: Math.round(window.scrollY) }));

      out.legal = {};
      for (const [k, text] of [["privacy", "개인정보처리방침"], ["terms", "이용약관"]]) {
        await open(page, origin, "home");
        await page.locator(a.footerLink(text)).first().click();
        await settle(page, 600);
        out.legal[k] = await page.evaluate(() => ({ hash: location.hash, title: document.title, scrollY: Math.round(window.scrollY) }));
      }

      await open(page, origin, "home");
      await page.locator(a.footerLink("팀 소개")).first().click();
      await settle(page, 600);
      out.footerTeam = await page.evaluate(() => ({ hash: location.hash, title: document.title }));
      if (a.recruitHeading) {
        await open(page, origin, "home");
        await page.locator(a.footerLink("채용")).first().click();
        await settle(page, 1500);
        out.footerRecruit = await page.evaluate((sel) => {
          const h = document.querySelector(sel);
          const r = h ? h.getBoundingClientRect() : null;
          return { hash: location.hash, title: document.title, headingInViewport: !!r && r.top >= 0 && r.bottom <= window.innerHeight };
        }, a.recruitHeading);
      } else {
        // v2: 푸터 "채용" 링크 0개, #team 에 id="recruit" 요소 없음, #team 도착 scrollY 0·h1 첫 화면 안, #recruit 주소는 홈(빈 화면 아님)
        await open(page, origin, "home");
        out.footerRecruitLinks = await page.locator(a.footerLink("채용")).count();
        await open(page, origin, "team");
        out.teamTop = await page.evaluate(() => {
          const h = document.querySelector("h1");
          const r = h ? h.getBoundingClientRect() : null;
          return { hash: location.hash, title: document.title, scrollY: Math.round(window.scrollY), h1InViewport: !!r && r.top >= 0 && r.bottom <= window.innerHeight };
        });
        out.recruitEl = await page.evaluate(() => document.getElementById("recruit") !== null);
        await open(page, origin, "recruit");
        out.recruitHash = await page.evaluate(() => ({ hash: location.hash, title: document.title, bodyTextLen: document.getElementById("root").innerText.trim().length }));
      }

      await page.evaluate(() => localStorage.removeItem("saegyeol-theme-v3"));
      await open(page, origin, "home");
      const before = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
      await page.click(a.theme);
      await settle(page, 200);
      const after = await page.evaluate(() => ({ attr: document.documentElement.getAttribute("data-theme"), stored: localStorage.getItem("saegyeol-theme-v3") }));
      await page.reload();
      await page.waitForSelector("#root *");
      await settle(page, 300);
      const reloaded = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
      await page.click(a.theme);
      await settle(page, 200);
      const back = await page.evaluate(() => ({ attr: document.documentElement.getAttribute("data-theme"), stored: localStorage.getItem("saegyeol-theme-v3") }));
      out.theme = { before, after, reloaded, back };

      // P-17: 요금제 플랜 버튼 자동 입력(v1 기준선 기록용)
      if (a.pricingPlanButton) {
        await open(page, origin, "pricing");
        const btn = page.locator(a.pricingPlanButton).first();
        if (await btn.count()) {
          await btn.click();
          await settle(page, 800);
          out.pricingAutofill = await page.evaluate(() => ({ hash: location.hash, message: document.getElementById("cfv2-msg")?.value || "" }));
        }
      } else {
        out.pricingAutofill = null;
      }
      await done(ctx, log, page);
    }

    // P-19 정적 파일과 canonical
    {
      out.statics = {};
      for (const p of ["/logo.png", "/favicon.png", "/robots.txt", "/sitemap.xml", "/"]) { // 이미지 이름: logo.png, favicon.png (P-19)
        const res = await fetch(origin + p);
        out.statics[p] = res.status;
        if (p === "/") {
          const html = await res.text();
          out.canonical = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1] || null;
        } else await res.arrayBuffer();
      }
    }
  } finally {
    await browser.close();
    await srv.close();
  }
  out.storage.get = [...new Set(out.storage.get)].sort();
  out.storage.set = [...new Set(out.storage.set)].sort();
  return out;
}

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
if (process.argv[1] && process.argv[1].endsWith("preserve.mjs")) {
  const res = await extract({ target: arg("--target", "v2"), root: arg("--root", "public"), vercel: arg("--vercel", "vercel.json") });
  fs.writeFileSync(arg("--out", "preserve.json"), JSON.stringify(res, null, 1));
  console.log("wrote", arg("--out", "preserve.json"));
}
