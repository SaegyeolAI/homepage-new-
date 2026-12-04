// 반응형 시험 (acceptance "반응형", QA 18 확인 기준): 화면 7개 × 390~1440 10px 간격 + 783·784 에서 가로 넘침 0건,
// 783px 에서 #checks 카드 배치, 784px 에서 표 배치.
import path from "node:path";
import { openSite, save, summary, EVIDENCE } from "./common.mjs";

const SCREENS = ["home", "product", "faq", "contact", "team", "privacy", "terms"];
const widths = [];
for (let w = 390; w <= 1440; w += 10) widths.push(w);
widths.push(783, 784);
widths.sort((a, b) => a - b);

const site = await openSite();
const checks = [];
const overflow = [];
const page = await site.page({ viewport: { width: 1440, height: 900 } });
for (const s of SCREENS) {
  await site.goto(page, s);
  for (const w of widths) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(30);
    const r = await page.evaluate(() => {
      const d = document.documentElement;
      const wide = [];
      if (d.scrollWidth > d.clientWidth) {
        for (const el of document.querySelectorAll("body *")) {
          const b = el.getBoundingClientRect();
          if (b.right > d.clientWidth + 0.5 && b.width > 0) wide.push(`${el.tagName.toLowerCase()}.${el.className}`.slice(0, 60));
          if (wide.length > 4) break;
        }
      }
      return { sw: d.scrollWidth, cw: d.clientWidth, wide };
    });
    if (r.sw > r.cw) overflow.push({ screen: s, width: w, ...r });
  }
}
checks.push({ id: `가로 넘침 0건 (화면 7 × 폭 ${widths.length}개)`, pass: overflow.length === 0, detail: overflow.slice(0, 20) });

const layout = {};
for (const w of [783, 784]) {
  await page.setViewportSize({ width: w, height: 900 });
  await site.goto(page, "product");
  layout[w] = await page.evaluate(() => ({
    cards: getComputedStyle(document.querySelector(".checks-cards")).display,
    table: getComputedStyle(document.querySelector(".checks-table")).display,
  }));
  await page.locator("#checks").screenshot({ path: path.join(EVIDENCE, "screens", `checks-${w}.png`) }); // 이미지 이름: checks-783.png, checks-784.png (증거 스크린샷)
}
checks.push({ id: "783px #checks 카드 배치", pass: layout[783].cards !== "none" && layout[783].table === "none", detail: layout[783] });
checks.push({ id: "784px #checks 표 배치", pass: layout[784].cards === "none" && layout[784].table !== "none", detail: layout[784] });
const log = await site.close();
checks.push({ id: "127.0.0.1 밖 요청 0", pass: log.external.length === 0, detail: log.external });
save("responsive.json", summary("responsive", checks));
