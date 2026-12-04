// 양식 화면 시험 (acceptance "양식 화면"): Contact-states 대응표 15행, 서버 원문 비노출(N-2), 브라우저 검사, 두 번 클릭, 문의 진입점.
// 모든 응답은 page.route 목 응답입니다. 실제 /api/contact·/api/recruit 로 보내지 않습니다(메일 발송 0).
import path from "node:path";
import { openSite, save, summary, EVIDENCE } from "./common.mjs";
import { contact as CC, recruit as RC } from "../src/content/copy.ko.js";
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
const alertText = (page) => page.locator("#cf-form [role=alert] .alert-text").innerText().catch(() => null);
const statusText = (page) => page.locator("#cf-form [role=status]").innerText().catch(() => null);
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
    await page.locator("#cf-form").screenshot({ path: p });
    shots.push(p);
  }
  return { requests: reqs.length, expect, got, pass: reqs.length === 1 && got === expect };
};

// 1~15행 (Contact-states "서버 응답별 화면 상태")
await row(1, "200 ok → 성공", serverRow(200, '{"ok":true}', "application/json", CC.form.success, "status"));
await row(2, "403 → 오류(일반)", serverRow(403, JSON.stringify({ error: RAW }), "application/json", E.general, "alert"));
await row(3, "405 → 오류(일반)", serverRow(405, JSON.stringify({ error: RAW }), "application/json", E.general, "alert"));
await row(4, "429 → 요청 횟수 제한", serverRow(429, JSON.stringify({ error: RAW }), "application/json", E.rateLimit, "alert"));
await row(5, "400 파싱 오류(상한 4MB 넘는 파일): 선택 즉시 첨부 크기 오류, 요청에 파일 없음 / 서버 400 은 오류(일반)", async () => {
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
await row(13, "413 Vercel 본문 초과(JSON 아님) → 오류(일반)", serverRow(413, "Request Entity Too Large", "text/plain", E.general, "alert"));
await row(14, "500 메일 전송 실패 → 오류(일반)", serverRow(500, JSON.stringify({ error: RAW }), "application/json", E.general, "alert"));
await row(15, "네트워크 끊김, JSON 이 아닌 200 → 오류(일반)", async () => {
  const a = await (async () => {
    const { page, reqs } = await contactPage({ respond: (route) => route.abort("connectionreset") });
    await site.goto(page, "contact");
    await fillValid(page);
    await submit(page);
    await page.waitForTimeout(400);
    return { requests: reqs.length, got: await alertText(page) };
  })();
  const b = await serverRow(200, "<html>oops</html>", "text/html", E.general, "alert")();
  return { network: a, nonJson: b, expect: E.general, pass: a.got === E.general && a.requests === 1 && b.pass };
});

// N-2: 200 이외 응답 9종의 error 값을 DOM 전체(innerHTML, 속성)와 console 에 쓰지 않음. 채용 양식도 같음
const STATUSES = [400, 401, 403, 404, 405, 413, 429, 500, 503];
for (const which of ["contact", "recruit"]) {
  const leaks = [];
  for (const status of STATUSES) {
    const { page, reqs, consoleAll } = await contactPage({ respond: (route) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ error: RAW, message: RAW }) }) });
    if (which === "contact") {
      await site.goto(page, "contact");
      await fillValid(page);
      await submit(page);
    } else {
      await site.goto(page, "team");
      await page.fill("#rf-name", "지원자");
      await page.fill("#rf-email", "apply@example.com");
      await page.setInputFiles("#rf-file", file("cv.pdf", "application/pdf"));
      await submit(page, "#rf-form");
    }
    await page.waitForTimeout(400);
    const html = await page.evaluate(() => document.documentElement.outerHTML);
    const shown = await page.locator(`${which === "contact" ? "#cf-form" : "#rf-form"} [role=alert]`).innerText().catch(() => "");
    if (html.includes(RAW) || consoleAll.some((c) => c.includes(RAW)) || reqs.length !== 1) leaks.push({ status, inDom: html.includes(RAW), inConsole: consoleAll.some((c) => c.includes(RAW)), requests: reqs.length });
    rows.push({ id: `N-2 ${which} ${status}`, shown });
  }
  checks.push({ id: `N-2 ${which}: 응답 error 값 DOM·console 0건 (9종)`, pass: leaks.length === 0, detail: leaks });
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
  await page.locator("#cf-form").screenshot({ path: path.join(EVIDENCE, "screens", "state-success.png") }); // 이미지 이름: state-success.png (증거 스크린샷)
  checks.push({ id: "성공 뒤 양식 비움(P-01)", pass: after === CC.form.success && cleared.every((v) => v === ""), detail: { after, cleared } });
}
// 채용 양식: 빈 칸 오류·초점, 성공
{
  const { page, reqs } = await contactPage();
  await site.goto(page, "team");
  await submit(page, "#rf-form");
  await page.waitForTimeout(150);
  const focus = await page.evaluate(() => document.activeElement.id);
  const got = [await errText(page, "rf-name"), await errText(page, "rf-email"), await errText(page, "rf-file")];
  const expect = [RC.form.error.nameRequired, RC.form.error.emailRequired, RC.form.error.fileRequired];
  checks.push({ id: "채용 양식 빈 칸 → 요청 0, 칸 오류, 첫 칸 초점", pass: reqs.length === 0 && focus === "rf-name" && JSON.stringify(got) === JSON.stringify(expect), detail: { requests: reqs.length, focus, got } });
  await page.fill("#rf-name", "지원자");
  await page.fill("#rf-email", "apply@example.com");
  await page.setInputFiles("#rf-file", file("cv.pdf", "application/pdf"));
  await submit(page, "#rf-form");
  await page.waitForTimeout(400);
  const ok = await page.locator("#rf-form [role=status]").innerText();
  checks.push({ id: "채용 양식 성공 문구, 요청 1건", pass: reqs.length === 1 && ok === RC.form.success, detail: { requests: reqs.length, ok } });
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

const log = await site.close();
checks.push({ id: "시험 중 127.0.0.1 밖 요청 0, CSP 위반 0", pass: log.external.length === 0 && log.csp.length === 0, detail: { external: log.external, csp: log.csp } });
const res = summary("form", checks);
save("form.json", { ...res, rows, shots });
