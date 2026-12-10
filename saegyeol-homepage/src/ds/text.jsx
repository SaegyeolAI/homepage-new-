// 글자 부품. 크기·색·간격은 모두 클래스로 둡니다(인라인 style 0, ADR-6).
import { Fragment } from "react";
import { useCopy, useLangValue } from "./lang.jsx";

// 영어 화면 안 한국어 낱말(제품 버튼 이름 "고친 뒤 다시 확인", 회사 이름 "새결" 등, copy-review 7.12·7.48·7.52·3.07)에 lang="ko" 를 붙입니다.
// 읽기 프로그램이 한국어 발음으로 읽게 하는 것입니다(WCAG 3.1.2). 한국어 화면에서는 그대로 둡니다.
const HANGUL_RUN = /[\uAC00-\uD7A3\u3131-\u318E]+(?:\s+[\uAC00-\uD7A3\u3131-\u318E]+)*/g; // 한글 음절·자모 연속(공백으로 이어진 낱말 묶음)
export function LangText({ text }) {
  const lang = useLangValue();
  if (lang !== "en" || typeof text !== "string" || !/[\uAC00-\uD7A3\u3131-\u318E]/.test(text)) return text;
  const out = [];
  let last = 0;
  for (const m of text.matchAll(HANGUL_RUN)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(<span key={`ko-${m.index}`} lang="ko">{m[0]}</span>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

// 판정 라벨·버튼 이름이 두 줄로 갈리지 않게 묶음 (gen_boards.py keep())
export function Keep({ text }) {
  const { NOWRAP_PHRASES } = useCopy();
  const hit = NOWRAP_PHRASES.find((k) => text.includes(k));
  if (!hit) return <LangText text={text} />;
  const i = text.indexOf(hit);
  return <><LangText text={text.slice(0, i)} /><span className="nowrap"><LangText text={hit} /></span><LangText text={text.slice(i + hit.length)} /></>;
}

// 줄 배열(대표 확정 4.31 두 줄)은 줄마다 <br /> 로 나눕니다
export function Lines({ lines }) {
  if (!Array.isArray(lines)) return lines;
  return <>{lines.map((l, i) => <Fragment key={l}>{i > 0 ? <br /> : null}{l}</Fragment>)}</>;
}

export function H1({ className = "", children }) {
  return <h1 className={`h1 ${className}`.trim()}>{children}</h1>;
}
export function H2({ className = "", tone, children }) {
  return <h2 className={`h2 ${tone ? "t-" + tone : ""} ${className}`.replace(/\s+/g, " ").trim()}>{children}</h2>;
}
export function H3({ className = "", children }) {
  return <h3 className={`h3 ${className}`.trim()}>{children}</h3>;
}
// size: body(기본 15/16), s15, lead, s20 / tone: navy, reef, tint / mb: 0, 8, 12, 16, 24, 32
export function Text({ size = "body", tone = "navy", mb = 0, className = "", id, children }) {
  return <p id={id} className={`p p-${size} t-${tone} mb-${mb} ${className}`.trim()}>{typeof children === "string" ? <Keep text={children} /> : children}</p>;
}
export function Caption({ className = "", children }) {
  return <p className={`cap ${className}`.trim()}>{typeof children === "string" ? <Keep text={children} /> : children}</p>;
}
// 고정폭 글자. 메일 주소는 @ 앞에서만 줄을 바꿈.
export function Mono({ text, size = 14, tone = "navy" }) {
  if (text.includes("@")) {
    const [a, b] = text.split(/@(.*)/s);
    return (
      <span className={`mono mono-${size} t-${tone} mono-mail`}>
        <span className="nowrap">{a}</span><wbr /><span className="nowrap">@{b}</span>
      </span>
    );
  }
  return <span className={`mono mono-${size} t-${tone} mono-any`}>{text}</span>;
}
// 메일 링크 (P-05, P-06, P-14). 주소는 links.js 에서 받습니다.
export function MailLink({ addr, size = 14, tone = "navy" }) {
  return <a className={`maillink t-${tone}`} href={`mailto:${addr}`}><Mono text={addr} size={size} tone={tone} /></a>;
}

// {mail} 자리표시가 든 문구 (명세 FL-3). 메일 링크 바로 뒤 글자 중 첫 공백 전까지(한국어 조사 "로", 영어 "." 등)를
// 링크와 함께 nowrap 으로 묶어 줄바꿈이 끼지 않게 합니다. {mail} 이 정확히 1개가 아니면 던집니다(copy.spec 이 막음).
export const MAIL_SLOT = "{mail}";
export function splitMailTemplate(text) {
  const parts = text.split(MAIL_SLOT);
  if (parts.length !== 2) throw new Error(`MailTemplate: {mail} ${parts.length - 1}개`);
  const [before, rest] = parts;
  const sp = rest.search(/\s/);
  const glued = sp < 0 ? rest : rest.slice(0, sp);
  return { before, glued, after: rest.slice(glued.length) };
}
export function MailTemplate({ text, addr, size = 13, tone = "reef" }) {
  const { before, glued, after } = splitMailTemplate(text);
  return <>{before}<span className="nowrap"><MailLink addr={addr} size={size} tone={tone} />{glued}</span>{after}</>;
}
