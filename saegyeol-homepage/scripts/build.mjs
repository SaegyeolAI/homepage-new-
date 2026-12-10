// 홈페이지 빌드 (명세 ADR-4, ADR-7, ADR-8, ADR-9).
// src/main.jsx → public/app.js (esbuild 한 파일, React 포함), src/styles/index.css → public/styles.css,
// Pretendard 부분 글꼴(scripts/subset_fonts.py, 수정판 이름 SaegyeolText) → public/fonts/, logo.png → logo-h64.png, src/index.html → public/index.html. 이미지 이름: logo.png, logo-h64.png
// 여울 실제 화면: src/assets/screens/*.png → public/ 같은 이름 1440 폭(HP-FE-03, HP-FE-05 FL-10 안 B). 이미지 이름: yeoul-consent.png, yeoul-report-nonexpert.png, yeoul-report-expert.png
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
// 동의 화면 srcset·sizes(REV-FE-20261205-03 F-1·F-2)도 src/content/shots.js 한 곳에서 읽어 theme-boot.js 미리 받기 자리표시에 넣습니다
const shotsMod = await esbuild.build({ entryPoints: [path.join(SRC, "content", "shots.js")], bundle: true, format: "esm", write: false, logLevel: "warning" });
const { CONSENT } = await import("data:text/javascript;base64," + Buffer.from(shotsMod.outputFiles[0].contents).toString("base64"));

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

// 4-0) 여울 실제 화면 3장 (명세 HP-FE-03 4.2, 4.3, HP-FE-05 FL-10 안 B, HP-FE-05b 보안 5-3 안 A).
// 입력 src/assets/screens/*.png 는 이미 가리기·자르기를 끝낸 1888 폭 그림입니다(scripts/mask-screens.mjs 가 저장소 밖 캡처 원본에서 만듦,
// 캡처 원본은 공개 저장소에 두지 않음). 이미지 이름: yeoul-consent.png, yeoul-report-expert.png, yeoul-report-nonexpert.png
// 여기서는 1440 폭(동의 화면은 720·1080 폭도)으로 줄이기만 합니다. public PNG 를 손으로 고치지 않습니다(보안 C-2).
// 글자가 많은 화면이라 손실 압축은 쓰지 않고, 메타데이터는 넣지 않습니다(withMetadata 호출 없음, 보안 C-4).
const SCREEN_SHOTS = [
  { name: "yeoul-consent.png", small: [720, 1080] }, // 이미지 이름: yeoul-consent.png (1888×620 → 1440×473, 작은 폭 720·1080)
  { name: "yeoul-report-nonexpert.png" }, // 이미지 이름: yeoul-report-nonexpert.png (1888×880 → 1440×671)
  { name: "yeoul-report-expert.png" }, // 이미지 이름: yeoul-report-expert.png (1888×1154 → 1440×880)
];
const SCREEN_WIDTH = 1440;
const screenShots = [];
for (const s of SCREEN_SHOTS) {
  const src = path.join(SRC, "assets", "screens", s.name); // 이미지 이름: src/assets/screens/<위 SCREEN_SHOTS 이름>
  screenShots.push([s.name, await sharp(src).resize({ width: SCREEN_WIDTH }).png({ compressionLevel: 9, palette: true }).toBuffer()]);
  // 동의 화면만 srcset 용 작은 폭 두 장(REV-FE-20261205-03 F-2). 이미지 이름: yeoul-consent-720.png, yeoul-consent-1080.png
  for (const w of s.small || []) {
    screenShots.push([s.name.replace(/\.png$/, `-${w}.png`), await sharp(src).resize({ width: w }).png({ compressionLevel: 9, palette: true }).toBuffer()]); // 이미지 이름: yeoul-consent-<폭>.png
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
if (!themeBootSrc.includes("__CONSENT_SRCSET__") || !themeBootSrc.includes("__CONSENT_SIZES__")) throw new Error("theme-boot.js: 동의 화면 미리 받기 자리표시 없음");
const themeBoot = Buffer.from(themeBootSrc
  .replaceAll("__THEME_COLOR_LIGHT__", themeColorIn(":root"))
  .replaceAll("__THEME_COLOR_DARK__", themeColorIn('[data-theme="dark"]'))
  .replaceAll("__CONSENT_SRCSET__", CONSENT.srcset)
  .replaceAll("__CONSENT_SIZES__", CONSENT.sizes), "utf8");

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
for (const [name, buf] of screenShots) fs.writeFileSync(path.join(PUB, name), buf); // 이미지 이름: yeoul-consent.png, yeoul-consent-720.png, yeoul-consent-1080.png, yeoul-report-nonexpert.png, yeoul-report-expert.png
fs.writeFileSync(path.join(PUB, "theme-boot.js"), themeBoot);
fs.writeFileSync(path.join(PUB, "index.html"), html);

// 빌드 로그: 도구 버전, 파일별 바이트·gzip 바이트
const files = ["index.html", "app.js", "theme-boot.js", "styles.css", "logo-h64.png", "logo-white-h64.png", ...screenShots.map(([name]) => name), ...fontInfo.files.map((f) => `fonts/${f.file}`)].map((rel) => { // 이미지 이름: logo-h64.png, logo-white-h64.png, yeoul-consent.png, yeoul-consent-720.png, yeoul-consent-1080.png, yeoul-report-nonexpert.png, yeoul-report-expert.png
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
