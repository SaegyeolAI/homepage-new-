// Playwright(Chrome) 시험 도구. 127.0.0.1 밖 요청은 모두 abort 하고 기록합니다.
// securitypolicyviolation 과 console error 를 모읍니다.
// 도구 위치: 작업 환경의 /opt/npm-tools/node_modules (package.json 은 건드리지 않음, ADR-4)
import { createRequire } from "node:module";
import path from "node:path";

export const NPM_TOOLS = process.env.NPM_TOOLS || "/opt/npm-tools/node_modules";
export const toolRequire = createRequire(path.join(NPM_TOOLS, "_resolver.js"));
const { chromium } = toolRequire("playwright");

export async function launch() {
  return chromium.launch({ channel: "chrome", headless: true });
}

// ctx 마다 외부 요청 차단과 기록을 겁니다.
export async function newContext(browser, origin, opts = {}) {
  const ctx = await browser.newContext({ serviceWorkers: "block", ...opts });
  const log = { external: [], console: [], pageErrors: [], csp: [] };
  await ctx.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(origin + "/") || url === origin || url.startsWith("data:") || url.startsWith("blob:")) return route.fallback();
    log.external.push(url);
    return route.abort("blockedbyclient");
  });
  await ctx.addInitScript(() => {
    window.__cspv = [];
    document.addEventListener("securitypolicyviolation", (e) => {
      window.__cspv.push({ directive: e.violatedDirective, blocked: e.blockedURI, sample: e.sample });
    });
  });
  ctx.on("page", (page) => attachPage(page, log));
  return { ctx, log };
}

export function attachPage(page, log) {
  page.on("console", (m) => { if (m.type() === "error") log.console.push(m.text()); });
  page.on("pageerror", (e) => log.pageErrors.push(String(e)));
  // mailto: 등 브라우저 밖으로 나가는 이동은 route 를 지나지 않으므로 따로 막지 않아도 요청이 생기지 않습니다.
}

export async function collectCsp(page) {
  try { return await page.evaluate(() => window.__cspv || []); } catch { return []; }
}
