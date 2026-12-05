// server.js 처리기 단독 실행 하네스 (BE-04, BE-27).
// express·multer·helmet·express-rate-limit·nodemailer·dotenv 를 가짜 모듈로 바꿔 server.js 를 그대로 불러오고,
// 등록된 /api/contact 처리기와 오류 처리기를 직접 부릅니다. 포트를 열지 않습니다(listen 은 기록만).
// SMTP 는 목이라 실제 메일 발송 0, 네트워크 연결은 모두 막고 기록합니다. package.json·lock 은 건드리지 않습니다.
// 사용: node tests/server-harness.cjs <contact|errorHandler> <ok|sendFail> [수신 주소 경우: unset|empty|blank|valid|invalid|list|crlf]
// 출력: 한 줄 JSON { route, mode, recipientCase, response, routes, sendMailCalls, mailTo, listened, logs, netAttempts, rejected }
// HP-BE-29: routes 는 server.js 가 등록한 POST 경로 목록(채용 API 폐지 확인용).
// HP-BE-30: errorHandler 모드 추가. jsonParse(400, 원문에 be30-raw-marker), charset(415, 원문에 BE30-CHARSET-MARKER),
// tooLarge(413), mime(400, mimeFilter 고정 문구), status5xx(502, 원문에 표식). 기존 ok(ESOCKET 500) 그대로.
"use strict";
const Module = require("module");
const net = require("net");
const path = require("path");

const [route, mode, recipientCase = "unset"] = process.argv.slice(2);
if (!["contact", "errorHandler"].includes(route)) throw new Error("unknown route"); // HP-BE-29: /api/recruit 폐지 (대표 결정 2026-12-05 18:50)
const state = { sendMailCalls: 0, mailTo: [], listened: false, netAttempts: [], logs: [] };

net.Socket.prototype.connect = function (...a) { state.netAttempts.push(String(a[0] && (a[0].host || a[0].path || a[0]))); throw new Error("network blocked in harness"); };
for (const k of ["log", "warn", "error"]) {
  console[k] = (...a) => state.logs.push({ level: k, text: a.map((x) => (x instanceof Error ? `${x.message}\n${x.stack}` : typeof x === "string" ? x : JSON.stringify(x))).join(" ") });
}

// api-harness.cjs 와 같은 경우 값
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
process.env.ALLOWED_ORIGIN = "";

function smtpError() {
  const e = new Error("Invalid login: 535-5.7.8 Username and Password not accepted for be27-secret-user@saegyeol.ai.kr <a@example.com>");
  e.code = "EAUTH"; e.responseCode = 535; e.command = "AUTH PLAIN";
  e.response = "535-5.7.8 Username and Password not accepted be27-secret-user@saegyeol.ai.kr";
  return e;
}

// HP-BE-30: 오류 처리기에 넣을 4xx·5xx 오류. 원문의 표식이 응답·로그에 나오면 안 됩니다(mime 은 코드의 고정 문구).
const withStatus = (msg, status, extra = {}) => Object.assign(new Error(msg), { status, statusCode: status, expose: status < 500 }, extra);
const ERROR_HANDLER_CASES = {
  jsonParse: () => withStatus("Unexpected token be30-raw-marker in JSON at position 1", 400, { type: "entity.parse.failed" }),
  charset: () => withStatus("unsupported charset \"BE30-CHARSET-MARKER\"", 415, { type: "charset.unsupported", charset: "be30-charset-marker" }),
  tooLarge: () => withStatus("request entity too large be30-raw-marker", 413, { type: "entity.too.large" }),
  mime: () => withStatus("허용되지 않는 파일 형식입니다.", 400),
  status5xx: () => withStatus("upstream failed be30-raw-marker", 502),
};

// 가짜 express: 등록만 기록합니다.
const routes = {};
const uses = [];
function express() {
  return {
    set() {}, use(fn) { uses.push(fn); }, get() {},
    post(p, ...h) { routes[p] = h[h.length - 1]; },
    listen() { state.listened = true; },
  };
}
express.json = () => (_q, _s, n) => n();
express.static = () => (_q, _s, n) => n();
class MulterError extends Error {}
function multer() { return { single: () => (_q, _s, n) => n() }; }
multer.memoryStorage = () => ({});
multer.MulterError = MulterError;

const fakes = {
  express,
  multer,
  helmet: () => (_q, _s, n) => n(),
  "express-rate-limit": { rateLimit: () => (_q, _s, n) => n(), ipKeyGenerator: () => "127.0.0.1" },
  nodemailer: { createTransport: () => ({ sendMail: async (opts) => { state.sendMailCalls++; state.mailTo.push(opts.to); if (mode === "sendFail") throw smtpError(); return { messageId: "mock" }; } }) },
  dotenv: { config: () => ({}) },
};
const origLoad = Module._load;
Module._load = function (request, ...rest) { return Object.prototype.hasOwnProperty.call(fakes, request) ? fakes[request] : origLoad.call(this, request, ...rest); };

require(path.join(__dirname, "..", "server.js"));

let response = null;
const res = {
  _s: 200,
  status(c) { this._s = c; return this; },
  json(b) { response = { status: this._s, body: b }; return this; },
  setHeader() {}, sendStatus(c) { response = { status: c, body: null }; return this; },
};
const body = { name: "테스트", email: "a@example.com", message: "hello world" };
const file = { originalname: "a.pdf", buffer: Buffer.from("PDFDATA"), mimetype: "application/pdf" };

async function main() {
  if (route === "errorHandler") {
    // 상태 코드 없는 일반 오류: 원문·주소·스택이 로그에 나오면 안 됩니다.
    const errHandler = uses.find((fn) => fn.length === 4);
    const e = ERROR_HANDLER_CASES[mode] ? ERROR_HANDLER_CASES[mode]() : smtpError();
    if (!ERROR_HANDLER_CASES[mode]) e.code = "ESOCKET";
    await errHandler(e, {}, res, () => { response = { status: "next", body: null }; });
    return;
  }
  await routes[`/api/${route}`]({ body, file, headers: {} }, res);
}
main().then(() => out(false)).catch((e) => { state.rejected = e && e.code; out(true); });

function out(rejected) {
  process.stdout.write(JSON.stringify({ route, mode, recipientCase, response, routes: Object.keys(routes), rejected, ...state }) + "\n");
}
