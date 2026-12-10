// 양식 화면 시험 (acceptance "양식 화면"): Contact-states 대응표 15행, 서버 원문 비노출(N-2), 브라우저 검사, 두 번 클릭, 문의 진입점.
// 모든 응답은 page.route 목 응답입니다. 실제 /api/contact 로 보내지 않습니다(메일 발송 0). /api/recruit 목은 채용 폐지 뒤 요청이 새지 않는지 세는 데만 남깁니다.
import path from "node:path";
import { openSite, save, summary, EVIDENCE } from "./common.mjs";
import { contact as CC0, common } from "../src/content/copy.ko.js";
import { links } from "../src/content/links.js";
// HP-FE-05: 토스트 닫기 이름(2.13)도 함께 보도록 common 을 붙여 둠
const CC = { ...CC0, common };
import { UPLOAD_LIMIT_BYTES } from "../src/content/limits.js";

const E = CC.form.error;
const RAW = "SERVER_RAW_7f3a";
const checks = [];
const shots = [];
const site = await openSite();

async function contactPage({ respond, width = 1440 } = {}) {
  const ctx = await site.context({ viewport: { width, height: 900 } });
  const reqs = [];
  const consoleAll = [];
  await ctx.route("**/api/contact", async (route) => {
    reqs.push(route.request().method());
    if (respond) await respond(route); else await route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
  });
  await ctx.route("**/api/recruit", async (route) => {
    reqs.push(route.request().method());
    if (respond) await respond(route); else await route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
  });
  const page = await ctx.newPage();
  page.on("console", (m) => consoleAll.push(m.text()));
  return { page, reqs, consoleAll };
}
const fillValid = async (page) => {
  await page.fill("#cf-name", "시험 이름");
  await page.fill("#cf-email", "tester@example.com");
  await page.fill("#cf-msg", "시험 문의 내용입니다.");
};
const submit = (page, form = "#cf-form") => page.click(`${form} button[type=submit]`);
// HP-FE-05 FL-7: 전송 결과는 양식 안 상자가 아니라 main 밖 토스트 알림 자리(role=alert / role=status)에 나옵니다
const alertText = (page) => page.locator(".toast-region [role=alert] .toast-text").innerText({ timeout: 2000 }).catch(() => null);
const statusText = (page) => page.locator(".toast-region [role=status] .toast-text").innerText({ timeout: 2000 }).catch(() => null);
const errText = (page, id) => page.locator(`#${id}-err span:last-child`).innerText().catch(() => null);
// 입력 칸 maxlength 를 넘는 값을 넣어 보기 위해 값 설정자를 직접 씀(React onChange 를 거침)
const forceValue = (page, sel, value) => page.evaluate(([s, v]) => {
  const el = document.querySelector(s);
  const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}, [sel, value]);
const file = (name, mimeType, size = 1024) => ({ name, mimeType, buffer: Buffer.alloc(size, 0x41) });
const LIMIT = UPLOAD_LIMIT_BYTES; // BE-10 대표 결정(2026-12-04)으로 4MB

const rows = [];
async function row(id, label, fn) {
  try {
    const r = await fn();
    rows.push({ id, label, ...r });
    checks.push({ id: `states ${id} ${label}`, pass: r.pass, detail: r });
  } catch (e) {
    rows.push({ id, label, pass: false, error: String(e) });
    checks.push({ id: `states ${id} ${label}`, pass: false, detail: String(e) });
  }
}
const serverRow = (status, body, contentType = "application/json", expect, kind) => async () => {
  const { page, reqs } = await contactPage({ respond: (route) => route.fulfill({ status, contentType, body }) });
  await site.goto(page, "contact");
  await fillValid(page);
  await submit(page);
  await page.waitForTimeout(400);
  const got = kind === "status" ? await statusText(page) : await alertText(page);
  if (shots.length < 20) {
    const p = path.join(EVIDENCE, "screens", `state-${status}-${kind}.png`); // 이미지 이름: state-<상태코드>-<종류>.png (증거 스크린샷)
    await page.screenshot({ path: p });
    shots.push(p);
  }
  return { requests: reqs.length, expect, got, pass: reqs.length === 1 && got === expect };
};

