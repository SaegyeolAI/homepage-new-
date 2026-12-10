// 저장소 시험 (acceptance "저장소"): 이미지 이름 주석, 빌드 재현성, push·vercel 0회, 인라인 style·dangerouslySetInnerHTML·eval 0, 하드코딩 색 0
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { save, summary, SITE, REAL_SCREENS, EVIDENCE } from "./common.mjs";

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

// 6) 여울 실제 화면 3장 (HP-FE-03 4.6, HP-FE-05 FL-10 안 B: 동의 화면 이름에서 화면 번호를 빼고 세 띠 이어 붙임, 보고서 두 장 막대 칠함·비전문가용 아래 잘라 냄)
// 이미지 이름: yeoul-consent.png, yeoul-report-nonexpert.png, yeoul-report-expert.png
const SHOTS = [["yeoul-consent.png", 473], ["yeoul-report-nonexpert.png", 671], ["yeoul-report-expert.png", 880]]; // 이미지 이름: yeoul-consent.png, yeoul-report-nonexpert.png, yeoul-report-expert.png
// 동의 화면 srcset 작은 폭 두 장(REV-FE-20261205-03 F-5). [이름, 폭, 높이]. 이미지 이름: yeoul-consent-720.png, yeoul-consent-1080.png
const CONSENT_SMALL = [["yeoul-consent-720.png", 720, 236], ["yeoul-consent-1080.png", 1080, 355]]; // 이미지 이름: yeoul-consent-720.png, yeoul-consent-1080.png
// PNG 청크 목록과 IHDR 폭·높이
const pngInfo = (buf) => {
  const chunks = [];
  for (let o = 8; o + 8 <= buf.length;) { const len = buf.readUInt32BE(o); chunks.push(buf.toString("latin1", o + 4, o + 8)); o += 12 + len; }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), chunks };
};
const META_CHUNKS = ["tEXt", "iTXt", "zTXt", "eXIf"];
const img1 = [...SHOTS.map(([name, h]) => [name, 1440, h]), ...CONSENT_SMALL].map(([name, w, h]) => {
  const p = path.join(SITE, "public", name);
  if (!fs.existsSync(p)) return { name, missing: true, ok: false };
  const info = pngInfo(fs.readFileSync(p));
  return { name, ...info, expectW: w, expectH: h, meta: info.chunks.filter((c) => META_CHUNKS.includes(c)), ok: info.width === w && info.height === h && !info.chunks.some((c) => META_CHUNKS.includes(c)) };
});
// 이름은 HP-FE-03 명세 4.6 그대로 두고, r2(REV-FE-20261205-03 F-5)에서 S-07 720×511·1080×767 두 장을 같은 검사에 더함
checks.push({ id: "R-IMG-1 실제 화면 3장: public 파일 폭 1440, 높이 473·671·880(작은 폭 720×236·1080×355), PNG 청크에 tEXt·iTXt·zTXt·eXIf 0개 (v3: FL-10 안 B)", pass: img1.length === 5 && img1.every((r) => r.ok), detail: img1 });
const sharp = createRequire(path.join(process.env.NPM_TOOLS || "/opt/npm-tools/node_modules", "_resolver.js"))("sharp");
const sha = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const img2 = [];
// HP-FE-05b (보안 재확인 5-3 안 A): 캡처 원본은 저장소 밖(real-screens, originals-backup)에만 두고, src/assets/screens 에는 가리기·자르기를 끝낸 1888 폭 그림을 둡니다.
// 검사: 저장소 밖 원본(sha 로 찾음)을 scripts/mask-screens.mjs 로 다시 가리면 src/assets/screens 바이트와 같음, 저장소 그림은 원본과 sha 가 다름(원본이 저장소에 없음),
// 원본 왼쪽·오른쪽 끝 4열 한 색(사이드바 0), 가린 그림 크기 1888×620·1888×880·1888×1154.
const { maskAll, SCREENS: MASKS } = await import(path.join(SITE, "scripts", "mask-screens.mjs"));
const realShas = fs.existsSync(REAL_SCREENS) ? new Set(fs.readdirSync(REAL_SCREENS).filter((f) => f.endsWith(".png")).map((f) => sha(path.join(REAL_SCREENS, f)))) : new Set(); // 이미지 이름: (real-screens 폴더 안 원본)
const remade = fs.existsSync(REAL_SCREENS) ? Object.fromEntries(await maskAll(REAL_SCREENS).catch(() => [])) : {};
const MASKED_SIZE = { "yeoul-consent.png": [1888, 620], "yeoul-report-nonexpert.png": [1888, 880], "yeoul-report-expert.png": [1888, 1154] }; // 이미지 이름: yeoul-consent.png, yeoul-report-nonexpert.png, yeoul-report-expert.png
for (const [name] of SHOTS) {
  const copy = path.join(SITE, "src", "assets", "screens", name);
  const m = MASKS.find((x) => x.name === name);
  const orig = m && fs.existsSync(REAL_SCREENS) ? fs.readdirSync(REAL_SCREENS).map((f) => path.join(REAL_SCREENS, f)).find((f) => f.endsWith(".png") && sha(f).startsWith(m.fromSha)) : null; // 이미지 이름: (원본 폴더 안 .png, sha 로 찾음)
  if (!orig || !fs.existsSync(copy)) { img2.push({ name, origFound: !!orig, copyExists: fs.existsSync(copy), ok: false }); continue; }
  // 원본 왼쪽·오른쪽 끝 4열 화소가 모두 한 색인지(사이드바·상단 바가 들어오지 않았는지)
  const { data, info } = await sharp(orig).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const colors = new Set();
  for (let y = 0; y < info.height; y++) for (const x of [0, 1, 2, 3, info.width - 4, info.width - 3, info.width - 2, info.width - 1]) {
    const i = (y * info.width + x) * info.channels;
    colors.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
  }
  const cinfo = pngInfo(fs.readFileSync(copy));
  const sameAsRemade = !!remade[name] && Buffer.compare(remade[name], fs.readFileSync(copy)) === 0;
  img2.push({ name, origSha256: sha(orig), copySha256: sha(copy), copyIsOriginal: realShas.has(sha(copy)), sameAsRemade, size: [cinfo.width, cinfo.height], metaChunks: cinfo.chunks.filter((c) => META_CHUNKS.includes(c)), edgeColors: [...colors].slice(0, 5),
    ok: sameAsRemade && !realShas.has(sha(copy)) && colors.size === 1 && cinfo.width === MASKED_SIZE[name][0] && cinfo.height === MASKED_SIZE[name][1] && cinfo.chunks.every((c) => !META_CHUNKS.includes(c)) });
}
checks.push({ id: "R-IMG-2 실제 화면 3장: src/assets/screens 는 저장소 밖 원본을 mask-screens.mjs 로 가린 결과와 바이트 같음(원본 자체는 저장소에 없음), 원본 왼쪽·오른쪽 끝 4열 한 색(사이드바 0) (v3: HP-FE-05b 보안 5-3 안 A)", pass: img2.length === 3 && img2.every((r) => r.ok), detail: { dir: REAL_SCREENS, rows: img2 } });

