// API 처리기 시험 (BE-26, BE-10, BE-04, HP-BE-27): 브라우저 없이 api/contact.js 를 tests/api-harness.cjs 로,
// server.js 를 tests/server-harness.cjs 로 단독 실행합니다(포트 열지 않음).
// BE-26: fs.promises.readFile 실패 3회 모두 500 JSON, 성공 3회 모두 200 {ok:true}. 로그·응답에 오류 원문·경로·스택 없음.
// BE-10: 상한 4MB 가 api/_utils.js, server.js, src/content/limits.js 에서 같은 값. 거절 응답 모양(400 {error}) 그대로.
// BE-04: 수신 주소 기본값·빈 값·잘못된 값. HP-BE-27: sendMail 실패·오류 처리기 로그에 원문·주소·스택 없음.
// HP-BE-28: 레이트리밋 저장소(Upstash) 실패 시 요청 통과(fail-open) 그대로, 로그에 원문·REST 주소·키(IP)·토큰·스택 없음.
// HP-BE-29: 채용 API(api/recruit.js, server.js POST /api/recruit) 폐지 (대표 결정 2026-12-05 18:50). 처리기 시험은 contact 만, 폐지 확인 3건.
// HP-BE-30: 문의 첨부 임시 파일을 응답 전에 1회 삭제(법률 R-4·Q-11), contact·server.js 오류 응답 error 값은 고정 문구(대표 지시 2026-12-05 19:46, 법률 M-X2).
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
const run = (api, mode, rc = "unset") => JSON.parse(execFileSync("node", [path.join(SITE, "tests", "api-harness.cjs"), api, mode, rc], { cwd: SITE, encoding: "utf8", timeout: 30000 }).trim().split("\n").pop());
const leak = (r) => {
  const text = JSON.stringify(r.response) + "\n" + r.logs.map((l) => l.text).join("\n");
  return ["EIO", "i/o error", "be26-secret-path", "upload_tmpfile", "    at "].filter((s) => text.includes(s));
};

const runs = [];
for (const api of ["contact"]) {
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
  // 대표 지시 2026-12-05 19:46 (HP-BE-30): 파싱 오류 error 값을 formidable 원문에서 고정 문구로. 상태·모양은 그대로.
  add(`BE-10 ${api} 상한 초과 파싱 오류 응답 모양 그대로 400 {error}`,
    !parseErr.rejected && parseErr.response.status === 400 && Object.keys(parseErr.response.body).join() === "error" && parseErr.sendMailCalls === 0 && parseErr.response.body.error === "파일 크기는 4MB를 초과할 수 없습니다.", parseErr.response);
}

