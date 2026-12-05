// api/contact.js, api/recruit.js 처리기 단독 실행 하네스 (BE-26, BE-10, BE-04, BE-27).
// QA 하네스(qa-evidence-20261204/recheck/scripts/contact-readfile-harness.js)와 같은 방식:
// formidable·nodemailer·dotenv·@upstash 는 가짜 모듈로 바꾸고, fs.promises.readFile 만 실패하게 하거나 성공하게 합니다.
// SMTP 는 목이라 실제 메일 발송 0, 네트워크 연결은 모두 막고 기록합니다. package.json·lock 은 건드리지 않습니다.
// 사용: node tests/api-harness.cjs <contact|recruit> <fail|ok|parseError|sendFail> [수신 주소 경우: unset|empty|blank|valid|invalid|list|crlf]
// 출력: 한 줄 JSON { mode, recipientCase, response, sendMailCalls, mailTo, maxFileSize, logs, netAttempts, rejected }
"use strict";
const Module = require("module");
const net = require("net");
const fsp = require("fs").promises;
const path = require("path");

const [api, mode, recipientCase = "unset"] = process.argv.slice(2);
const SECRET_PATH = "/tmp/be26-secret-path/upload_tmpfile"; // 로그·응답에 나오면 안 되는 경로
const state = { sendMailCalls: 0, mailTo: [], maxFileSize: null, netAttempts: [], logs: [] };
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

// 네트워크 차단: 연결 시도는 모두 기록하고 실패시킵니다(외부 요청 0 확인용).
net.Socket.prototype.connect = function (...a) { state.netAttempts.push(String(a[0] && (a[0].host || a[0].path || a[0]))); throw new Error("network blocked in harness"); };

// 로그 수집
for (const k of ["log", "warn", "error"]) {
  console[k] = (...a) => state.logs.push({ level: k, text: a.map((x) => (x instanceof Error ? `${x.message}\n${x.stack}` : typeof x === "string" ? x : JSON.stringify(x))).join(" ") });
}

const fields = api === "contact"
  ? { name: ["테스트"], email: ["a@example.com"], message: ["hello world"] }
  : { name: ["지원자"], email: ["apply@example.com"] };
const files = { file: [{ filepath: SECRET_PATH, originalFilename: "a.pdf", mimetype: "application/pdf" }] };

const fakes = {
  formidable: { formidable: (opts) => { state.maxFileSize = opts.maxFileSize; return { parse: async () => { if (mode === "parseError") { const e = new Error("options.maxFileSize (4194304 bytes) exceeded"); e.httpCode = 413; throw e; } return [fields, files]; } }; } },
  nodemailer: { createTransport: () => ({ sendMail: async (opts) => { state.sendMailCalls++; state.mailTo.push(opts.to); if (mode === "sendFail") throw smtpError(); return { messageId: "mock" }; } }) },
  dotenv: { config: () => ({}) },
  "@upstash/ratelimit": { Ratelimit: class { static slidingWindow() { return null; } } },
  "@upstash/redis": { Redis: { fromEnv: () => ({}) } },
};
const origLoad = Module._load;
Module._load = function (request, ...rest) { return Object.prototype.hasOwnProperty.call(fakes, request) ? fakes[request] : origLoad.call(this, request, ...rest); };
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;
delete process.env.ALLOWED_ORIGIN;

fsp.readFile = async () => {
  if (mode === "fail") { const e = new Error(`EIO: i/o error, read '${SECRET_PATH}'`); e.code = "EIO"; e.path = SECRET_PATH; throw e; }
  return Buffer.from("PDFDATA");
};

const handler = require(path.join(__dirname, "..", "api", `${api}.js`));
let response = null;
const res = { _s: 0, status(c) { this._s = c; return this; }, json(b) { response = { status: this._s, body: b }; return this; } };
handler({ method: "POST", headers: {}, socket: { remoteAddress: "127.0.0.1" } }, res)
  .then(() => out(false))
  .catch((e) => { state.rejected = e && e.code; out(true); });

function out(rejected) {
  process.stdout.write(JSON.stringify({ api, mode, recipientCase, response, rejected, ...state }) + "\n");
}