// R-IMG-3 (REV-FE-20261205-03 F-5): theme-boot.js 미리 받기의 srcset·sizes 글자가 shots.js 한 곳에서 옴, 자리표시 글자 0
{
  const { CONSENT } = await import(path.join(SITE, "src", "content", "shots.js")); // HP-FE-05 C-6: 내보내기 이름 CONSENT
  const boot = fs.readFileSync(path.join(SITE, "public", "theme-boot.js"), "utf8");
  const got = { srcset: (boot.match(/"imagesrcset", "([^"]*)"/) || [])[1], sizes: (boot.match(/"imagesizes", "([^"]*)"/) || [])[1] };
  const leftovers = boot.match(/__[A-Z0-9_]+__/g) || [];
  checks.push({ id: "R-IMG-3 동의 화면 srcset·preload 값이 shots.js 한 곳에서 옴 (v3: C-6 이름 CONSENT): public/theme-boot.js 안 srcset·sizes 글자와 shots.js 값 같음, 자리표시 글자 0",
    pass: got.srcset === CONSENT.srcset && got.sizes === CONSENT.sizes && leftovers.length === 0, detail: { shots: { srcset: CONSENT.srcset, sizes: CONSENT.sizes }, themeBoot: got, leftovers } });
}


// ---- HP-FE-05 ----
// C-4: 빌드 결과 그림 5장(세 그림 + 작은 폭 둘)에 PNG 글자 덩어리(tEXt·iTXt·zTXt·eXIf) 0. PNG 청크를 직접 읽음(새 패키지 없음)
{
  const names = [...SHOTS.map(([n]) => n), ...CONSENT_SMALL.map(([n]) => n)];
  const rows = names.map((n) => { const p = path.join(SITE, "public", n); if (!fs.existsSync(p)) return { n, missing: true }; const info = pngInfo(fs.readFileSync(p)); return { n, chunks: [...new Set(info.chunks)], meta: info.chunks.filter((c) => META_CHUNKS.includes(c)) }; });
  if (fs.existsSync(EVIDENCE)) fs.writeFileSync(path.join(EVIDENCE, "png-chunks.json"), JSON.stringify(rows, null, 1));
  checks.push({ id: "C-4 빌드 결과 그림 5장 PNG 글자 덩어리(tEXt·iTXt·zTXt·eXIf) 0 (HP-FE-05 보안 C-4)", pass: rows.length === 5 && rows.every((r) => !r.missing && r.meta.length === 0), detail: rows });
}
// C-6: shots.js width·height = 빌드 PNG 실제 크기
{
  const { CONSENT, REPORT_SHOTS } = await import(path.join(SITE, "src", "content", "shots.js"));
  const rows = [["yeoul-consent.png", CONSENT], ...Object.entries(REPORT_SHOTS)].map(([n, v]) => { const info = pngInfo(fs.readFileSync(path.join(SITE, "public", n))); return { n, shots: [v.width, v.height], file: [info.width, info.height], src: v.src === `/${n}` }; }); // 이미지 이름: yeoul-consent.png
  checks.push({ id: "C-6 shots.js width·height = 빌드 PNG 실제 크기, src 이름 같음 (HP-FE-05 보안 C-6)", pass: rows.length === 3 && rows.every((r) => r.src && r.shots[0] === r.file[0] && r.shots[1] === r.file[1]), detail: rows });
}
// I-1 이음매 행 확인 결과 파일(빌드 밖 확인 스크립트 seams.py 결과)이 증거 폴더에 있고, 맞붙는 행이 화소 단위로 같음
{
  const p = path.join(EVIDENCE, "seams.json");
  const j = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null;
  checks.push({ id: "I-1 이음매 행 확인 결과 파일 있음(seams.json), 맞붙는 두 행 화소 같음 (HP-FE-05 FL-10)", pass: !!j && j.seams.length === 2 && j.okPixelIdentical === true, detail: j ? { ok: j.ok, okPixelIdentical: j.okPixelIdentical, seams: j.seams.map((x) => [x.above.y, x.below.y, x.pixelIdentical]) } : "seams.json 없음" });
}
// G-1·G-2·G-3 (명세 FL-10, 보안 10-4 보완): 번들 grep
{
  const esbuild = createRequire(path.join(process.env.NPM_TOOLS || "/opt/npm-tools/node_modules", "_resolver.js"))("esbuild");
  // HP-FE-05b (보안 재확인 5-3 안 B): 보안 10-4 금지 낱말 15개를 공개 저장소에 글자로 두지 않고 [sha256(UTF-8), 글자 수] 로 적습니다.
  // 검사는 대상 글을 글자 수마다 미끄러지는 창으로 잘라 해시해 맞춥니다(정규식 대신, 검사력 같음). 낱말 원문은 저장소 밖 증거(fe-evidence-HP-FE-05/tools)에만.
  // 목록 순서는 10-4 정규식 순서 그대로입니다. 12번째 낱말은 React SVG 속성 이름에도 들어 있어 G-2 에서는 따로 봅니다.
  const BANNED = [
    ["7e8f90bd8ee5bc408867138e5704da86cac544457a56105612663e35710f72f0", 2],
    ["eaba2fc8b501189b8e9abfa2e0feab57e75819331a3bb7886e11a41ca0f9ec19", 5],
    ["54bf183e37e5e8de82262ad299809fe35a3eba4254cd17be085ae667cd7fb304", 4],
    ["89676b1a1fffa462e2ff33e192ced4aa90834c3fb8478b778866d2f7a11d84d2", 5],
    ["b5087f961f3c4f86d0948c686dcbd0bd9ece06c569fa570f0c40dd0af94c71ad", 13],
    ["dfa0a14d199e8de2f179820a86c0edf0b8efc08bf88c15080e09c4549d46bc8e", 8],
    ["5985e8f54549ca46bc45f7ffee3e46bf2be0bf43a6c76c963755169ca996b8d4", 7],
    ["38540467640cec43cab7b5963d45273249c91682d9615c61853fbe7f3d02a538", 5],
    ["d56c93f75652531afdd18dd2f39ba8b30c2d0a8f6da0802084fabce409bdba40", 9],
    ["8f51244525b6bee1e8eae38e2f5a01ca4ed1860a4844fb3d420da02ed355b7b2", 9],
    ["4eb433802724b6a78d4ed7ab240b993d0d4f99763823156a686ca2929097c872", 13],
    ["ed5b8120601641c516d02ed9dc643a59648524248d5e2af877da39ea253c723e", 6],
    ["e0075a152a2d96b65223a4db4df287dd71c948a2c070ef7980d4c88c1e5b84ef", 10],
    ["48d048fac01647478abbf137a0f64cb96306e9d4d59817c88d1f27ce2ff14414", 13],
    ["b1491480a124ee1cb8dd85d966f0275579eb814815f35eacdfcfbc070bca891b", 13]
  ];
  const MARKER_SHA = BANNED[11][0];
  const hitsOf = (text, list) => {
    const out = [];
    for (const len of [...new Set(list.map(([, n]) => n))]) {
      const want = new Set(list.filter(([, n]) => n === len).map(([h]) => h));
      for (let i = 0; i + len <= text.length; i++) {
        const h = crypto.createHash("sha256").update(text.slice(i, i + len), "utf8").digest("hex");
        if (want.has(h)) out.push({ at: i, sha: h });
      }
    }
    return out;
  };
  const REACT_MARKER = new Set(["markerEnd", "marker-end", "markerMid", "marker-mid", "markerStart", "marker-start", "markerInstances"]);
  // G-1: 문구 세 파일을 한 덩이로 묶은 결과에 10-4 정규식 전체 0건
  const one = await esbuild.build({ stdin: { contents: 'import * as a from "./copy.ko.js"; import * as b from "./copy.en.js"; import * as c from "./copy.a1.js"; console.log(a, b, c);', resolveDir: path.join(SITE, "src", "content"), loader: "js" }, bundle: true, write: false, format: "esm", logLevel: "silent" });
  const copyText = Buffer.from(one.outputFiles[0].contents).toString("utf8");
  const g1 = hitsOf(copyText, BANNED);
  // G-2: public/app.js 에 marker 를 뺀 정규식 0건, marker 계열은 React 내부 이름 7종 안
  const app = fs.readFileSync(path.join(SITE, "public", "app.js"), "utf8");
  const appHits = hitsOf(app, BANNED); // 한 번만 훑고 나눔
  const g2 = appHits.filter((x) => x.sha !== MARKER_SHA).map((x) => ({ at: x.at, sha: x.sha.slice(0, 12) }));
  // marker 계열: 해시로 찾은 자리에서 뒤에 붙은 [A-Za-z-] 글자까지 읽어 낱말을 만들고, React 이름 7종(각 1건) 안인지 봅니다
  const markers = {};
  for (const { at } of appHits.filter((x) => x.sha === MARKER_SHA)) {
    let j = at + 6;
    while (j < app.length && /[A-Za-z-]/.test(app[j])) j++;
    let k = at;
    while (k > 0 && /[A-Za-z]/.test(app[k - 1])) k--;
    const w = app.slice(k, j);
    markers[w] = (markers[w] || 0) + 1;
  }
  const markerOutside = Object.keys(markers).filter((k) => !REACT_MARKER.has(k));
  // 원래 10-4 명령(grep -c, 줄 수)의 날 결과는 참고로 남김(app.js 는 한 줄이라 0 또는 1)
  const raw104Lines = new Set(appHits.map((x) => app.slice(0, x.at).split("\n").length)).size;
  // G-3: public 파일 이름에 옛 화면 번호 0, src·scripts·tests 글자에 옛 화면 번호 0
  const OLD = /[sS]07/;
  const g3Public = fs.readdirSync(path.join(SITE, "public")).filter((f) => OLD.test(f));
  const g3Src = ["src", "scripts", "tests"].flatMap((d) => walk(path.join(SITE, d))).flatMap((f) => fs.readFileSync(f, "latin1").split("\n").map((l, i) => (OLD.test(l) ? `${path.relative(SITE, f)}:${i + 1}` : null)).filter(Boolean));
  const detail = { g1, g2, markers, markerOutside, raw104Lines, g3Public, g3Src };
  if (fs.existsSync(EVIDENCE)) fs.writeFileSync(path.join(EVIDENCE, "greps-repo.json"), JSON.stringify(detail, null, 1));
  checks.push({ id: "G-1 문구 세 파일 한 덩이 번들에 보안 10-4 정규식 0건, G-2 app.js 에 marker 뺀 10-4 정규식 0건·marker 계열은 React 이름 7종 안, G-3 옛 화면 번호 이름 0 (HP-FE-05 FL-10)",
    pass: g1.length === 0 && g2.length === 0 && markerOutside.length === 0 && Object.values(markers).every((n) => n === 1) && g3Public.length === 0 && g3Src.length === 0, detail });
}

save("repo.json", summary("repo", checks));
