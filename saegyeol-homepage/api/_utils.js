require("dotenv").config();
const path = require("path");
const nodemailer = require("nodemailer");

// BE-04 (대표 결정 2026-12-05): 문의·채용 메일 수신 주소. 채용도 같은 변수(CONTACT_RECIPIENT)를 쓴다.
// 비어 있으면 기본값을 쓰고, 이메일 형식이 아니면 기본값을 쓰고 경고 1줄을 남긴다(설정값은 로그에 남기지 않음).
// 서버 시작은 막지 않는다. server.js 의 resolveRecipient 와 같게 유지할 것.
const DEFAULT_RECIPIENT = "contactsaegyeol@saegyeol.ai.kr";
const RECIPIENT_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
function resolveRecipient(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return DEFAULT_RECIPIENT;
  if (RECIPIENT_RE.test(value)) return value;
  console.warn("[mail] CONTACT_RECIPIENT 값이 이메일 형식이 아니어서 기본 수신 주소를 씁니다.");
  return DEFAULT_RECIPIENT;
}
const RECIPIENT = resolveRecipient(process.env.CONTACT_RECIPIENT);

// BE-27: catch 에서 오류 객체 전체 대신 비식별 값(name, code, responseCode)만 로그에 남긴다.
// 오류 원문·SMTP 응답·주소·스택은 넣지 않는다. server.js 의 errorSummary 와 같게 유지할 것.
function errorSummary(err) {
  const e = err && typeof err === "object" ? err : {};
  const out = {};
  if (typeof e.name === "string" && /^[A-Za-z]{1,40}$/.test(e.name)) out.name = e.name;
  if (typeof e.code === "string" && /^[A-Z0-9_]{1,40}$/.test(e.code)) out.code = e.code;
  if (Number.isInteger(e.responseCode)) out.responseCode = e.responseCode;
  return JSON.stringify(out);
}
const MAX_NAME = 100;
const MAX_MESSAGE = 5000;
// 파일 업로드 크기 제한 4MB (BE-10, 대표 결정 2026-12-04). Vercel 서버리스 함수의 request body 한도(4.5MB)보다
// 낮게 두어 파일과 다른 칸을 합친 본문이 한도에 걸리지 않게 한다. 프론트엔드(src/content/limits.js)와 같게 유지할 것.
const FILE_LIMIT = 4 * 1024 * 1024;

const sanitizeHeader = (s) => String(s).replace(/[\r\n]/g, "");

// CSRF 완화: 상태변경(POST) 요청의 Origin을 허용 목록과 대조한다.
// 브라우저는 cross-site로 폼/fetch를 보낼 때 항상 Origin 헤더를 붙이므로,
// 허용 도메인과 다른 Origin이면 차단한다(=타 사이트發 위조 요청 차단).
// ALLOWED_ORIGIN(쉼표 구분) 미설정 시 통과 — server.js와 동일한 환경변수 사용.
// 통과 시 null, 차단 시 에러 메시지 문자열을 반환한다.
function checkOrigin(req) {
  const allowed = (process.env.ALLOWED_ORIGIN || "")
    .split(",").map((o) => o.trim()).filter(Boolean);
  if (allowed.length === 0) return null; // 미설정 시 통과
  const origin = req.headers.origin;
  if (origin) {
    return allowed.includes(origin) ? null : "허용되지 않은 출처의 요청입니다.";
  }
  // Origin이 없으면 Referer로 폴백. 브라우저發 CSRF 공격은 항상 Origin이 붙으므로
  // Origin·Referer가 모두 없는 경우(비브라우저 클라이언트)는 통과시킨다.
  const referer = req.headers.referer;
  if (referer) {
    return allowed.some((a) => referer === a || referer.startsWith(a + "/"))
      ? null : "허용되지 않은 출처의 요청입니다.";
  }
  return null;
}

const sanitizeFilename = (name) =>
  path.basename(String(name)).replace(/[^\w\s.\-]/g, "_").trim() || "attachment";

const escapeHtml = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");

const MIME_EXT_MAP = {
  "application/pdf": [".pdf"],
  "application/vnd.ms-powerpoint": [".ppt"],
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": [".pptx"],
  "application/msword": [".doc"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "application/zip": [".zip"],
  "application/x-zip-compressed": [".zip"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
};
const ALLOWED_MIMES = new Set(Object.keys(MIME_EXT_MAP));

// Returns an error string if the file is invalid, null if valid.
function validateFile(file) {
  if (!ALLOWED_MIMES.has(file.mimetype)) {
    return "허용되지 않는 파일 형식입니다.";
  }
  const ext = path.extname(file.originalFilename || "").toLowerCase();
  if (!(MIME_EXT_MAP[file.mimetype] ?? []).includes(ext)) {
    return "파일 확장자와 형식이 일치하지 않습니다.";
  }
  return null;
}

// Singleton: created once per cold start, reused across warm invocations.
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: String(process.env.SMTP_SECURE).toLowerCase() === "true",
  requireTLS: String(process.env.SMTP_SECURE).toLowerCase() !== "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

module.exports = {
  RECIPIENT,
  DEFAULT_RECIPIENT,
  resolveRecipient,
  errorSummary,
  MAX_NAME,
  MAX_MESSAGE,
  FILE_LIMIT,
  sanitizeHeader,
  sanitizeFilename,
  escapeHtml,
  validateFile,
  checkOrigin,
  transporter,
};