// 1~15행 (Contact-states "서버 응답별 화면 상태")
await row(1, "200 ok → 성공 (v3: FL-7 토스트)", serverRow(200, '{"ok":true}', "application/json", CC.form.success, "status"));
await row(2, "403 → 오류(일반) (v3: FL-7 토스트, 문구 6.19)", serverRow(403, JSON.stringify({ error: RAW }), "application/json", E.general, "alert"));
await row(3, "405 → 오류(일반) (v3: FL-7 토스트, 문구 6.19)", serverRow(405, JSON.stringify({ error: RAW }), "application/json", E.general, "alert"));
await row(4, "429 → 요청 횟수 제한 (v3: FL-7 토스트, 문구 6.20)", serverRow(429, JSON.stringify({ error: RAW }), "application/json", E.rateLimit, "alert"));
await row(5, "400 파싱 오류(상한 4MB 넘는 파일): 선택 즉시 첨부 크기 오류, 요청에 파일 없음 / 서버 400 은 오류(일반) (v3: FL-7 토스트)", async () => {
  const { page, reqs } = await contactPage();
  await site.goto(page, "contact");
  await page.setInputFiles("#cf-file", file("big.pdf", "application/pdf", LIMIT + 1));
  await page.waitForTimeout(150);
  const got = await errText(page, "cf-file");
  await page.locator("#cf-form .fgroup:nth-child(4)").screenshot({ path: path.join(EVIDENCE, "screens", "state-file-size.png") }); // 이미지 이름: state-file-size.png (증거 스크린샷)
  const fileStill = await page.evaluate(() => document.getElementById("cf-file").files.length);
  const r2 = await serverRow(400, JSON.stringify({ error: RAW }), "application/json", E.general, "alert")();
  return { requests: reqs.length, expect: E.fileSize, got, fileInputCleared: fileStill === 0, server400: r2, pass: got === E.fileSize && fileStill === 0 && reqs.length === 0 && r2.pass };
});
await row(6, "400 필수 항목 누락 → 칸 아래 빈 칸 오류, 요청 0, 첫 오류 칸 초점", async () => {
  const { page, reqs } = await contactPage();
  await site.goto(page, "contact");
  await submit(page);
  await page.waitForTimeout(150);
  const got = [await errText(page, "cf-name"), await errText(page, "cf-email"), await errText(page, "cf-msg")];
  const focus = await page.evaluate(() => document.activeElement.id);
  const inv = await page.evaluate(() => ["cf-name", "cf-email", "cf-msg"].map((i) => document.getElementById(i).getAttribute("aria-invalid")));
  await page.locator("#cf-form").screenshot({ path: path.join(EVIDENCE, "screens", "state-required.png") }); // 이미지 이름: state-required.png (증거 스크린샷)
  const expect = [E.nameRequired, E.emailRequired, E.messageRequired];
  return { requests: reqs.length, expect, got, focus, ariaInvalid: inv, pass: reqs.length === 0 && JSON.stringify(got) === JSON.stringify(expect) && focus === "cf-name" && inv.every((x) => x === "true") };
});
await row(7, "400 이름 100자 초과 → 이름 길이 문구", async () => {
  const { page, reqs } = await contactPage();
  await site.goto(page, "contact");
  await fillValid(page);
  const maxlength = await page.getAttribute("#cf-name", "maxlength");
  await forceValue(page, "#cf-name", "가".repeat(101));
  await submit(page);
  await page.waitForTimeout(150);
  const got = await errText(page, "cf-name");
  return { requests: reqs.length, maxlength, expect: E.nameLength, got, pass: reqs.length === 0 && got === E.nameLength && maxlength === "100" };
});
await row(8, "400 이메일 형식 → 이메일 형식 문구, 초점 이메일", async () => {
  const { page, reqs } = await contactPage();
  await site.goto(page, "contact");
  await fillValid(page);
  await page.fill("#cf-email", "tester@example");
  await submit(page);
  await page.waitForTimeout(150);
  const got = await errText(page, "cf-email");
  const focus = await page.evaluate(() => document.activeElement.id);
  await page.locator("#cf-form .fgroup:nth-child(2)").screenshot({ path: path.join(EVIDENCE, "screens", "state-email.png") }); // 이미지 이름: state-email.png (증거 스크린샷)
  return { requests: reqs.length, expect: E.emailFormat, got, focus, pass: reqs.length === 0 && got === E.emailFormat && focus === "cf-email" };
});
await row(9, "400 문의 내용 4자 미만 → 내용 짧음 문구", async () => {
  const { page, reqs } = await contactPage();
  await site.goto(page, "contact");
  await fillValid(page);
  await page.fill("#cf-msg", "문의");
  await submit(page);
  await page.waitForTimeout(150);
  const got = await errText(page, "cf-msg");
  return { requests: reqs.length, expect: E.messageShort, got, pass: reqs.length === 0 && got === E.messageShort };
});
await row(10, "400 문의 내용 5,000자 초과 → 내용 김 문구", async () => {
  const { page, reqs } = await contactPage();
  await site.goto(page, "contact");
  await fillValid(page);
  await forceValue(page, "#cf-msg", "가".repeat(5001));
  await submit(page);
  await page.waitForTimeout(150);
  const got = await errText(page, "cf-msg");
  return { requests: reqs.length, expect: E.messageLong, got, pass: reqs.length === 0 && got === E.messageLong };
});
await row(11, "400 허용되지 않는 파일 형식 → 첨부 형식 문구", async () => {
  const { page, reqs } = await contactPage();
  await site.goto(page, "contact");
  await page.setInputFiles("#cf-file", file("anim.gif", "image/gif"));
  await page.waitForTimeout(150);
  const got = await errText(page, "cf-file");
  return { requests: reqs.length, expect: E.fileType, got, pass: reqs.length === 0 && got === E.fileType };
});
await row(12, "400 확장자와 형식 불일치 → 불일치 문구", async () => {
  const { page, reqs } = await contactPage();
  await site.goto(page, "contact");
  await page.setInputFiles("#cf-file", file("report.pdf", "image/png"));
  await page.waitForTimeout(150);
  const got = await errText(page, "cf-file");
  return { requests: reqs.length, expect: E.fileMismatch, got, pass: reqs.length === 0 && got === E.fileMismatch };
});
await row(13, "413 Vercel 본문 초과(JSON 아님) → 오류(파일 큼) (v3: FL-7 tooLarge, 문구 6.22)", serverRow(413, "Request Entity Too Large", "text/plain", E.fileSize, "alert"));
await row(14, "500 메일 전송 실패 → 오류(일반) (v3: FL-7 토스트, 문구 6.19)", serverRow(500, JSON.stringify({ error: RAW }), "application/json", E.general, "alert"));
await row(15, "네트워크 끊김 → 오류(연결), JSON 이 아닌 200 → 오류(일반) (v3: FL-7 network 6.19b)", async () => {
  const a = await (async () => {
    const { page, reqs } = await contactPage({ respond: (route) => route.abort("connectionreset") });
    await site.goto(page, "contact");
    await fillValid(page);
    await submit(page);
    await page.waitForTimeout(400);
    return { requests: reqs.length, got: await alertText(page) };
  })();
  const b = await serverRow(200, "<html>oops</html>", "text/html", E.general, "alert")();
  return { network: a, nonJson: b, expect: { network: E.network, nonJson: E.general }, pass: a.got === E.network && a.requests === 1 && b.pass };
});

