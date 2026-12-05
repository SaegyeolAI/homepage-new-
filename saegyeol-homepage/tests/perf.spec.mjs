// 성능 예산 시험 (명세 7-1). 127.0.0.1 시험 서버(gzip), 외부 요청 차단, CDP 로 CPU 4배 느리게,
// 다운로드 1.6Mbps·업로드 750Kbps·지연 150ms, 캐시 없음, 390×844 와 1440×900, 화면마다 5회 가운데 값.
import fs from "node:fs";
import path from "node:path";
import { openSite, save, summary, SITE, EVIDENCE } from "./common.mjs";

const RUNS = Number(process.env.PERF_RUNS || 5);
// PERF_SCREENS: 쉼표 목록으로 화면을 좁혀 시험할 때만 씀(REV-FE-20261205-03 F-7). 판정은 기본값(다섯 화면 전부) 실행으로만 합니다
const SCREENS = (process.env.PERF_SCREENS || "home,product,faq,contact,team").split(",").map((s) => s.trim()).filter(Boolean);
const VIEWPORTS = [[390, 844], [1440, 900]];
const NET = { offline: false, latency: 150, downloadThroughput: (1.6 * 1000 * 1000) / 8, uploadThroughput: (750 * 1000) / 8 };
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

const site = await openSite();
const rows = [];

async function throttled(width, height) {
  const ctx = await site.context({ viewport: { width, height } });
  await ctx.addInitScript(() => {
    window.__lcp = 0; window.__cls = 0; window.__ev = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__lcp = e.startTime; window.__lcpEl = e.element ? `${e.element.tagName.toLowerCase()}${e.element.className ? "." + String(e.element.className).split(" ")[0] : ""}` : null; } }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__ev.push({ name: e.name, duration: e.duration }); }).observe({ type: "event", durationThreshold: 16, buffered: true });
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", NET);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const transfer = [];
  const types = {};
  cdp.on("Network.responseReceived", (e) => { types[e.requestId] = { url: e.response.url, mime: e.response.mimeType }; });
  cdp.on("Network.loadingFinished", (e) => { transfer.push({ ...(types[e.requestId] || {}), bytes: e.encodedDataLength }); });
  return { ctx, page, transfer };
}

for (const [w, h] of VIEWPORTS) {
  for (const s of SCREENS) {
    for (let run = 1; run <= RUNS; run++) {
      const { ctx, page, transfer } = await throttled(w, h);
      const t0 = Date.now();
      await page.goto(`${site.origin}/#${s}`, { waitUntil: "load" });
      await page.waitForSelector("#main h1");
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1500);
      const lcp = await page.evaluate(() => window.__lcp);
      const lcpEl = await page.evaluate(() => window.__lcpEl);
      // 끝까지 스크롤한 뒤 CLS
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 50)); }
      });
      // REV-FE-20261205-03 F-7: 늦게 읽는 그림까지 바이트에 들어가도록 img 가 모두 complete 될 때까지 최대 20초 기다린 뒤 300ms 더 기다려 셉니다
      const imagesIncomplete = await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 20000 }).then(() => false, () => true);
      await page.waitForTimeout(300);
      const cls = await page.evaluate(() => window.__cls);
      const imgs = transfer.filter((x) => (x.mime || "").startsWith("image/")).reduce((a, x) => a + x.bytes, 0);
      const total = transfer.reduce((a, x) => a + x.bytes, 0);
      const external = transfer.filter((x) => x.url && !x.url.startsWith(site.origin)).length;
      rows.push({ screen: s, viewport: `${w}x${h}`, run, lcp: Math.round(lcp), lcpElement: lcpEl, imagesIncomplete, cls: Number(cls.toFixed(4)), imageBytes: imgs, transferBytes: total, externalRequests: external, wallMs: Date.now() - t0, files: run === 1 ? transfer.map((x) => [x.url && x.url.replace(site.origin, ""), x.bytes]) : undefined });
      await ctx.close();
    }
  }
}

// INP 대용: 문의 제출 클릭의 event duration (목 응답 200)
const inp = [];
for (const [w, h] of VIEWPORTS) {
  for (let run = 1; run <= RUNS; run++) {
    const { ctx, page } = await throttled(w, h);
    await ctx.route("**/api/contact", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }));
    await page.goto(`${site.origin}/#contact`, { waitUntil: "load" });
    await page.waitForSelector("#cf-form");
    await page.fill("#cf-name", "시험 이름");
    await page.fill("#cf-email", "tester@example.com");
    await page.fill("#cf-msg", "시험 문의 내용입니다.");
    await page.evaluate(() => { window.__ev = []; });
    await page.click("#cf-form button[type=submit]");
    await page.waitForTimeout(1500);
    const ev = await page.evaluate(() => window.__ev.filter((e) => ["pointerdown", "pointerup", "click", "mousedown", "mouseup"].includes(e.name)));
    inp.push({ viewport: `${w}x${h}`, run, maxDuration: ev.length ? Math.max(...ev.map((e) => e.duration)) : 0, events: ev });
    await ctx.close();
  }
}
const log = await site.close();

