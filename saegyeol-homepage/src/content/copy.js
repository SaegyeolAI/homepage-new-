// 언어별 화면 글자 (명세 HP-FE-05 FL-2). 모듈을 읽을 때 한 번 합쳐 두 개의 고정 객체를 만듭니다.
// 규칙: 객체는 키마다 재귀 병합, en 에 없는 키는 ko 값(제품 화면 글자 4.07 등), 배열·함수·문자열은 en 값이 있으면 통째로 en.
// 화면 글자 내보내기만 이름으로 받습니다. PENDING·DECIDED(근거 기록)는 번들에 넣지 않습니다(import * 를 쓰면 번들에 들어감).
import * as ko0 from "./copy.ko.js";
import * as en0 from "./copy.en.js";

const ko = { pages: ko0.pages, common: ko0.common, closing: ko0.closing, footer: ko0.footer, home: ko0.home, contactInfo: ko0.contactInfo, yeoul: ko0.yeoul, NOWRAP_PHRASES: ko0.NOWRAP_PHRASES, faq: ko0.faq, contact: ko0.contact, team: ko0.team, toast: ko0.toast };
const en = { pages: en0.pages, common: en0.common, closing: en0.closing, footer: en0.footer, home: en0.home, contactInfo: en0.contactInfo, yeoul: en0.yeoul, NOWRAP_PHRASES: en0.NOWRAP_PHRASES, faq: en0.faq, contact: en0.contact, team: en0.team, toast: en0.toast };

const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function merge(base, over) {
  if (over === undefined) return base;
  if (!isPlainObject(base) || !isPlainObject(over)) return over;
  const out = {};
  for (const k of new Set([...Object.keys(base), ...Object.keys(over)])) out[k] = merge(base[k], over[k]);
  return out;
}

export const LANGS = ["ko", "en"];
export const COPY = Object.freeze({ ko, en: merge(ko, en) });

export function copyFor(lang) {
  return lang === "en" ? COPY.en : COPY.ko;
}