// N-2: 200 이외 응답 9종의 error 값을 DOM 전체(innerHTML, 속성)와 console 에 쓰지 않음.
// 채용 양식은 대표 결정 2026-12-05 18:50 으로 폐지: 반복 대상은 문의만, 채용은 아래 폐지 검사로 양식이 없는지 봅니다.
const RECRUIT_NOTE = "대표 결정 2026-12-05 18:50: 홈페이지 채용 전부 삭제, 받은 지원서 0건";
const STATUSES = [400, 401, 403, 404, 405, 413, 429, 500, 503];
for (const which of ["contact"]) {
  const leaks = [];
  for (const status of STATUSES) {
    const { page, reqs, consoleAll } = await contactPage({ respond: (route) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ error: RAW, message: RAW }) }) });
    await site.goto(page, "contact");
    await fillValid(page);
    await submit(page);
    await page.waitForTimeout(400);
    const html = await page.evaluate(() => document.documentElement.outerHTML);
    const shown = await page.locator(".toast-region [role=alert]").innerText().catch(() => "");
    if (html.includes(RAW) || consoleAll.some((c) => c.includes(RAW)) || reqs.length !== 1) leaks.push({ status, inDom: html.includes(RAW), inConsole: consoleAll.some((c) => c.includes(RAW)), requests: reqs.length });
    rows.push({ id: `N-2 ${which} ${status}`, shown });
  }
  checks.push({ id: `N-2 ${which}: 응답 error 값 DOM·console 0건 (9종)`, pass: leaks.length === 0, detail: leaks });
}
const teamCount = async (sel) => {
  const page = await site.page({ viewport: { width: 1440, height: 900 } });
  await site.goto(page, "team");
  return page.locator(sel).count();
};
{
  const n = await teamCount("#rf-form");
  checks.push({ id: "N-2 채용 양식 폐지 (대표 결정 2026-12-05 18:50): #team 에 #rf-form 0개", pass: n === 0, detail: { baseline: "N-2 recruit: 응답 error 값 DOM·console 0건 (9종)", teamRfForm: n, note: RECRUIT_NOTE } });
}