// 파일 크기 (빌드 결과)
const pub = path.join(SITE, "public");
const zlib = await import("node:zlib");
const gz = (f) => zlib.gzipSync(fs.readFileSync(path.join(pub, f)), { level: 9 }).length;
const fonts = fs.readdirSync(path.join(pub, "fonts")).filter((f) => f.endsWith(".woff"));
const fontBytes = fonts.reduce((a, f) => a + fs.statSync(path.join(pub, "fonts", f)).size, 0);
const sizes = { jsGzip: gz("app.js"), cssGzip: gz("styles.css"), fontBytes, fonts };

const table = [];
for (const [w, h] of VIEWPORTS) for (const s of SCREENS) {
  const rs = rows.filter((r) => r.screen === s && r.viewport === `${w}x${h}`);
  table.push({ screen: s, viewport: `${w}x${h}`, lcpMedian: median(rs.map((r) => r.lcp)), clsMedian: median(rs.map((r) => r.cls)), imageBytesMedian: median(rs.map((r) => r.imageBytes)), transferMedian: median(rs.map((r) => r.transferBytes)), imagesIncompleteRuns: rs.filter((r) => r.imagesIncomplete).length, lcpElements: [...new Set(rs.map((r) => r.lcpElement))], external: rs.reduce((a, r) => a + r.externalRequests, 0) });
}
const inpMed = VIEWPORTS.map(([w, h]) => ({ viewport: `${w}x${h}`, median: median(inp.filter((x) => x.viewport === `${w}x${h}`).map((x) => x.maxDuration)) }));

const checks = [
  { id: "LCP 390 2.5초 이하 (가운데 값)", pass: table.filter((t) => t.viewport.startsWith("390")).every((t) => t.lcpMedian <= 2500), detail: table.filter((t) => t.viewport.startsWith("390")).map((t) => [t.screen, t.lcpMedian]) },
  // REV-FE-20261205-03 5.2-3 FE 리더 결정: 여울만 2.3초(첫 화면 실제 화면 하한 1,068px 무손실에서 나오는 바닥 약 2.05~2.1초). 나머지 화면은 2.0초 그대로
  { id: "LCP 1440 2.0초 이하 (가운데 값, 여울은 2.3초: REV-FE-20261205-03 Q-1, 첫 화면 실제 화면 하한)", pass: table.filter((t) => t.viewport.startsWith("1440")).every((t) => t.lcpMedian <= (t.screen === "product" ? 2300 : 2000)), detail: table.filter((t) => t.viewport.startsWith("1440")).map((t) => [t.screen, t.lcpMedian]) },
  { id: "CLS 0.05 이하", pass: table.every((t) => t.clsMedian <= 0.05), detail: table.map((t) => [t.screen, t.viewport, t.clsMedian]) },
  { id: "INP 대용(문의 제출 클릭 event duration) 200ms 이하", pass: inpMed.every((x) => x.median <= 200), detail: inpMed },
  { id: "JS gzip 90KB 이하", pass: sizes.jsGzip <= 90 * 1024, detail: sizes.jsGzip },
  { id: "CSS gzip 15KB 이하", pass: sizes.cssGzip <= 15 * 1024, detail: sizes.cssGzip },
  { id: "글꼴 세 굵기 합계 450KB 이하(WOFF)", pass: sizes.fontBytes <= 450 * 1024, detail: sizes.fontBytes },
  // HP-FE-03 4.6 리더 결정: 여울 화면만 실제 화면 3장(약 410KB) 때문에 예산을 따로 둠. 나머지 화면은 그대로
  { id: "이미지 화면당 60KB 이하 (여울은 450KB, HP-FE-03 실제 화면 3장)", pass: table.every((t) => t.imageBytesMedian <= (t.screen === "product" ? 450 : 60) * 1024 && t.imagesIncompleteRuns === 0), detail: table.map((t) => [t.screen, t.viewport, t.imageBytesMedian, t.imagesIncompleteRuns]) },
  { id: "첫 방문 전송량 600KB 이하 (여울은 750KB, HP-FE-03)", pass: table.every((t) => t.transferMedian <= (t.screen === "product" ? 750 : 600) * 1024), detail: table.map((t) => [t.screen, t.viewport, t.transferMedian]) },
  { id: "외부 출처 요청 0건 (route 차단 기록 + CDP)", pass: log.external.length === 0 && table.every((t) => t.external === 0), detail: log.external },
];
save("perf.json", { ...summary("perf", checks), conditions: { RUNS, NET, cpu: 4, cache: "disabled", server: "127.0.0.1 gzip" }, table, inp, sizes, rows });
