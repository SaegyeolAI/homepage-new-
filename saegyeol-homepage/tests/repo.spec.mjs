// 저장소 시험 (acceptance "저장소"): 이미지 이름 주석, 빌드 재현성, push·vercel 0회, 인라인 style·dangerouslySetInnerHTML·eval 0, 하드코딩 색 0
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { save, summary, SITE, REAL_SCREENS } from "./common.mjs";

const checks = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const codeFiles = ["src", "scripts", "tests"].flatMap((d) => walk(path.join(SITE, d))).filter((f) => /\.(jsx?|mjs|py|html|css)$/.test(f)).concat([path.join(SITE, "public", "index.html")]);

// 1) 이미지 이름이 나오는 줄마다 이미지 이름 주석 (이미지 파일 이름: 이름.png). 확장자 목록(".png")은 이미지 이름이 아님
const IMG = /[A-Za-z0-9_}\-]+\.png\b/; // 이미지 이름: (검사 정규식, 파일 이름 아님)
const missing = [];
for (const f of codeFiles) {
  fs.readFileSync(f, "utf8").split("\n").forEach((l, i) => {
    if (IMG.test(l) && !l.includes("이미지 이름")) missing.push(`${path.relative(SITE, f)}:${i + 1}`);
  });
}
checks.push({ id: "이미지 이름이 나오는 줄마다 이미지 이름 주석", pass: missing.length === 0, detail: missing });