// 전송 중 버튼 두 번 클릭 → 요청 1건, 전송 중 문구·폭 고정
{
  const { page, reqs } = await contactPage({ respond: async (route) => { await new Promise((r) => setTimeout(r, 800)); await route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }); } });
  await site.goto(page, "contact");
  await fillValid(page);
  const w0 = await page.locator("#cf-form button[type=submit]").boundingBox();
  // 같은 순간 두 번 누름(사용자 더블클릭)
  await page.evaluate(() => { const b = document.querySelector("#cf-form button[type=submit]"); b.click(); b.click(); });
  await page.waitForTimeout(100);
  const sendingText = await page.locator("#cf-form button[type=submit]").innerText();
  const w1 = await page.locator("#cf-form button[type=submit]").boundingBox();
  await page.locator("#cf-form").screenshot({ path: path.join(EVIDENCE, "screens", "state-sending.png") }); // 이미지 이름: state-sending.png (증거 스크린샷)
  // 전송 중에 한 번 더 누름(aria-disabled 라 Playwright 기본 click 은 기다리므로 force)
  await page.click("#cf-form button[type=submit]", { force: true });
  await page.waitForTimeout(1200);
  checks.push({ id: "전송 중 두 번 클릭 → 요청 1건, 버튼 폭 고정, 전송 중 문구", pass: reqs.length === 1 && Math.abs(w0.width - w1.width) < 0.5 && sendingText.trim() === CC.form.sending, detail: { requests: reqs.length, w0: w0.width, w1: w1.width, sendingText } });
  const after = await statusText(page);
  const cleared = await page.evaluate(() => ["cf-name", "cf-email", "cf-msg"].map((i) => document.getElementById(i).value));
  await page.screenshot({ path: path.join(EVIDENCE, "screens", "state-success.png") }); // 이미지 이름: state-success.png (증거 스크린샷)
  checks.push({ id: "성공 뒤 양식 비움(P-01)", pass: after === CC.form.success && cleared.every((v) => v === ""), detail: { after, cleared } });
}
// 채용 양식 검사 폐지 (대표 결정 2026-12-05 18:50): 빈 칸 오류·초점, 성공 문구 검사를 "없어졌는지" 검사로 바꿈
{
  const n = await teamCount("#rf-name");
  checks.push({ id: "채용 양식 빈 칸 검사 폐지 (대표 결정 2026-12-05 18:50): #rf-name 0개", pass: n === 0, detail: { baseline: "채용 양식 빈 칸 → 요청 0, 칸 오류, 첫 칸 초점", teamRfName: n, note: RECRUIT_NOTE } });
  const copyMod = await import("../src/content/copy.ko.js");
  checks.push({ id: "채용 양식 성공 문구 폐지 (대표 결정 2026-12-05 18:50): copy.ko.js recruit 내보내기 없음", pass: copyMod.recruit === undefined, detail: { baseline: "채용 양식 성공 문구, 요청 1건", copyRecruitExport: typeof copyMod.recruit, note: RECRUIT_NOTE } });
}

