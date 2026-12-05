// 홈페이지 빌드 (명세 ADR-4, ADR-7, ADR-8, ADR-9).
// src/main.jsx → public/app.js (esbuild 한 파일, React 포함), src/styles/index.css → public/styles.css,
// Pretendard 부분 글꼴(scripts/subset_fonts.py, 수정판 이름 SaegyeolText) → public/fonts/, logo.png → logo-h64.png, src/index.html → public/index.html. 이미지 이름: logo.png, logo-h64.png
// 여울 실제 화면: src/assets/screens/*.png → public/ 같은 이름 1440 폭(HP-FE-03). 이미지 이름: yeoul-consent-s07.png, yeoul-report-nonexpert.png, yeoul-report-expert.png
// 다크 로고: src/assets/symbol-white.png → public/logo-white-h64.png, 첫 그림 테마: src/theme-boot.js → public/theme-boot.js (DSN-20261205-01 F-3, F-4). 이미지 이름: symbol-white.png, logo-white-h64.png
// 도구는 작업 환경의 /opt/npm-tools/node_modules 를 씁니다. package.json·lock 은 바꾸지 않습니다.
// 같은 커밋에서 두 번 돌려도 public/ 결과가 같도록(sha256 동일) 시각·임의값을 넣지 않습니다.
// 사용: node scripts/build.mjs [--log <빌드 로그 JSON 경로>]
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { CSP_META } from "./csp.mjs";

const NPM_TOOLS = process.env.NPM_TOOLS || "/opt/npm-tools/node_modules";
const req = createRequire(path.join(NPM_TOOLS, "_resolver.js"));
const esbuild = req("esbuild");
const sharp = req("sharp");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src");
const PUB = path.join(ROOT, "public");
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };

// 경로 메타(원고 1-2 홈 값)는 copy.ko.js 한곳에서 읽습니다. package.json 에 type 이 없어 esbuild 로 ESM 한 덩이로 만들어 읽습니다.
const copyMod = await esbuild.build({ entryPoints: [path.join(SRC, "content", "copy.ko.js")], bundle: true, format: "esm", write: false, logLevel: "warning" });
const { pages } = await import("data:text/javascript;base64," + Buffer.from(copyMod.outputFiles[0].contents).toString("base64"));
// S-07 srcset·sizes(REV-FE-20261205-03 F-1·F-2)도 src/content/shots.js 한 곳에서 읽어 theme-boot.js 미리 받기 자리표시에 넣습니다
const shotsMod = await esbuild.build({ entryPoints: [path.join(SRC, "content", "shots.js")], bundle: true, format: "esm", write: false, logLevel: "warning" });
const { S07 } = await import("data:text/javascript;base64," + Buffer.from(shotsMod.outputFiles[0].contents).toString("base64"));

const sha8 = (buf) => crypto.createHash("sha256").update(buf).digest("hex").slice(0, 8);
const gz = (buf) => zlib.gzipSync(buf, { level: 9 }).length;
const versionOf = (name) => JSON.parse(fs.readFileSync(path.join(NPM_TOOLS, name, "package.json"), "utf8")).version;

// 1) JS 번들
const js = await esbuild.build({
  entryPoints: [path.join(SRC, "main.jsx")],
  bundle: true,
  format: "iife",
  target: "es2020",
  minify: true,
  charset: "utf8",
  legalComments: "none",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  nodePaths: [NPM_TOOLS],
  write: false,
  logLevel: "warning",
});
const appJs = Buffer.from(js.outputFiles[0].contents);

