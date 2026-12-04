// 시험용 정적 서버. 127.0.0.1 에만 묶고, vercel.json 의 headers 를 같은 값으로 붙입니다.
// /api/* 는 처리하지 않습니다(시험은 page.route 목 응답으로만 합니다. 메일 발송 0).
// 사용: node tests/serve.mjs --root public --vercel vercel.json --port 0
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".png": "image/png", ".woff": "font/woff", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
};

// vercel.json source 패턴(path-to-regexp 꼴)을 정규식으로 바꿉니다. 이 저장소가 쓰는 꼴만 다룹니다.
function sourceToRegex(src) {
  return new RegExp("^" + src.replace(/\./g, "\\.") + "$");
}

export function headerRules(vercelPath) {
  const conf = JSON.parse(fs.readFileSync(vercelPath, "utf8"));
  return (conf.headers || []).map((h) => ({ re: sourceToRegex(h.source), headers: h.headers }));
}

export function startServer({ root, vercel, port = 0 }) {
  const rules = vercel ? headerRules(vercel) : [];
  const absRoot = path.resolve(root);
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    let pathname = decodeURIComponent(url.pathname);
    for (const r of rules) {
      if (r.re.test(pathname)) for (const h of r.headers) res.setHeader(h.key, h.value);
    }
    if (pathname.startsWith("/api/")) {
      res.statusCode = 501;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "not served in tests" }));
      return;
    }
    if (pathname === "/") pathname = "/index.html";
    const file = path.join(absRoot, pathname);
    if (!file.startsWith(absRoot + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.statusCode = 404;
      res.end("not found");
      return;
    }
    const type = TYPES[path.extname(file)] || "application/octet-stream";
    res.setHeader("Content-Type", type);
    // 배포 환경(Vercel)처럼 글자 파일은 gzip 으로 줍니다(성능 측정용). 이미지·글꼴은 그대로.
    const textual = /^(text\/|application\/(json|xml))/.test(type);
    if (textual && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Vary", "Accept-Encoding");
      res.end(zlib.gzipSync(fs.readFileSync(file)));
      return;
    }
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      const { port: p } = server.address();
      resolve({ server, origin: `http://127.0.0.1:${p}`, close: () => new Promise((r) => server.close(r)) });
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
  const here = path.dirname(fileURLToPath(import.meta.url));
  const s = await startServer({
    root: arg("--root", path.join(here, "..", "public")),
    vercel: arg("--vercel", path.join(here, "..", "vercel.json")),
    port: Number(arg("--port", "4173")),
  });
  console.log(`serving on ${s.origin}`);
}