// 모든 문의 진입점 → #contact 화면
{
  const ENTRIES = [
    ["헤더 문의", "home", "header nav a:text-is('문의')"],
    ["홈 히어로 점검 문의", "home", "main section:nth-of-type(1) a:has-text('점검 문의')"],
    ["홈 문의하기", "home", "main a:has-text('문의하기')"],
    ["여울 히어로 점검 문의", "product", "main section:nth-of-type(1) a:has-text('점검 문의')"],
    ["여울 도입 문의", "product", "#pricing a:has-text('도입 문의')"],
    ["여울 마무리 CTA 점검 문의", "product", ".closing a:has-text('점검 문의')"],
    ["자주 묻는 질문 마무리 CTA 점검 문의", "faq", ".closing a:has-text('점검 문의')"],
    ["팀 소개 마무리 CTA 점검 문의", "team", ".closing a:has-text('점검 문의')"],
    ["푸터 도입 문의", "home", "footer a:text-is('도입 문의')"],
    ["푸터 문의", "product", "footer a:text-is('문의')"],
  ];
  const page = await site.page({ viewport: { width: 1440, height: 900 } });
  const res = [];
  for (const [label, from, sel] of ENTRIES) {
    await site.goto(page, from);
    const loc = page.locator(sel).first();
    const n = await page.locator(sel).count();
    await loc.click();
    await page.waitForTimeout(300);
    const at = await page.evaluate(() => ({ hash: location.hash, h1: document.querySelector("h1")?.innerText, form: !!document.getElementById("cf-form"), y: Math.round(scrollY) }));
    res.push({ label, from, found: n, ...at, ok: n > 0 && at.hash === "#contact" && at.form && at.y === 0 });
  }
  checks.push({ id: "모든 문의 진입점 → #contact 화면(양식 있음, 맨 위)", pass: res.every((r) => r.ok), detail: res });
}