// 2) 글꼴 부분 집합: 번들의 모든 글자(법률 본문 포함) + index.html 글자 + ASCII 인쇄 문자
const htmlTemplate = fs.readFileSync(path.join(SRC, "index.html"), "utf8");
const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("");
const chars = [...new Set([...appJs.toString("utf8"), ...htmlTemplate, ...ascii])].filter((c) => c.codePointAt(0) >= 0x20).sort().join("");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sg-fonts-"));
fs.writeFileSync(path.join(tmp, "chars.txt"), chars, "utf8");
const fontOut = path.join(tmp, "out");
const fontInfo = JSON.parse(execFileSync("python3", ["-I", path.join(ROOT, "scripts", "subset_fonts.py"), path.join(tmp, "chars.txt"), fontOut], { encoding: "utf8" }));
const fontsDir = path.join(PUB, "fonts");
fs.rmSync(fontsDir, { recursive: true, force: true });
fs.mkdirSync(fontsDir, { recursive: true });
for (const f of fontInfo.files) fs.copyFileSync(path.join(fontOut, f.file), path.join(fontsDir, f.file));
fs.rmSync(tmp, { recursive: true, force: true });
// 라이선스 (리뷰 B-1): Pretendard 는 SIL OFL 1.1, Reserved Font Name "Pretendard".
// 고지문은 scripts/Pretendard-LICENSE.txt (pretendard@1.3.9 npm 패키지 dist/LICENSE.txt 원문 그대로: 원 저작권 줄 전체 + OFL 1.1 전문).
const LICENSE_SRC = path.join(ROOT, "scripts", "Pretendard-LICENSE.txt");
fs.writeFileSync(path.join(fontsDir, "OFL.txt"),
  "SaegyeolText (fonts/SaegyeolText-*.woff)\n" +
  "These files are a Modified Version of Pretendard (https://github.com/orioncactus/pretendard): subset to the characters used on this site and converted to WOFF.\n" +
  "Because \"Pretendard\" is a Reserved Font Name, the modified fonts are renamed to \"SaegyeolText\" as required by SIL OFL 1.1 section 3.\n" +
  "이 파일들은 Pretendard를 부분 집합으로 줄인 수정판이며, OFL의 Reserved Font Name 규정에 따라 이름을 SaegyeolText로 바꿨습니다.\n" +
  `Original font name ID 0: ${fontInfo.files[0].nameID0}\n` +
  "Original font name ID 7: Pretendard is a trademark of Kil Hyung-jin; Inter UI and Inter is a trademark of rsms; Source is a trademark of Adobe in the United States and/or other countries.\n" +
  `Original font name ID 13: ${fontInfo.files[0].license}\n` +
  "\nOriginal license notice (Pretendard 1.3.9 LICENSE.txt, unchanged):\n\n" +
  fs.readFileSync(LICENSE_SRC, "utf8"));

// 3) CSS: @font-face + src/styles/index.css
const fontFace = fontInfo.files.map((f) =>
  `@font-face{font-family:"SaegyeolText";font-style:normal;font-weight:${f.weight};font-display:swap;src:url("/fonts/${f.file}") format("woff")}`).join("");
const css = await esbuild.build({
  entryPoints: [path.join(SRC, "styles", "index.css")],
  bundle: true,
  minify: true,
  charset: "utf8",
  legalComments: "none",
  write: false,
  logLevel: "warning",
});
const stylesCss = Buffer.from(fontFace + Buffer.from(css.outputFiles[0].contents).toString("utf8"), "utf8");