// 2) 같은 커밋에서 빌드 두 번 → public/ sha256 같음, 커밋된 결과와도 같음
const hashPublic = () => Object.fromEntries(walk(path.join(SITE, "public")).sort().map((f) => [path.relative(SITE, f), crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex")]));
execFileSync("node", ["--no-warnings", "scripts/build.mjs"], { cwd: SITE, stdio: "ignore" });
const h1 = hashPublic();
execFileSync("node", ["--no-warnings", "scripts/build.mjs"], { cwd: SITE, stdio: "ignore" });
const h2 = hashPublic();
const diffFiles = Object.keys({ ...h1, ...h2 }).filter((k) => h1[k] !== h2[k]);
checks.push({ id: "빌드 두 번 public/ sha256 같음", pass: diffFiles.length === 0, detail: { files: Object.keys(h1).length, diff: diffFiles } });
const dirty = execFileSync("git", ["status", "--porcelain", "--", "public"], { cwd: SITE, encoding: "utf8" }).trim();
checks.push({ id: "빌드 결과가 커밋된 public/ 과 같음(git status public 깨끗)", pass: dirty === "", detail: dirty });

// 3) push 0회, vercel CLI 0회
const remotes = execFileSync("git", ["for-each-ref", "--format=%(refname) %(objectname:short)", "refs/remotes"], { cwd: SITE, encoding: "utf8" }).trim().split("\n");
const reflog = execFileSync("git", ["reflog", "--all", "--format=%gd %gs"], { cwd: SITE, encoding: "utf8" }).trim().split("\n");
const pushLike = reflog.filter((l) => /push|update by push/i.test(l));
let vercelBin = "";
try { vercelBin = execFileSync("bash", ["-lc", "command -v vercel || true"], { encoding: "utf8" }).trim(); } catch { vercelBin = ""; }
checks.push({ id: "원격 push 0회 (원격 참조 그대로, reflog 에 push 없음)", pass: pushLike.length === 0 && remotes.every((r) => !r.includes("feat/homepage-v2")), detail: { remotes, reflogCount: reflog.length, pushLike } });
checks.push({ id: "vercel CLI 실행 0회 (작업 환경에 vercel 명령 없음)", pass: vercelBin === "", detail: vercelBin || "command -v vercel: 없음" });

// 4) 인라인 style 속성, dangerouslySetInnerHTML, eval 0 (src)
const srcFiles = walk(path.join(SITE, "src")).filter((f) => /\.(jsx?)$/.test(f));
const bad = [];
for (const f of srcFiles) {
  const s = fs.readFileSync(f, "utf8");
  if (/\sstyle=\{/.test(s)) bad.push(`${path.relative(SITE, f)}: style=`);
  if (/dangerouslySetInnerHTML/.test(s)) bad.push(`${path.relative(SITE, f)}: dangerouslySetInnerHTML`);
  if (/\beval\(|new Function\(/.test(s)) bad.push(`${path.relative(SITE, f)}: eval`);
}
checks.push({ id: "인라인 style·dangerouslySetInnerHTML·eval 0 (src)", pass: bad.length === 0, detail: bad });

// 5) 하드코딩 색: tokens.css 밖 #hex 0 (src)
const hex = [];
for (const f of walk(path.join(SITE, "src")).filter((f) => /\.(jsx?|css)$/.test(f) && !f.endsWith("tokens.css"))) {
  fs.readFileSync(f, "utf8").split("\n").forEach((l, i) => { if (/#[0-9a-fA-F]{3,8}\b/.test(l.replace(/(href|id|to|anchor)=["'{][^"'}]*["'}]/g, "")) && !/^\s*(\/\/|\/\*|\*)/.test(l)) hex.push(`${path.relative(SITE, f)}:${i + 1}: ${l.trim().slice(0, 60)}`); });
}
checks.push({ id: "tokens.css 밖 하드코딩 색 0", pass: hex.length === 0, detail: hex });

// 6) 여울 실제 화면 3장 (HP-FE-03 4.6). 이미지 이름: yeoul-consent-s07.png, yeoul-report-nonexpert.png, yeoul-report-expert.png
const SHOTS = [["yeoul-consent-s07.png", 1022], ["yeoul-report-nonexpert.png", 1825], ["yeoul-report-expert.png", 880]]; // 이미지 이름: yeoul-consent-s07.png, yeoul-report-nonexpert.png, yeoul-report-expert.png
// S-07 srcset 작은 폭 두 장(REV-FE-20261205-03 F-5). [이름, 폭, 높이]. 이미지 이름: yeoul-consent-s07-720.png, yeoul-consent-s07-1080.png
const S07_SMALL = [["yeoul-consent-s07-720.png", 720, 511], ["yeoul-consent-s07-1080.png", 1080, 767]]; // 이미지 이름: yeoul-consent-s07-720.png, yeoul-consent-s07-1080.png
// PNG 청크 목록과 IHDR 폭·높이
const pngInfo = (buf) => {
  const chunks = [];
  for (let o = 8; o + 8 <= buf.length;) { const len = buf.readUInt32BE(o); chunks.push(buf.toString("latin1", o + 4, o + 8)); o += 12 + len; }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), chunks };
};
const META_CHUNKS = ["tEXt", "iTXt", "zTXt", "eXIf"];
const img1 = [...SHOTS.map(([name, h]) => [name, 1440, h]), ...S07_SMALL].map(([name, w, h]) => {
  const p = path.join(SITE, "public", name);
  if (!fs.existsSync(p)) return { name, missing: true, ok: false };
  const info = pngInfo(fs.readFileSync(p));
  return { name, ...info, expectW: w, expectH: h, meta: info.chunks.filter((c) => META_CHUNKS.includes(c)), ok: info.width === w && info.height === h && !info.chunks.some((c) => META_CHUNKS.includes(c)) };
});
// 이름은 HP-FE-03 명세 4.6 그대로 두고, r2(REV-FE-20261205-03 F-5)에서 S-07 720×511·1080×767 두 장을 같은 검사에 더함
checks.push({ id: "R-IMG-1 실제 화면 3장: public 파일 폭 1440, 높이 1022·1825·880, PNG 청크에 tEXt·iTXt·zTXt·eXIf 0개", pass: img1.length === 5 && img1.every((r) => r.ok), detail: img1 });
const sharp = createRequire(path.join(process.env.NPM_TOOLS || "/opt/npm-tools/node_modules", "_resolver.js"))("sharp");
const sha = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const img2 = [];
for (const [name] of SHOTS) {
  const orig = path.join(REAL_SCREENS, name), copy = path.join(SITE, "src", "assets", "screens", name);
  if (!fs.existsSync(orig) || !fs.existsSync(copy)) { img2.push({ name, origExists: fs.existsSync(orig), copyExists: fs.existsSync(copy), ok: false }); continue; }
  // 원본 왼쪽·오른쪽 끝 4열 화소가 모두 한 색인지(사이드바·상단 바가 들어오지 않았는지)
  const { data, info } = await sharp(orig).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const colors = new Set();
  for (let y = 0; y < info.height; y++) for (const x of [0, 1, 2, 3, info.width - 4, info.width - 3, info.width - 2, info.width - 1]) {
    const i = (y * info.width + x) * info.channels;
    colors.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
  }
  img2.push({ name, origSha256: sha(orig), copySha256: sha(copy), edgeColors: [...colors].slice(0, 5), ok: sha(orig) === sha(copy) && colors.size === 1 });
}
checks.push({ id: "R-IMG-2 실제 화면 3장: src/assets/screens 사본 sha256 이 real-screens 원본과 같음, 원본 왼쪽·오른쪽 끝 4열 한 색(사이드바 0)", pass: img2.length === 3 && img2.every((r) => r.ok), detail: { dir: REAL_SCREENS, rows: img2 } });

// R-IMG-3 (REV-FE-20261205-03 F-5): theme-boot.js 미리 받기의 srcset·sizes 글자가 shots.js 한 곳에서 옴, 자리표시 글자 0
{
  const { S07 } = await import(path.join(SITE, "src", "content", "shots.js"));
  const boot = fs.readFileSync(path.join(SITE, "public", "theme-boot.js"), "utf8");
  const got = { srcset: (boot.match(/"imagesrcset", "([^"]*)"/) || [])[1], sizes: (boot.match(/"imagesizes", "([^"]*)"/) || [])[1] };
  const leftovers = boot.match(/__[A-Z0-9_]+__/g) || [];
  checks.push({ id: "R-IMG-3 S-07 srcset·preload 값이 shots.js 한 곳에서 옴: public/theme-boot.js 안 srcset·sizes 글자와 shots.js 값 같음, 자리표시 글자 0",
    pass: got.srcset === S07.srcset && got.sizes === S07.sizes && leftovers.length === 0, detail: { shots: { srcset: S07.srcset, sizes: S07.sizes }, themeBoot: got, leftovers } });
}

save("repo.json", summary("repo", checks));
