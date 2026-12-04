// 보존 기준선용 임시 빌드. 기준 커밋(기본 467db06)의 saegyeol-homepage 를 증거 폴더로 꺼내고,
// unpkg React 대신 작업 환경 React 를 묶은 vendor.js 로 바꿔 외부 요청 없이 띄울 수 있게 합니다.
// src 는 고치지 않습니다. 결과물은 증거 폴더에만 둡니다.
// 사용: node tests/baseline-build.mjs --ref 467db06 --out /home/claude/homepage-work/fe-evidence-HP-FE-01/baseline-site
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { toolRequire, NPM_TOOLS } from "./harness.mjs";

const esbuild = toolRequire("esbuild");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ref = arg("--ref", "467db06");
const out = path.resolve(arg("--out", "/home/claude/homepage-work/fe-evidence-HP-FE-01/baseline-site"));
const repoRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const tar = execFileSync("git", ["-C", repoRoot, "archive", "--format=tar", ref, "saegyeol-homepage"], { maxBuffer: 64 << 20 });
fs.writeFileSync(path.join(out, "_src.tar"), tar);
execFileSync("tar", ["-xf", "_src.tar"], { cwd: out });
fs.rmSync(path.join(out, "_src.tar"));
const site = path.join(out, "saegyeol-homepage");

// 1) vendor.js: React 19 (작업 환경) 을 전역 React, ReactDOM 으로 둡니다. v1 코드는 ReactDOM.createRoot 만 씁니다.
const vendorEntry = path.join(out, "_vendor-entry.js");
fs.writeFileSync(vendorEntry, 'import * as React from "react"; import * as ReactDOMClient from "react-dom/client"; window.React = React; window.ReactDOM = ReactDOMClient;\n');
await esbuild.build({ entryPoints: [vendorEntry], bundle: true, format: "iife", minify: true, target: "es2020",
  define: { "process.env.NODE_ENV": '"production"' }, nodePaths: [NPM_TOOLS], outfile: path.join(site, "public", "vendor.js"), logLevel: "warning" });
fs.rmSync(vendorEntry);

// 2) app.js: 지금 public/app.js 와 같은 순서로 src 9개를 이어 붙여 변환합니다(2장 빌드 조사와 같은 순서).
const order = ["components/chrome.jsx", "pages/home.jsx", "pages/team.jsx", "pages/product.jsx", "pages/pricing.jsx",
  "pages/privacy.jsx", "pages/terms.jsx", "pages/features.jsx", "app.jsx"];
const joined = order.map((f) => fs.readFileSync(path.join(site, "src", f), "utf8")).join("\n");
const r = await esbuild.transform(joined, { loader: "jsx", jsx: "transform", target: "es2020" });
fs.writeFileSync(path.join(site, "public", "app.js"), r.code);

// 3) index.html: unpkg 두 줄을 vendor.js 로, Google Fonts 링크·preconnect 를 뺍니다(외부 요청 차단 시험).
let html = fs.readFileSync(path.join(site, "public", "index.html"), "utf8");
html = html.replace(/\s*<script defer src="https:\/\/unpkg\.com\/react@[^>]*><\/script>/, '\n  <script defer src="/vendor.js"></script>')
  .replace(/\s*<script defer src="https:\/\/unpkg\.com\/react-dom@[^>]*><\/script>/, "")
  .replace(/\s*<link rel="preconnect"[^>]*>/g, "")
  .replace(/\s*<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/, "");
fs.writeFileSync(path.join(site, "public", "index.html"), html);
console.log(JSON.stringify({ ref, site, appBytes: r.code.length }, null, 0));
