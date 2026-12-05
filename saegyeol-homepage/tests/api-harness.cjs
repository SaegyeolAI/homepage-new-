// api/contact.js 처리기 단독 실행 하네스 (BE-26, BE-10, BE-04, BE-27, HP-BE-28). HP-BE-29: 채용 API 폐지로 contact 만.
// QA 하네스(qa-evidence-20261204/recheck/scripts/contact-readfile-harness.js)와 같은 방식:
// formidable·nodemailer·dotenv·@upstash 는 가짜 모듈로 바꾸고, fs.promises.readFile 만 실패하게 하거나 성공하게 합니다.
// SMTP 는 목이라 실제 메일 발송 0, 네트워크 연결은 모두 막고 기록합니다. package.json·lock 은 건드리지 않습니다.
// 사용: node tests/api-harness.cjs contact <fail|ok|parseError|sendFail|rlFail> [수신 주소 경우: unset|empty|blank|valid|invalid|list|crlf]
// 출력: 한 줄 JSON { mode, recipientCase, response, sendMailCalls, mailTo, maxFileSize, logs, netAttempts, rejected, rlCalls }
// HP-BE-28: rlFail 은 Upstash 환경 변수를 가짜 값으로 넣어 레이트리미터를 켜고, limit() 이 REST 주소·키(IP)·토큰이 든 오류를 던지게 합니다.
"use strict";
const Module = require("module");
const net = require("net");
const fsp = require("fs").promises;
const path = require("path");

const [api, mode, recipientCase = "unset"] = process.argv.slice(2);
if (api !== "contact") throw new Error("unknown api"); // HP-BE-29: api/recruit.js 폐지 (대표 결정 2026-12-05 18:50)
const SECRET_PATH = "/tmp/be26-secret-path/upload_tmpfile"; // 로그·응답에 나오면 안 되는 경로
const state = { sendMailCalls: 0, mailTo: [], maxFileSize: null, netAttempts: [], logs: [], rlCalls: 0 };
// BE-04: CONTACT_RECIPIENT 경우별 값. invalid·list·crlf 값은 로그에 나오면 안 됩니다(표식 문자열 포함).
const RECIPIENT_CASES = {
  unset: undefined,
  empty: "",
  blank: "   ",
  valid: "ops-inbox@example.com",
  invalid: "be04-invalid-marker",
  list: "be04-list-a@example.com,be04-list-b@example.com",
  crlf: "be04-crlf@example.com\r\nBcc: be04-bcc@example.com",
};
if (!Object.prototype.hasOwnProperty.call(RECIPIENT_CASES, recipientCase)) throw new Error("unknown recipient case");
if (RECIPIENT_CASES[recipientCase] === undefined) delete process.env.CONTACT_RECIPIENT;
else process.env.CONTACT_RECIPIENT = RECIPIENT_CASES[recipientCase];
// BE-27: sendMail 실패 오류. 원문·SMTP 응답에 주소가 섞이고 스택이 있습니다. 로그에는 name·code·responseCode 만 나와야 합니다.
function smtpError() {
  const e = new Error("Invalid login: 535-5.7.8 Username and Password not accepted for be27-secret-user@saegyeol.ai.kr <a@example.com>");
  e.code = "EAUTH"; e.responseCode = 535; e.command = "AUTH PLAIN";
  e.response = "535-5.7.8 Username and Password not accepted be27-secret-user@saegyeol.ai.kr";
  return e;
}
// HP-BE-28: Upstash 실패 오류. 원문에 REST 주소·토큰 일부·레이트리밋 키(클라이언트 IP)가 섞이고 스택이 있습니다.
const RL_IP = "203.0.113.77";
const RL_URL = "https://be28-secret-host.upstash.io";
function upstashError(key) {
  const e = new Error(`Command failed: EVALSHA be28-token-AbCd at ${RL_URL}/pipeline for key ${key}`);
  e.name = "UpstashError";
  return e;
}

// 네트워크 차단: 연결 시도는 모두 기록하고 실패시킵니다(외부 요청 0 확인용).
net.Socket.prototype.connect = function (...a) { state.netAttempts.push(String(a[0] && (a[0].host || a[0].path || a[0]))); throw new Error("network blocked in harness"); };

// 로그 수집
for (const k of ["log", "warn", "error"]) {
  console[k] = (...a) => state.logs.push({ level: k, text: a.map((x) => (x instanceof Error ? `${x.message}\n${x.stack}` : typeof x === "string" ? x : JSON.stringify(x))).join(" ") });
}

const fields = { name: ["테스트"], email: ["a@example.com"], message: ["hello world"] };
const files = { file: [{ filepath: SECRET_PATH, originalFilename: "a.pdf", mimetype: "application/pdf" }] };

const fakes = {
  formidable: { formidable: (opts) => { state.maxFileSize = opts.maxFileSize; return { parse: async () => { if (mode === "parseError") { const e = new Error("options.maxFileSize (4194304 bytes) exceeded"); e.httpCode = 413; throw e; } return [fields, files]; } }; } },
  nodemailer: { createTransport: () => ({ sendMail: async (opts) => { state.sendMailCalls++; state.mailTo.push(opts.to); if (mode === "sendFail") throw smtpError(); return { messageId: "mock" }; } }) },
  dotenv: { config: () => ({}) },
  "@upstash/ratelimit": { Ratelimit: class { static slidingWindow() { return null; } async limit(key) { state.rlCalls++; if (mode === "rlFail") throw upstashError(`saegyeol_rl:${key}`); return { success: true }; } } },
  "@upstash/redis": { Redis: { fromEnv: () => ({}) } },
};
const origLoad = Module._load;
Module._load = function (request, ...rest) { return Object.prototype.hasOwnProperty.call(fakes, request) ? fakes[request] : origLoad.call(this, request, ...rest); };
if (mode === "rlFail") { process.env.UPSTASH_REDIS_REST_URL = RL_URL; process.env.UPSTASH_REDIS_REST_TOKEN = "be28-token-AbCd"; }
else { delete process.env.UPSTASH_REDIS_REST_URL; delete process.env.UPSTASH_REDIS_REST_TOKEN; }
delete process.env.ALLOWED_ORIGIN;

fsp.readFile = async () => {
  if (mode === "fail") { const e = new Error(`EIO: i/o error, read '${SECRET_PATH}'`); e.code = "EIO"; e.path = SECRET_PATH; throw e; }
  return Buffer.from("PDFDATA");
};

const handler = require(path.join(__dirname, "..", "api", `${api}.js`));
let response = null;
const res = { _s: 0, status(c) { this._s = c; return this; }, json(b) { response = { status: this._s, body: b }; return this; } };
handler({ method: "POST", headers: mode === "rlFail" ? { "x-forwarded-for": `${RL_IP}, 10.0.0.1` } : {}, socket: { remoteAddress: "127.0.0.1" } }, res)
  .then(() => out(false))
  .catch((e) => { state.rejected = e && e.code; out(true); });

function out(rejected) {
  process.stdout.write(JSON.stringify({ api, mode, recipientCase, response, rejected, ...state }) + "\n");
}