// BE-04 (대표 결정 2026-12-05): 수신 주소 기본값 contactsaegyeol@, 빈 값·잘못된 값은 기본값, 잘못된 값만 경고 1줄(값 없음), 서버 시작 막지 않음.
// HP-BE-27: sendMail 실패·오류 처리기 로그에 원문·주소·스택 없음, 응답 그대로.
const DEFAULT_TO = "contactsaegyeol@saegyeol.ai.kr";
const MAIL_FAIL = { error: "메일 전송 중 오류가 발생했습니다." };
const runSrv = (route, mode, rc) => JSON.parse(execFileSync("node", [path.join(SITE, "tests", "server-harness.cjs"), route, mode, rc], { cwd: SITE, encoding: "utf8", timeout: 30000 }).trim().split("\n").pop());
const recWarn = (r) => r.logs.filter((l) => l.text.includes("CONTACT_RECIPIENT"));
const logText = (r) => r.logs.map((l) => l.text).join("\n");
const leak04 = (r) => ["be04-", "Bcc"].filter((x) => logText(r).includes(x) || JSON.stringify(r.response).includes(x));
const leak27 = (r) => {
  const text = JSON.stringify(r.response) + "\n" + logText(r);
  return ["Invalid login", "Username", "be27-secret", "a@example.com", "535-5.7.8", "AUTH PLAIN", "    at "].filter((x) => text.includes(x));
};
for (const [kind, runner, targets] of [["api", run, ["contact"]], ["server.js", runSrv, ["contact"]]]) {
  for (const t of targets) {
    const byCase = Object.fromEntries(["unset", "empty", "blank", "valid", "invalid", "list", "crlf"].map((rc) => [rc, runner(t, "ok", rc)]));
    runs.push(...Object.values(byCase));
    const ok200 = (r) => !r.rejected && r.response && r.response.status === 200 && JSON.stringify(r.response.body) === '{"ok":true}' && r.sendMailCalls === 1;
    add(`BE-04 ${kind} ${t} 기본값: 설정 없음·빈 값·공백이면 ${DEFAULT_TO}, 200, 경고 0`,
      ["unset", "empty", "blank"].every((rc) => ok200(byCase[rc]) && byCase[rc].mailTo[0] === DEFAULT_TO && recWarn(byCase[rc]).length === 0),
      ["unset", "empty", "blank"].map((rc) => ({ rc, to: byCase[rc].mailTo, response: byCase[rc].response, warn: recWarn(byCase[rc]).length })));
    add(`BE-04 ${kind} ${t} 올바른 설정값은 그대로 사용, 경고 0`,
      ok200(byCase.valid) && byCase.valid.mailTo[0] === "ops-inbox@example.com" && recWarn(byCase.valid).length === 0,
      { to: byCase.valid.mailTo, warn: recWarn(byCase.valid).length });
    add(`BE-04 ${kind} ${t} 잘못된 값(형식 아님·여러 주소·줄바꿈 헤더)은 기본값, 200, 경고 1줄, 로그·응답에 설정값 없음`,
      ["invalid", "list", "crlf"].every((rc) => ok200(byCase[rc]) && byCase[rc].mailTo[0] === DEFAULT_TO && recWarn(byCase[rc]).length === 1 && recWarn(byCase[rc])[0].level === "warn" && leak04(byCase[rc]).length === 0),
      ["invalid", "list", "crlf"].map((rc) => ({ rc, to: byCase[rc].mailTo, warn: recWarn(byCase[rc]).map((l) => l.text), leak: leak04(byCase[rc]) })));
    if (kind === "server.js") {
      add(`BE-04 server.js ${t} 모든 설정 경우에서 서버 시작(listen) 막지 않음`, Object.values(byCase).every((r) => r.listened), Object.fromEntries(Object.entries(byCase).map(([k, r]) => [k, r.listened])));
    }
    const fails = [1, 2, 3].map(() => runner(t, "sendFail", "unset"));
    runs.push(...fails);
    add(`HP-BE-27 ${kind} ${t} sendMail 실패 3회 모두 500 ${JSON.stringify(MAIL_FAIL)} 그대로`,
      fails.every((r) => !r.rejected && r.response && r.response.status === 500 && JSON.stringify(r.response.body) === JSON.stringify(MAIL_FAIL) && r.sendMailCalls === 1),
      fails.map((r) => r.response));
    add(`HP-BE-27 ${kind} ${t} sendMail 실패 로그에 오류 원문·SMTP 응답·주소·스택 없음, 비식별 값(EAUTH, 535)만 1줄`,
      fails.every((r) => leak27(r).length === 0 && r.logs.filter((l) => l.level === "error").length === 1 && /"code":"EAUTH"/.test(logText(r)) && /"responseCode":535/.test(logText(r))),
      fails.map((r) => ({ leak: leak27(r), errors: r.logs.filter((l) => l.level === "error").map((l) => l.text) })));
  }
}
// HP-BE-28: Upstash limit() 이 REST 주소·토큰·키(IP)·스택이 든 오류를 던져도 요청은 막히지 않고(200, 메일 1회), 로그에는 비식별 값 1줄만.
const leak28 = (r) => {
  const text = JSON.stringify(r.response) + "\n" + logText(r);
  return ["Command failed", "EVALSHA", "be28-", "upstash.io", "https://", "203.0.113.77", "10.0.0.1", "saegyeol_rl", "pipeline", "    at "].filter((x) => text.includes(x));
};
for (const t of ["contact"]) {
  const rl = [1, 2, 3].map(() => run(t, "rlFail"));
  runs.push(...rl);
  add(`HP-BE-28 api ${t} 레이트리밋 저장소 실패 3회 모두 요청 통과(fail-open): 200 {ok:true}, limit 호출 1회, 메일 목 1회`,
    rl.every((r) => !r.rejected && r.response && r.response.status === 200 && JSON.stringify(r.response.body) === '{"ok":true}' && r.rlCalls === 1 && r.sendMailCalls === 1),
    rl.map((r) => ({ response: r.response, rlCalls: r.rlCalls, sendMailCalls: r.sendMailCalls })));
  add(`HP-BE-28 api ${t} 레이트리밋 실패 로그에 오류 원문·REST 주소·토큰·키(IP)·스택 없음, [rate-limit] 비식별 값 1줄`,
    rl.every((r) => leak28(r).length === 0 && r.logs.length === 1 && r.logs[0].level === "error" && r.logs[0].text === '[rate-limit] Upstash 오류, 요청 통과 처리: {"name":"UpstashError"}'),
    rl.map((r) => ({ leak: leak28(r), logs: r.logs })));
}

