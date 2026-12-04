// API 처리기 시험 (BE-26, BE-10): 브라우저 없이 api/contact.js, api/recruit.js 를 tests/api-harness.cjs 로 단독 실행합니다.
// BE-26: fs.promises.readFile 실패 3회 모두 500 JSON, 성공 3회 모두 200 {ok:true}. 로그·응답에 오류 원문·경로·스택 없음.
// BE-10: 상한 4MB 가 api/_utils.js, server.js, src/content/limits.js 에서 같은 값. 거절 응답 모양(400 {error}) 그대로.
// 실제 메일 발송 0(SMTP 목), 네트워크 연결 시도 0.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { save, summary, SITE } from "./common.mjs";
import { UPLOAD_LIMIT_BYTES, UPLOAD_LIMIT_LABEL, MAX_MESSAGE } from "../src/content/limits.js";

const FOUR_MB = 4 * 1024 * 1024;
const VERCEL_BODY_LIMIT = 4.5 * 1024 * 1024; // Vercel 서버리스 함수 request body 한도
const checks = [];
const add = (id, pass, detail) => checks.push({ id, pass, detail });
const run = (api, mode) => JSON.parse(execFileSync("node", [path.join(SITE, "tests", "api-harness.cjs"), api, mode], { cwd: SITE, encoding: "utf8", timeout: 30000 }).trim().split("\n").pop());
const leak = (r) => {
  const text = JSON.stringify(r.response) + "\n" + r.logs.map((l) => l.text).join("\n");
  return ["EIO", "i/o error", "be26-secret-path", "upload_tmpfile", "    at "].filter((s) => text.includes(s));
};

const runs = [];
for (const api of ["contact", "recruit"]) {
  const fail = [1, 2, 3].map(() => run(api, "fail"));
  const ok = [1, 2, 3].map(() => run(api, "ok"));
  const parseErr = run(api, "parseError");
  runs.push(...fail, ...ok, parseErr);
  add(`BE-26 ${api} readFile 실패 3회 모두 500 {error} (거부·무응답 0, 메일 0)`,
    fail.every((r) => !r.rejected && r.response && r.response.status === 500 && r.response.body && typeof r.response.body.error === "string" && Object.keys(r.response.body).length === 1 && r.sendMailCalls === 0),
    fail.map((r) => ({ rejected: r.rejected, response: r.response, sendMailCalls: r.sendMailCalls })));
  add(`BE-26 ${api} readFile 실패 시 응답·로그에 오류 원문·경로·스택 없음, 일반 메시지 로그 1줄`,
    fail.every((r) => leak(r).length === 0 && r.logs.filter((l) => l.level === "error").length === 1),
    fail.map((r) => ({ leak: leak(r), logs: r.logs })));
  add(`BE-26 ${api} readFile 성공 3회 모두 200 {ok:true}, 메일 목 호출 1회씩`,
    ok.every((r) => !r.rejected && r.response && r.response.status === 200 && JSON.stringify(r.response.body) === '{"ok":true}' && r.sendMailCalls === 1),
    ok.map((r) => ({ response: r.response, sendMailCalls: r.sendMailCalls })));
  add(`BE-10 ${api} formidable maxFileSize = 4MB (${FOUR_MB})`, [...fail, ...ok].every((r) => r.maxFileSize === FOUR_MB), [...new Set([...fail, ...ok].map((r) => r.maxFileSize))]);
  add(`BE-10 ${api} 상한 초과 파싱 오류 응답 모양 그대로 400 {error}`,
    !parseErr.rejected && parseErr.response.status === 400 && Object.keys(parseErr.response.body).join() === "error" && parseErr.sendMailCalls === 0, parseErr.response);
}
add("실제 메일 발송 0, 네트워크 연결 시도 0 (모든 실행)", runs.every((r) => r.netAttempts.length === 0), runs.flatMap((r) => r.netAttempts));

// BE-10 상한 값이 서버·서버리스·화면에서 같음
const utilsSrc = fs.readFileSync(path.join(SITE, "api", "_utils.js"), "utf8");
const serverSrc = fs.readFileSync(path.join(SITE, "server.js"), "utf8");
const evalLimit = (src) => { const m = src.match(/^const FILE_LIMIT = ([\d.\s*]+);/m); return m ? Function(`return (${m[1]})`)() : null; };
const limits = { utils: evalLimit(utilsSrc), server: evalLimit(serverSrc), feBytes: UPLOAD_LIMIT_BYTES, feLabel: UPLOAD_LIMIT_LABEL };
add("BE-10 상한 4MB: api/_utils.js, server.js, limits.js 바이트 값과 표시 글자 4MB", limits.utils === FOUR_MB && limits.server === FOUR_MB && limits.feBytes === FOUR_MB && limits.feLabel === "4MB", limits);
const appJs = fs.readFileSync(path.join(SITE, "public", "app.js"), "utf8");
add("BE-10 빌드 결과 public/app.js 에 옛 표시 글자 4.5MB 없음, 4MB 안내 있음", !appJs.includes("4.5MB") && appJs.includes('"4MB"'), { has45: appJs.includes("4.5MB") });

// BE-10 수용 기준: 4MB 파일 + 5,000자(한글, UTF-8 3바이트) 문의 본문이 Vercel 본문 한도 4.5MB 안에 듦 (네트워크 없이 multipart 본문 크기만 계산)
const fd = new FormData();
fd.append("name", "가".repeat(100));
fd.append("email", "a@example.com");
fd.append("message", "가".repeat(MAX_MESSAGE));
fd.append("file", new Blob([Buffer.alloc(UPLOAD_LIMIT_BYTES, 0x41)], { type: "application/pdf" }), "exact.pdf");
const bodyBytes = (await new Request("http://127.0.0.1/api/contact", { method: "POST", body: fd }).arrayBuffer()).byteLength;
add("BE-10 4MB 파일 + 5,000자 + 이름 100자 multipart 본문 < 4.5MB", bodyBytes < VERCEL_BODY_LIMIT, { bodyBytes, limit: VERCEL_BODY_LIMIT, margin: VERCEL_BODY_LIMIT - bodyBytes });

// package.json·lock 은 6266c0e(BE-10·26 앞) 와 같음
const pkgDiff = execFileSync("git", ["diff", "6266c0e", "--", "package.json", "package-lock.json"], { cwd: SITE, encoding: "utf8" });
add("package.json·lock 변경 0", pkgDiff === "", pkgDiff.slice(0, 300));

const res = summary("api", checks);
save("api.json", { ...res, runs });
