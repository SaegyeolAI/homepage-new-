// 여울 실제 화면 가린 원본 만들기 (HP-FE-05b, 보안 재확인 sec-recheck-HP-FE-05 5-3 안 A).
// 캡처 원본(1888 폭 2배)은 저장소에 두지 않습니다(공개 저장소). 이 스크립트는 저장소 밖 원본 폴더를 받아,
// 가리기·자르기를 끝낸 1888 폭 그림을 src/assets/screens/ 에 씁니다. 빌드(build.mjs 4-0)는 이 가린 그림을 줄이기만 합니다.
// 사용: node scripts/mask-screens.mjs <원본 폴더> [<출력 폴더, 기본 src/assets/screens>]
//   원본 폴더 안 이름은 SCREENS 의 from 값입니다(real-screens 폴더 이름 그대로). 원본 sha256 기록은 저장소 밖 originals-backup/screens/SHA256SUMS.
// 좌표는 모두 원본 2배 px 기준입니다(tech-detail-reduction-v3 4장, 명세 HP-FE-05 FL-10).
//   I-1 동의 화면: 세 띠를 잘라 위아래로 이어 붙임(1888×620). 띠 1 y 300~545, 띠 2 y 770~1095, 띠 3 y 1590~1640.
//       이음매 행(544↔770, 1094↔1590)은 화소 단위로 같습니다(fe-evidence-HP-FE-05/seams.json).
//   I-2 전문가용: 불투명 막대 2개(x 536~1780 / y 326~374, y 524~678). 흐림·CSS 덮기 금지(보안 C-1). 크기 그대로 1888×1154
//   I-3 비전문가용: 막대 2개(x 1086~1790 / y 398~441, x 90~915 / y 450~496) 칠한 뒤 y 0~880 만 남김(1888×880)
// 막대 색은 tokens.css --mist(안개), 반경 10px. 막대 안 글자는 넣지 않습니다. 메타데이터는 넣지 않습니다(보안 C-4).
// 같은 sharp 판에서 두 번 돌려도 출력 바이트가 같습니다(repo.spec R-IMG-2 가 원본이 있으면 다시 만들어 비교).
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const NPM_TOOLS = process.env.NPM_TOOLS || "/opt/npm-tools/node_modules";
const sharp = createRequire(path.join(NPM_TOOLS, "_resolver.js"))("sharp");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// 이미지 이름: yeoul-consent.png, yeoul-report-nonexpert.png, yeoul-report-expert.png (출력 이름). from 은 원본 폴더 안 이름을 sha256 앞 12자리로 찾습니다
export const SCREENS = [
  { name: "yeoul-consent.png", fromSha: "3d385791e25b", bands: [[300, 545], [770, 1095], [1590, 1640]] }, // 이미지 이름: yeoul-consent.png (1888×620)
  { name: "yeoul-report-nonexpert.png", fromSha: "bae7b324ca1d", bars: [[1086, 1790, 398, 441], [90, 915, 450, 496]], cropBottom: 880 }, // 이미지 이름: yeoul-report-nonexpert.png (1888×880)
  { name: "yeoul-report-expert.png", fromSha: "0d5747a975fb", bars: [[536, 1780, 326, 374], [536, 1780, 524, 678]] }, // 이미지 이름: yeoul-report-expert.png (1888×1154)
];

const mist = () => {
  const m = fs.readFileSync(path.join(ROOT, "src", "styles", "tokens.css"), "utf8").match(/--mist:\s*(#[0-9A-Fa-f]{6})\s*;/);
  if (!m) throw new Error("tokens.css --mist 없음");
  return m[1];
};
const bars = (w, h, rects, color) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${rects.map(([x0, x1, y0, y1]) =>
  `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" rx="10" ry="10" fill="${color}"/>`).join("")}</svg>`);

// 원본 파일 하나 → 가린 1888 폭 PNG 버퍼
export async function maskOne(s, file) {
  const meta = await sharp(file).metadata();
  if (s.bands) {
    const parts = [];
    let top = 0;
    for (const [y0, y1] of s.bands) {
      parts.push({ input: await sharp(file).extract({ left: 0, top: y0, width: meta.width, height: y1 - y0 }).png().toBuffer(), left: 0, top });
      top += y1 - y0;
    }
    return sharp({ create: { width: meta.width, height: top, channels: 3, background: "#FFFFFF" } }).composite(parts).png({ compressionLevel: 9 }).toBuffer();
  }
  let buf = await sharp(file).composite([{ input: bars(meta.width, meta.height, s.bars, mist()), left: 0, top: 0 }]).png().toBuffer();
  if (s.cropBottom) buf = await sharp(buf).extract({ left: 0, top: 0, width: meta.width, height: s.cropBottom }).png().toBuffer();
  return sharp(buf).png({ compressionLevel: 9 }).toBuffer();
}

// 원본 폴더에서 sha256 앞자리로 원본을 찾아 가린 그림 세 장을 만듭니다
export async function maskAll(srcDir) {
  const crypto = await import("node:crypto");
  const bySha = Object.fromEntries(fs.readdirSync(srcDir).filter((f) => f.endsWith(".png")).map((f) => [crypto.createHash("sha256").update(fs.readFileSync(path.join(srcDir, f))).digest("hex").slice(0, 12), f])); // 이미지 이름: (원본 폴더 안 .png, sha 로 찾음)
  const out = [];
  for (const s of SCREENS) {
    const from = bySha[s.fromSha];
    if (!from) throw new Error(`원본 없음: ${s.name} (sha256 ${s.fromSha}…)`);
    out.push([s.name, await maskOne(s, path.join(srcDir, from))]);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [srcDir, outDir = path.join(ROOT, "src", "assets", "screens")] = process.argv.slice(2);
  if (!srcDir) throw new Error("사용: node scripts/mask-screens.mjs <원본 폴더> [<출력 폴더>]");
  for (const [name, buf] of await maskAll(srcDir)) fs.writeFileSync(path.join(outDir, name), buf); // 이미지 이름: yeoul-consent.png, yeoul-report-nonexpert.png, yeoul-report-expert.png
}
