// 업로드 한도 (P-03, P-08). BE-10 대표 결정(2026-12-04)으로 4.5MB에서 4MB로 낮춤. 바꿀 때는 이 두 값을 함께 바꿉니다.
// api/_utils.js FILE_LIMIT 와 같아야 합니다.
export const UPLOAD_LIMIT_BYTES = 4 * 1024 * 1024;
export const UPLOAD_LIMIT_LABEL = "4MB";

// P-03: 첨부 accept 문자열 (기준선과 글자 그대로 같아야 함)
export const UPLOAD_ACCEPT = ".pdf,.ppt,.pptx,.doc,.docx,.zip,.png,.jpg,.jpeg";

// api/_utils.js MIME_EXT_MAP 과 같은 규칙. 브라우저가 형식을 아는 파일만 미리 검사합니다.
export const MIME_EXT_MAP = {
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

// api/_utils.js MAX_NAME, MAX_MESSAGE, contact.js 4자 미만 거절과 같은 값
export const MAX_NAME = 100;
export const MIN_MESSAGE = 4;
export const MAX_MESSAGE = 5000;
// api/contact.js 38행과 같은 정규식
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// P-02: 성공한 제출 뒤 60초 안 재제출은 보내지 않음 (지금 동작)
export const SUBMIT_COOLDOWN_MS = 60_000;
export const LAST_SUBMIT_KEY = "saegyeol-last-submit";
// P-15
export const THEME_KEY = "saegyeol-theme-v3";
// HP-FE-05 FL-1: 화면 언어 저장 키. src/theme-boot.js 의 키 글자와 같아야 합니다(theme.spec 이 지킴)
export const LANG_KEY = "saegyeol-lang-v1";