// 4) 이미지: 이미지 이름: logo-h64.png (헤더·푸터 표시용, 원본 logo.png 를 64px 로 줄임). 원본 logo.png 는 그대로 둠
const logoH64 = await sharp(path.join(PUB, "logo.png")).resize({ height: 64 }).png({ compressionLevel: 9, palette: true }).toBuffer(); // 이미지 이름: logo.png → logo-h64.png
// 이미지 이름: logo-white-h64.png (다크 머리·푸터 로고, DSN-20261205-01 1.4). 원본 symbol-white.png(160×159 투명, handoff/insta/symbol_white.png 사본)를
// (이미지 이름: logo-h64.png 기준) 48px 로 줄이고 사방 8px 투명 여백을 둬 64×64 로 맞춤. logo-h64.png 안 원 지름(약 73%)과 보이는 크기를 맞추려는 값
const logoWhiteH64 = await sharp(path.join(SRC, "assets", "symbol-white.png")) // 이미지 이름: symbol-white.png
  .resize({ width: 48, height: 48, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .extend({ top: 8, bottom: 8, left: 8, right: 8, background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png({ compressionLevel: 9 }).toBuffer(); // 이미지 이름: logo-white-h64.png

// 4-0) 여울 실제 화면 3장 (명세 HP-FE-03 4.2, 4.3). 원본 src/assets/screens/*.png(real-screens/ 바이트 그대로 사본, 1888 폭 2배 캡처)을
// 가로 1440 PNG 로 줄여 public/ 같은 이름으로 둡니다. 글자가 많은 화면이라 손실 압축은 쓰지 않습니다. 메타데이터는 넣지 않습니다(withMetadata 호출 없음).
// 자르기는 S-07 만, 원본 2배 px 기준. 근거(원본 PIL 행 검사, 명세 4.2):
//   top 300: 0~291행은 대상 주소와 단계 표시줄("끝남 / 지금 / 기다리는 중", v5.0 7.2 금지 어휘), 292~349행은 가로 전체 한 색이라 300행에서 자르면 제목 "점검 전 동의"부터 시작
//   height 1340 (y 300~1639): "점검 대상" 카드 아래 테두리 1611~1612행, 다음 카드 위 테두리 1650행, 1616~1647행 한 색. 1640행에서 잘라 다음 카드 0화소
const SCREEN_SHOTS = [
  { name: "yeoul-consent-s07.png", extract: { left: 0, top: 300, width: 1888, height: 1340 } }, // 이미지 이름: yeoul-consent-s07.png (1440×1022)
  { name: "yeoul-report-nonexpert.png", extract: null }, // 이미지 이름: yeoul-report-nonexpert.png (자르지 않음, 1440×1825)
  { name: "yeoul-report-expert.png", extract: null }, // 이미지 이름: yeoul-report-expert.png (자르지 않음, 1440×880)
];
const SCREEN_WIDTH = 1440;
const S07_SMALL_WIDTHS = [720, 1080]; // 720 = 390 표시 폭 324 × 2 이상, 1080 = 데스크톱 표시 폭 534 × 2(1068) 이상 (디자인 판정 5장 하한)
const screenShots = [];
for (const s of SCREEN_SHOTS) {
  let img = sharp(path.join(SRC, "assets", "screens", s.name)); // 이미지 이름: src/assets/screens/<위 SCREEN_SHOTS 이름>
  if (s.extract) img = img.extract(s.extract);
  screenShots.push([s.name, await img.resize({ width: SCREEN_WIDTH }).png({ compressionLevel: 9, palette: true }).toBuffer()]);
  // S-07 만 srcset 용 작은 폭 두 장(REV-FE-20261205-03 F-2): 같은 자르기, palette PNG, 메타데이터 없음. 이미지 이름: yeoul-consent-s07-720.png, yeoul-consent-s07-1080.png
  if (s.extract) {
    for (const w of S07_SMALL_WIDTHS) {
      const small = sharp(path.join(SRC, "assets", "screens", s.name)).extract(s.extract); // 이미지 이름: yeoul-consent-s07.png 원본
      screenShots.push([s.name.replace(/\.png$/, `-${w}.png`), await small.resize({ width: w }).png({ compressionLevel: 9, palette: true }).toBuffer()]); // 이미지 이름: yeoul-consent-s07-<폭>.png
    }
  }
}

// 4-1) 첫 그림 테마 스크립트 (CSP script-src 'self' 라 인라인 대신 같은 출처 파일).
// 주소창 색 자리표시 두 개를 tokens.css 의 --c-theme-color 값(:root 라이트, [data-theme="dark"] 다크)으로 바꿉니다. 색 원본은 tokens.css 한 곳
const tokensCss = fs.readFileSync(path.join(SRC, "styles", "tokens.css"), "utf8");
const themeColorIn = (selector) => {
  // 같은 선택자 블록이 여러 개(:root 크기 토큰, 의미 토큰)라 --c-theme-color 가 든 블록을 찾습니다
  const found = [];
  for (let i = tokensCss.indexOf(`${selector} {`); i >= 0; i = tokensCss.indexOf(`${selector} {`, i + 1)) {
    const m = tokensCss.slice(i, tokensCss.indexOf("}", i)).match(/--c-theme-color:\s*(#[0-9A-Fa-f]{6})\s*;/);
    if (m) found.push(m[1]);
  }
  if (found.length !== 1) throw new Error(`tokens.css: ${selector} 블록의 --c-theme-color(#RRGGBB)가 ${found.length}개`);
  return found[0];
};
const themeBootSrc = fs.readFileSync(path.join(SRC, "theme-boot.js"), "utf8");
if (!themeBootSrc.includes("__THEME_COLOR_LIGHT__") || !themeBootSrc.includes("__THEME_COLOR_DARK__")) throw new Error("theme-boot.js: 주소창 색 자리표시 없음");
if (!themeBootSrc.includes("__S07_SRCSET__") || !themeBootSrc.includes("__S07_SIZES__")) throw new Error("theme-boot.js: S-07 미리 받기 자리표시 없음");
const themeBoot = Buffer.from(themeBootSrc
  .replaceAll("__THEME_COLOR_LIGHT__", themeColorIn(":root"))
  .replaceAll("__THEME_COLOR_DARK__", themeColorIn('[data-theme="dark"]'))
  .replaceAll("__S07_SRCSET__", S07.srcset)
  .replaceAll("__S07_SIZES__", S07.sizes), "utf8");

// 5) index.html
const regular = fontInfo.files.find((f) => f.weight === 400).file;
const [title, description] = pages.home;
const html = htmlTemplate
  .replaceAll("{{TITLE}}", title)
  .replaceAll("{{DESCRIPTION}}", description)
  .replaceAll("{{CSP_META}}", CSP_META)
  .replaceAll("{{FONT_PRELOAD}}", `/fonts/${regular}`)
  .replaceAll("{{CSS_HASH}}", sha8(stylesCss))
  .replaceAll("{{JS_HASH}}", sha8(appJs))
  .replaceAll("{{BOOT_HASH}}", sha8(themeBoot));

fs.writeFileSync(path.join(PUB, "app.js"), appJs);
fs.writeFileSync(path.join(PUB, "styles.css"), stylesCss);
fs.writeFileSync(path.join(PUB, "logo-h64.png"), logoH64); // 이미지 이름: logo-h64.png
fs.writeFileSync(path.join(PUB, "logo-white-h64.png"), logoWhiteH64); // 이미지 이름: logo-white-h64.png
for (const [name, buf] of screenShots) fs.writeFileSync(path.join(PUB, name), buf); // 이미지 이름: yeoul-consent-s07.png, yeoul-consent-s07-720.png, yeoul-consent-s07-1080.png, yeoul-report-nonexpert.png, yeoul-report-expert.png
fs.writeFileSync(path.join(PUB, "theme-boot.js"), themeBoot);
fs.writeFileSync(path.join(PUB, "index.html"), html);

// 빌드 로그: 도구 버전, 파일별 바이트·gzip 바이트
const files = ["index.html", "app.js", "theme-boot.js", "styles.css", "logo-h64.png", "logo-white-h64.png", ...screenShots.map(([name]) => name), ...fontInfo.files.map((f) => `fonts/${f.file}`)].map((rel) => { // 이미지 이름: logo-h64.png, logo-white-h64.png, yeoul-consent-s07.png, yeoul-consent-s07-720.png, yeoul-consent-s07-1080.png, yeoul-report-nonexpert.png, yeoul-report-expert.png
  const buf = fs.readFileSync(path.join(PUB, rel));
  return { file: rel, bytes: buf.length, gzip: gz(buf), sha256: crypto.createHash("sha256").update(buf).digest("hex") };
});
const log = {
  tools: { node: process.version, esbuild: versionOf("esbuild"), react: versionOf("react"), "react-dom": versionOf("react-dom"), sharp: versionOf("sharp"), fontTools: fontInfo.fontTools },
  fonts: { glyphCodepoints: fontInfo.glyphs, files: fontInfo.files },
  files,
};
console.log(JSON.stringify(log, null, 1));
const logPath = arg("--log");
if (logPath) fs.writeFileSync(logPath, JSON.stringify(log, null, 1));
