// 화면별 전체 스크린샷 (보고서용). 7화면 × 1440·390
import path from "node:path";
import { openSite, EVIDENCE } from "./common.mjs";

const SCREENS = ["home", "product", "faq", "contact", "team", "privacy", "terms"];
const site = await openSite();
const out = [];
for (const w of [1440, 390]) {
  const page = await site.page({ viewport: { width: w, height: 900 } });
  for (const s of SCREENS) {
    await site.goto(page, s);
    await page.evaluate(() => document.fonts.ready);
    const p = path.join(EVIDENCE, "screens", `${s}-${w}.png`); // 이미지 이름: <화면>-<폭>.png (증거 스크린샷)
    await page.screenshot({ path: p, fullPage: true });
    out.push(p);
  }
}
await site.close();
console.log(out.join("\n"));
