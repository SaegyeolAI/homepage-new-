// 브라우저 검사 (원고 6-3 표). 서버(api/contact.js, recruit.js, _utils.js)와 같은 규칙입니다.
// 오류 키만 돌려주고 문구는 copy.ko.js 에서 고릅니다.
import { EMAIL_RE, MAX_NAME, MIN_MESSAGE, MAX_MESSAGE, UPLOAD_LIMIT_BYTES, UPLOAD_ACCEPT, MIME_EXT_MAP } from "../content/limits.js";

export function checkName(v) {
  const t = v.trim();
  if (!t) return "nameRequired";
  if (t.length > MAX_NAME) return "nameLength";
  return null;
}
export function checkEmail(v) {
  const t = v.trim();
  if (!t) return "emailRequired";
  if (!EMAIL_RE.test(t)) return "emailFormat";
  return null;
}
export function checkMessage(v) {
  const t = v.trim();
  if (!t) return "messageRequired";
  if (t.length < MIN_MESSAGE) return "messageShort";
  if (t.length > MAX_MESSAGE) return "messageLong";
  return null;
}
const ACCEPT_EXTS = UPLOAD_ACCEPT.split(",");
// P-03: 4MB(UPLOAD_LIMIT_BYTES) 넘는 파일은 보내지 않음. 형식은 accept 확장자, 브라우저가 아는 형식이면 확장자와 맞는지도 봄.
export function checkFile(file) {
  if (file.size > UPLOAD_LIMIT_BYTES) return "fileSize";
  const dot = file.name.lastIndexOf(".");
  const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : "";
  if (!ACCEPT_EXTS.includes(ext)) return "fileType";
  // 서버는 브라우저가 붙인 형식(file.type)을 허용 목록과 대조합니다. 목록에 없으면 서버도 "허용되지 않는 형식"으로 거절합니다.
  if (!file.type || !MIME_EXT_MAP[file.type]) return "fileType";
  if (!MIME_EXT_MAP[file.type].includes(ext)) return "fileMismatch";
  return null;
}