// ---- HP-FE-05 FL-7 토스트 (design-spec 6장, AC-H5) ----
const TOAST = ".toast-region";
async function toastCase(respond, { clock = false } = {}) {
  const { page, reqs } = await contactPage({ respond });
  if (clock) await page.clock.install();
  await site.goto(page, "contact");
  await fillValid(page);
  await submit(page);
  await page.waitForSelector(`${TOAST} .toast`, { timeout: 3000 }).catch(() => null);
  const info = await page.evaluate(() => {
    const t = document.querySelector(".toast-region .toast");
    if (!t) return null;
    const slot = t.parentElement;
    const mail = t.querySelector("a.toast-mail");
    const close = t.querySelector("button.toast-close");
    return { role: slot.getAttribute("role"), cls: t.className, text: t.querySelector(".toast-text").innerText, mailHref: mail ? mail.getAttribute("href") : null, closeName: close ? close.getAttribute("aria-label") : null,
      closeSize: close ? [Math.round(close.getBoundingClientRect().width), Math.round(close.getBoundingClientRect().height)] : null,
      inForm: document.querySelectorAll("#cf-form [role=alert], #cf-form [role=status]").length, inMain: !!t.closest("main") };
  });
  return { page, reqs, info };
}
{
  // postForm 다섯 결과 → 토스트 종류·역할·문구. 메일 링크는 mailto: + CS 주소만(인자 없음)
  const CASES = [
    ["network(fetch 실패)", (r) => r.abort("connectionreset"), "alert", E.network, true],
    ["413", (r) => r.fulfill({ status: 413, contentType: "text/plain", body: "too large" }), "alert", E.fileSize, true],
    ["429", (r) => r.fulfill({ status: 429, contentType: "application/json", body: "{}" }), "alert", E.rateLimit, true],
    ["500", (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" }), "alert", E.general, true],
    ["200 JSON 아님", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>x</p>" }), "alert", E.general, true],
    ["200 JSON", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }), "status", CC.form.success, false],
  ];
  const res = [];
  for (const [label, respond, role, text, mail] of CASES) {
    const { page, reqs, info } = await toastCase(respond);
    res.push({ label, requests: reqs.length, info, ok: !!info && reqs.length === 1 && info.role === role && info.text === text && info.inForm === 0 && !info.inMain
      && (mail ? info.mailHref === `mailto:${links.csMail}` : info.mailHref === null) && info.closeName === CC.common.toastClose && info.closeSize.every((v) => v >= 44) });
    await page.screenshot({ path: path.join(EVIDENCE, "screens", `toast-${label.replace(/[^a-z0-9]+/gi, "-")}-1440.png`) }); // 이미지 이름: toast-<종류>-1440.png (증거 스크린샷)
  }
  checks.push({ id: "토스트: postForm 다섯 결과(연결·413·429·500·JSON 아님)와 성공이 종류별 문구·role(alert/status)로 main 밖에 뜸, 양식 안 결과 상자 0, 메일 링크 mailto 인자 없음, 닫기 이름 2.13·44px (HP-FE-05 FL-7)",
    pass: res.every((r) => r.ok), detail: res });
}
{
  // 390 폭 스크린샷(토스트 다섯 종류, 증거)
  for (const [label, respond] of [["network", (r) => r.abort("connectionreset")], ["413", (r) => r.fulfill({ status: 413, body: "x" })], ["429", (r) => r.fulfill({ status: 429, body: "{}" })], ["500", (r) => r.fulfill({ status: 500, body: "{}" })], ["200", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" })]]) {
    const { page, reqs } = await contactPage({ respond, width: 390 });
    await site.goto(page, "contact");
    await fillValid(page);
    await submit(page);
    await page.waitForSelector(`${TOAST} .toast`, { timeout: 3000 }).catch(() => null);
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(EVIDENCE, "screens", `toast-${label}-390.png`) }); // 이미지 이름: toast-<종류>-390.png (증거 스크린샷)
    void reqs;
  }
}
{
  // 성공 6초 뒤 사라짐, 포인터가 올라가 있으면 멈춤(벗어나면 남은 시간부터). 시계 조작(page.clock)
  const ok = (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
  const a = await toastCase(ok, { clock: true });
  const has = () => a.page.locator(`${TOAST} .toast`).count();
  await a.page.mouse.move(5, 5);
  await a.page.clock.runFor(5800);
  const at58 = await has();
  await a.page.clock.runFor(400);
  await a.page.waitForTimeout(50);
  const at62 = await has();
  const b = await toastCase(ok, { clock: true });
  const hasB = () => b.page.locator(`${TOAST} .toast`).count();
  await b.page.hover(`${TOAST} .toast-text`);
  await b.page.clock.runFor(9000);
  const hovered9s = await hasB();
  await b.page.mouse.move(5, 5);
  await b.page.clock.runFor(4000);
  const after4 = await hasB();
  await b.page.clock.runFor(3000);
  await b.page.waitForTimeout(50);
  const after7 = await hasB();
  checks.push({ id: "성공 토스트 6초 뒤 사라짐, 포인터가 올라가 있는 동안 멈춤, 벗어나면 다시 셈 (HP-FE-05 FL-7, design-spec 6.2)", pass: at58 === 1 && at62 === 0 && hovered9s === 1 && after4 === 1 && after7 === 0, detail: { at58, at62, hovered9s, after4, after7 } });
  // 오류·요청 제한은 닫을 때까지 남음
  const c = await toastCase((r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" }), { clock: true });
  await c.page.clock.runFor(60000);
  const errAfter60 = await c.page.locator(`${TOAST} .toast`).count();
  // 닫기 → 초점 제출 버튼
  await c.page.click(`${TOAST} .toast-close`);
  await c.page.clock.runFor(300);
  await c.page.waitForTimeout(50);
  const afterClose = await c.page.evaluate(() => ({ toasts: document.querySelectorAll(".toast-region .toast").length, focus: document.activeElement && document.activeElement.matches("#cf-form button[type=submit]") }));
  // Esc: 초점이 토스트 안에 있을 때 닫힘. 토스트가 떠도 초점은 옮기지 않음
  const d = await toastCase((r) => r.fulfill({ status: 429, contentType: "application/json", body: "{}" }));
  const focusAfterShow = await d.page.evaluate(() => !!(document.activeElement && document.activeElement.closest(".toast-region")));
  await d.page.focus(`${TOAST} .toast-close`);
  await d.page.keyboard.press("Escape");
  await d.page.waitForTimeout(400);
  const afterEsc = await d.page.evaluate(() => ({ toasts: document.querySelectorAll(".toast-region .toast").length, focus: document.activeElement && document.activeElement.matches("#cf-form button[type=submit]") }));
  checks.push({ id: "오류 토스트는 60초 뒤에도 남음, 닫기 → 초점 제출 버튼, 초점이 안에 있을 때 Esc 로 닫힘, 뜰 때 초점 안 옮김 (HP-FE-05 FL-7)",
    pass: errAfter60 === 1 && afterClose.toasts === 0 && afterClose.focus && !focusAfterShow && afterEsc.toasts === 0 && afterEsc.focus, detail: { errAfter60, afterClose, focusAfterShow, afterEsc } });
}
{
  // 60초 안 재제출(클라이언트 제한) → 요청 제한 토스트, 요청 1건. 화면을 옮기면 토스트가 지워짐
  const { page, reqs } = await contactPage();
  await site.goto(page, "contact");
  await fillValid(page);
  await submit(page);
  await page.waitForTimeout(400);
  await fillValid(page);
  await submit(page);
  await page.waitForTimeout(300);
  const rate = await alertText(page);
  await page.click("header nav a[href='#faq']");
  await page.waitForTimeout(300);
  const afterNav = await page.locator(`${TOAST} .toast`).count();
  checks.push({ id: "60초 안 재제출 → 요청 제한 토스트(6.20), 요청 1건, 다른 화면으로 가면 토스트 지움 (HP-FE-05 FL-7)", pass: rate === E.rateLimit && reqs.length === 1 && afterNav === 0, detail: { rate, requests: reqs.length, afterNav } });
}

const log = await site.close();
checks.push({ id: "시험 중 127.0.0.1 밖 요청 0, CSP 위반 0", pass: log.external.length === 0 && log.csp.length === 0, detail: { external: log.external, csp: log.csp } });
const res = summary("form", checks);
save("form.json", { ...res, rows, shots });
