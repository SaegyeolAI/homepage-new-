// 홈페이지 빌드 (명세 ADR-4, ADR-7, ADR-8, ADR-9).
// src/main.jsx → public/app.js (esbuild 한 파일, React 포함), src/styles/index.css → public/styles.css,
// Pretendard 부분 글꼴(scripts/subset_fonts.py) → public/fonts/, logo.png → logo-h64.png, src/index.html → public/index.html. 이미지 이름: logo.png, logo-h64.png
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
// 라이선스: Pretendard 는 SIL OFL 1.1 (OTF name 13). 전문은 scripts/OFL-1.1.txt (작업 환경에 있던 OFL 1.1 원문 사본, 내려받기 없음)
const OFL_SRC = path.join(ROOT, "scripts", "OFL-1.1.txt");
fs.writeFileSync(path.join(fontsDir, "OFL.txt"),
  "Pretendard (https://github.com/orioncactus/pretendard)\nCopyright © 2023 Kil Hyung-jin (OTF name ID 0)\n" +
  `OTF name ID 13: ${fontInfo.files[0].license}\n\n` + fs.readFileSync(OFL_SRC, "utf8"));

// 3) CSS: @font-face + src/styles/index.css
const fontFace = fontInfo.files.map((f) =>
  `@font-face{font-family:"Pretendard";font-style:normal;font-weight:${f.weight};font-display:swap;src:url("/fonts/${f.file}") format("woff")}`).join("");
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

// 5) index.html
const regular = fontInfo.files.find((f) => f.weight === 400).file;
const [title, description] = pages.home;
const html = htmlTemplate
  .replaceAll("{{TITLE}}", title)
  .replaceAll("{{DESCRIPTION}}", description)
  .replaceAll("{{CSP_META}}", CSP_META)
  .replaceAll("{{FONT_PRELOAD}}", `/fonts/${regular}`)
  .replaceAll("{{CSS_HASH}}", sha8(stylesCss))
  .replaceAll("{{JS_HASH}}", sha8(appJs));

fs.writeFileSync(path.join(PUB, "app.js"), appJs);
fs.writeFileSync(path.join(PUB, "styles.css"), stylesCss);
fs.writeFileSync(path.join(PUB, "logo-h64.png"), logoH64); // 이미지 이름: logo-h64.png
fs.writeFileSync(path.join(PUB, "index.html"), html);

// 빌드 로그: 도구 버전, 파일별 바이트·gzip 바이트
const files = ["index.html", "app.js", "styles.css", "logo-h64.png", ...fontInfo.files.map((f) => `fonts/${f.file}`)].map((rel) => { // 이미지 이름: logo-h64.png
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