const eh = runSrv("errorHandler", "ok", "unset");
runs.push(eh);
add("HP-BE-27 server.js 오류 처리기: 응답 500 그대로, 로그에 원문·주소·스택 없음, 비식별 값만",
  eh.response && eh.response.status === 500 && JSON.stringify(eh.response.body) === '{"error":"요청 처리 중 오류가 발생했습니다."}' && leak27(eh).length === 0 && /"code":"ESOCKET"/.test(logText(eh)),
  { response: eh.response, leak: leak27(eh), logs: eh.logs });

// HP-BE-30: 문의 첨부 임시 파일 삭제(법률 R-4·Q-11)와 오류 응답 고정 문구(대표 지시 2026-12-05 19:46, 법률 M-X2)
const SECRET_PATH = "/tmp/be26-secret-path/upload_tmpfile";
// 레이트리미터 모듈이 불릴 때 남기는 기존 경고 1줄(Upstash 미설정)은 이 작업의 로그가 아니므로 "로그 0줄" 셈에서 뺍니다.
const RL_UNSET_WARN = "[rate-limit] UPSTASH_REDIS_REST_URL/TOKEN 미설정";
const ownLogs = (r) => r.logs.filter((l) => !(l.level === "warn" && l.text.startsWith(RL_UNSET_WARN)));
const unlinkFirst = (r) => r.events.includes("unlink") && r.events.includes("json") && r.events.indexOf("unlink") < r.events.indexOf("json");
{
  const withFile = Object.fromEntries(["ok", "fail", "sendFail", "badMime", "missing", "parseError", "parseOther"].map((m) => [m, run("contact", m)]));
  runs.push(...Object.values(withFile));
  add("HP-BE-30 첨부가 있는 모든 경우 임시 파일 1회 삭제, 응답보다 먼저",
    Object.values(withFile).every((r) => !r.rejected && r.response && JSON.stringify(r.unlinkCalls) === JSON.stringify([SECRET_PATH]) && unlinkFirst(r)),
    Object.fromEntries(Object.entries(withFile).map(([m, r]) => [m, { status: r.response && r.response.status, unlinkCount: r.unlinkCalls.length, sameAsSecret: r.unlinkCalls.every((p) => p === SECRET_PATH), events: r.events }])));
  const noFile = run("contact", "noFile");
  runs.push(noFile);
  add("HP-BE-30 첨부 없음이면 unlink 0회",
    !noFile.rejected && noFile.unlinkCalls.length === 0 && noFile.response && noFile.response.status === 200 && JSON.stringify(noFile.response.body) === '{"ok":true}',
    { response: noFile.response, unlinkCount: noFile.unlinkCalls.length, events: noFile.events });
  const uf = [1, 2, 3].map(() => run("contact", "unlinkFail"));
  runs.push(...uf);
  const leak30 = (r) => {
    const text = JSON.stringify(r.response) + "\n" + logText(r);
    return [SECRET_PATH, "be26-secret-path", "upload_tmpfile", "permission denied", "unlink '", "    at "].filter((x) => text.includes(x));
  };
  add("HP-BE-30 삭제 실패는 응답을 바꾸지 않고 비식별 로그 1줄",
    uf.every((r) => {
      const errs = r.logs.filter((l) => l.level === "error");
      return !r.rejected && r.response && r.response.status === 200 && JSON.stringify(r.response.body) === '{"ok":true}' && r.sendMailCalls === 1
        && ownLogs(r).length === 1 && errs.length === 1 && errs[0].text.startsWith("문의 첨부 임시 파일 삭제 오류:") && errs[0].text.includes('"code":"EACCES"') && leak30(r).length === 0;
    }),
    uf.map((r) => ({ response: r.response, sendMailCalls: r.sendMailCalls, errors: r.logs.filter((l) => l.level === "error").map((l) => l.text), leak: leak30(r).length })));
  const gone = run("contact", "unlinkGone");
  runs.push(gone);
  add("HP-BE-30 이미 없는 파일(ENOENT)은 로그 0",
    !gone.rejected && ownLogs(gone).length === 0 && gone.response && gone.response.status === 200 && JSON.stringify(gone.response.body) === '{"ok":true}',
    { response: gone.response, logs: ownLogs(gone).map((l) => l.text) });
  const rawIn = (r, marks) => marks.filter((x) => JSON.stringify(r.response).includes(x));
  const pe = withFile.parseError, po = withFile.parseOther;
  add("HP-BE-30 contact 파싱 오류 응답이 고정 문구",
    pe.response.status === 400 && JSON.stringify(pe.response.body) === '{"error":"파일 크기는 4MB를 초과할 수 없습니다."}'
      && po.response.status === 400 && JSON.stringify(po.response.body) === '{"error":"요청 형식이 올바르지 않습니다."}'
      && [pe, po].every((r) => rawIn(r, ["be30-raw-marker", "maxFileSize", "options."]).length === 0 && ownLogs(r).length === 0),
    [pe, po].map((r) => ({ mode: r.mode, response: r.response, raw: rawIn(r, ["be30-raw-marker", "maxFileSize", "options."]), logs: ownLogs(r).length })));
  const EH_EXPECT = { jsonParse: [400, "요청 형식이 올바르지 않습니다."], charset: [415, "지원하지 않는 요청 형식입니다."], tooLarge: [413, "요청 크기가 너무 큽니다."], mime: [400, "허용되지 않는 파일 형식입니다."] };
  const ehRuns = Object.fromEntries(Object.keys(EH_EXPECT).map((m) => [m, runSrv("errorHandler", m, "unset")]));
  runs.push(...Object.values(ehRuns));
  const EH_MARKS = ["be30-raw-marker", "BE30-CHARSET-MARKER", "Unexpected token", "charset"];
  add("HP-BE-30 server.js 오류 처리기 4xx 고정 문구, 상태 그대로",
    Object.entries(EH_EXPECT).every(([m, [st, msg]]) => { const r = ehRuns[m]; return !r.rejected && r.response && r.response.status === st && JSON.stringify(r.response.body) === JSON.stringify({ error: msg }) && rawIn(r, EH_MARKS).length === 0 && r.logs.length === 0; }),
    Object.fromEntries(Object.entries(ehRuns).map(([m, r]) => [m, { response: r.response, raw: rawIn(r, EH_MARKS), logs: r.logs.length }])));
  const e5 = runSrv("errorHandler", "status5xx", "unset");
  runs.push(e5);
  const e5text = JSON.stringify(e5.response) + "\n" + logText(e5);
  add("HP-BE-30 server.js err.status 5xx 는 기존 500 경로",
    !e5.rejected && e5.response && e5.response.status === 500 && JSON.stringify(e5.response.body) === '{"error":"요청 처리 중 오류가 발생했습니다."}'
      && e5.logs.length === 1 && e5.logs[0].level === "error" && /^요청 처리 오류: \{[^\n]*\}$/.test(e5.logs[0].text) && !["be30-raw-marker", "upstream failed", "    at "].some((x) => e5text.includes(x)),
    { response: e5.response, logs: e5.logs.map((l) => l.text) });
  // 소스 검사: api/*.js 전체와 server.js
  const apiDir = path.join(SITE, "api");
  const srcFiles = [...fs.readdirSync(apiDir).filter((f) => f.endsWith(".js")).map((f) => `api/${f}`), "server.js"];
  const hits = srcFiles.flatMap((f) => fs.readFileSync(path.join(SITE, f), "utf8").split("\n").map((l, i) => [f, i + 1, l])
    .filter(([, , l]) => /json\(\{[^}]*err\.message/.test(l) || /error: err\./.test(l)).map(([ff, i]) => `${ff}:${i}`));
  add("HP-BE-30 서버 코드에 err.message 를 응답에 넣는 코드 0",
    hits.length === 0,
    { files: srcFiles, hits });
  // FE 확인(N-2): 이 작업 커밋과 작업 트리의 src·public 변경 0, 화면 코드가 응답 본문 error 값을 읽지 않음 (HP-FE-05 FL-7 뒤 오류 문구 선택은 toast.jsx)
  const git = (...a) => execFileSync("git", a, { cwd: SITE, encoding: "utf8" });
  const be30Commit = git("log", "-1", "--format=%H", "--grep=^\\[BE\\] HP-BE-30", "-E").trim();
  const feStat = git("diff", "--stat", "HEAD", "--", "src", "public") + (be30Commit ? git("diff", "--stat", `${be30Commit}~1`, be30Commit, "--", "src", "public") : "");
  const formsSrc = fs.readFileSync(path.join(SITE, "src", "domain", "forms.jsx"), "utf8");
  const submitSrc = fs.readFileSync(path.join(SITE, "src", "domain", "submit.js"), "utf8");
  // HP-FE-05 FL-7: 오류 문구 선택이 양식 안 Alert(copy.error.general)에서 토스트 KINDS.error(F.error.general)로 옮겨감
  const toastSrc = fs.readFileSync(path.join(SITE, "src", "domain", "toast.jsx"), "utf8");
  const readsBodyError = (src) => src.split("\n").filter((l) => !/^\s*\/\//.test(l)).filter((l) => /(res|response|body|data|json)\??\.error\b|\.json\(\)\s*\)?\s*\.(then|error)|=\s*await\s+\w+\.json\(\)/.test(l));
  const fixedCopy = {
    general: /^\s*error:\s*\{[^}\n]*text:\s*\(F\)\s*=>\s*F\.error\.general\s*,/m.test(toastSrc), // 서버 오류 문구는 copy 고정값
    fromCopy: /text=\{spec\.text\(C\.contact\.form\)\}/.test(toastSrc), // 토스트 글자는 copy 에서만
    kindGuard: /if \(KINDS\[t\.kind\]\)/.test(toastSrc), // 모르는 종류는 띄우지 않음
    formsKind: /const result = await postForm\(/.test(formsSrc) && /notify\(result\)/.test(formsSrc), // 양식은 결과 종류 문자열만 넘김
  };
  add("HP-BE-30 FE 변경 0, 화면은 서버 error 값을 쓰지 않음(N-2)",
    feStat.trim() === "" && readsBodyError(formsSrc).length === 0 && readsBodyError(submitSrc).length === 0 && readsBodyError(toastSrc).length === 0 && Object.values(fixedCopy).every(Boolean),
    { be30Commit: be30Commit ? be30Commit.slice(0, 7) : "(커밋 전: 작업 트리만)", feStat: feStat.trim(), forms: readsBodyError(formsSrc), submit: readsBodyError(submitSrc), toast: readsBodyError(toastSrc), fixedCopy, note: "N-2 화면 검사는 form 조각(tests/form.spec.mjs) 결과로 확인" });
}

// 소스: catch 에서 오류 객체 전체를 넘기는 로그 0, 두 구현(api/_utils.js·server.js)의 resolveRecipient·errorSummary 같음, .env.example 기본값
const srcs = { "api/_utils.js": fs.readFileSync(path.join(SITE, "api", "_utils.js"), "utf8"), "api/_ratelimit.js": fs.readFileSync(path.join(SITE, "api", "_ratelimit.js"), "utf8"), "api/contact.js": fs.readFileSync(path.join(SITE, "api", "contact.js"), "utf8"), "server.js": fs.readFileSync(path.join(SITE, "server.js"), "utf8") };
const rawErrLogs = Object.entries(srcs).flatMap(([f, s]) => s.split("\n").map((l, i) => [f, i + 1, l]).filter(([, , l]) => /console\.(error|warn|log)\([^)]*,\s*err\s*\)/.test(l)).map(([ff, i]) => `${ff}:${i}`));
add("HP-BE-27 api/*.js·server.js 에 오류 객체 전체를 넘기는 console 호출 0", rawErrLogs.length === 0, rawErrLogs);
// HP-BE-28: 오류 원문(err.message·err.stack 등 err 의 속성)을 넘기는 console 호출 0, _ratelimit.js 는 _utils 의 errorSummary 를 씀(구현 하나)
const rawErrProps = Object.entries(srcs).flatMap(([f, s]) => s.split("\n").map((l, i) => [f, i + 1, l]).filter(([, , l]) => /console\.(error|warn|log)\(.*\berr\.[A-Za-z_]/.test(l)).map(([ff, i]) => `${ff}:${i}`));
add("HP-BE-28 api/*.js·server.js 에 err.message 같은 오류 원문 속성을 넘기는 console 호출 0", rawErrProps.length === 0, rawErrProps);
add("HP-BE-28 api/_ratelimit.js 는 ./_utils 의 errorSummary 를 가져다 쓰고 자체 구현 없음",
  /^const \{ errorSummary \} = require\("\.\/_utils"\);$/m.test(srcs["api/_ratelimit.js"]) && !/function errorSummary/.test(srcs["api/_ratelimit.js"]) && /errorSummary\(err\)/.test(srcs["api/_ratelimit.js"]),
  srcs["api/_ratelimit.js"].split("\n").filter((l) => l.includes("errorSummary")));
const fnSrc = (s, name) => { const m = s.match(new RegExp(`^function ${name}\\([\\s\\S]*?^\\}$`, "m")); return m ? m[0] : null; };
const same = ["resolveRecipient", "errorSummary"].map((n) => ({ n, same: fnSrc(srcs["api/_utils.js"], n) !== null && fnSrc(srcs["api/_utils.js"], n) === fnSrc(srcs["server.js"], n) }));
const defLine = (s) => (s.match(/^const DEFAULT_RECIPIENT = "([^"]+)";$/m) || [])[1];
add("BE-04 api/_utils.js·server.js 의 기본값·resolveRecipient·errorSummary 같음", same.every((x) => x.same) && defLine(srcs["api/_utils.js"]) === DEFAULT_TO && defLine(srcs["server.js"]) === DEFAULT_TO, { same, utils: defLine(srcs["api/_utils.js"]), server: defLine(srcs["server.js"]) });
const envEx = fs.readFileSync(path.join(SITE, ".env.example"), "utf8");
add("BE-04 .env.example CONTACT_RECIPIENT 기본값", /^CONTACT_RECIPIENT=contactsaegyeol@saegyeol\.ai\.kr$/m.test(envEx) && !/^CONTACT_RECIPIENT=contact@/m.test(envEx), envEx.split("\n").filter((l) => l.includes("CONTACT_RECIPIENT")));

// HP-BE-29 (대표 결정 2026-12-05 18:50): 채용 API 폐지 확인. 지원 받는 경로가 Vercel 함수·Express 어디에도 없음.
const recruitStatus = execFileSync("git", ["diff", "--name-status", "467db06", "--", "api/recruit.js"], { cwd: SITE, encoding: "utf8" }).trim().split("\n").filter(Boolean);
add("HP-BE-29 api/recruit.js 없음, git 기준 467db06 대비 삭제(D)",
  !fs.existsSync(path.join(SITE, "api", "recruit.js")) && recruitStatus.length === 1 && /^D\t(.*\/)?api\/recruit\.js$/.test(recruitStatus[0]),
  { exists: fs.existsSync(path.join(SITE, "api", "recruit.js")), nameStatus: recruitStatus });
const routesRun = runSrv("contact", "ok", "unset");
runs.push(routesRun);
add("HP-BE-29 server.js 에 등록된 POST 경로가 /api/contact 하나", JSON.stringify(routesRun.routes) === '["/api/contact"]', { routes: routesRun.routes });
const deploySrcs = ["server.js", "vercel.json", ".env.example", ...fs.readdirSync(path.join(SITE, "api")).filter((f) => f.endsWith(".js")).map((f) => `api/${f}`)];
const recruitHits = deploySrcs.flatMap((f) => fs.readFileSync(path.join(SITE, f), "utf8").split("\n").map((l, i) => [f, i + 1, l]).filter(([, , l]) => /recruit|채용/.test(l)).map(([ff, i]) => `${ff}:${i}`));
add("HP-BE-29 서버 코드·배포 설정에 recruit 0건", recruitHits.length === 0, { files: deploySrcs, hits: recruitHits });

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
