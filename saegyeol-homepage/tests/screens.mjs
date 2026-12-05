// 화면별 전체 스크린샷 (보고서용). 7화면 × 1440·390 × 라이트·다크(HP-FE-02, DSN-20261205-01 1.8-1)
import path from "node:path";
import { openSite, EVIDENCE } from "./common.mjs";

const SCREENS = ["home", "product", "faq", "contact", "team", "privacy", "terms"];
const site = await openSite();
const out = [];
for (const theme of ["light", "dark"]) for (const w of [1440, 390]) {
  const ctx = await site.context({ viewport: { width: w, height: 900 } });
  await ctx.addInitScript((t) => { try { if (location.protocol === "http:") localStorage.setItem("saegyeol-theme-v3", t); } catch { /* about:blank */ } }, theme);
  const page = await ctx.newPage();
  for (const s of SCREENS) {
    await site.goto(page, s);
    await page.evaluate(() => document.fonts.ready);
    const p = path.join(EVIDENCE, "screens", theme === "dark" ? `${s}-${w}-dark.png` : `${s}-${w}.png`); // 이미지 이름: <화면>-<폭>.png, <화면>-<폭>-dark.png (증거 스크린샷)
    await page.screenshot({ path: p, fullPage: true });
    out.push(p);
  }
}
await site.close();
console.log(out.join("\n"));
