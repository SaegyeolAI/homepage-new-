// 사이트 안 이동 시험 (ADR-1, ADR-2): 섹션 이동은 해시를 바꾸지 않고 스크롤, v1 경로는 여울 섹션으로
import { openSite, save, summary } from "./common.mjs";

const site = await openSite();
const checks = [];
const page = await site.page({ viewport: { width: 1440, height: 900 } });
const inView = (id) => page.evaluate((i) => { const r = document.getElementById(i).getBoundingClientRect(); return { top: Math.round(r.top), hash: location.hash }; }, id);

for (const [hash, id] of [["pricing", "pricing"], ["feature-shadow", "checks"], ["feature-pii", "checks"], ["feature-report", "checks"]]) {
  await site.goto(page, hash);
  await page.waitForTimeout(300);
  const r = await inView(id);
  checks.push({ id: `#${hash} → 여울 화면 #${id} 섹션으로 스크롤, 해시 유지`, pass: Math.abs(r.top) <= 2 && r.hash === `#${hash}`, detail: r });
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
  checks.push({ id: `${label} → #${id} 로 스크롤, 해시 ${expectHash}`, pass: Math.abs(r.top) <= 2 && r.hash === expectHash, detail: r });
}
// 브라우저 뒤로 가기: 해시 이동 기록을 따라 화면이 바뀜
await site.goto(page, "home");
await page.click("header nav a:text-is('여울')");
await page.waitForTimeout(300);
await page.goBack();
await page.waitForTimeout(400);
const back = await page.evaluate(() => ({ hash: location.hash, h1: document.querySelector("h1").innerText }));
checks.push({ id: "뒤로 가기 → 홈 화면", pass: back.hash === "#home", detail: back });
const log = await site.close();
checks.push({ id: "127.0.0.1 밖 요청 0, console error 0", pass: log.external.length === 0 && log.console.length === 0, detail: log });
save("nav.json", summary("nav", checks));
