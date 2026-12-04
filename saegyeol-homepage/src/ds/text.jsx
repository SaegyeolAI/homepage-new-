// 글자 부품. 크기·색·간격은 모두 클래스로 둡니다(인라인 style 0, ADR-6).
import { NOWRAP_PHRASES } from "../content/copy.ko.js";

// 판정 라벨·버튼 이름이 두 줄로 갈리지 않게 묶음 (gen_boards.py keep())
export function Keep({ text }) {
  const hit = NOWRAP_PHRASES.find((k) => text.includes(k));
  if (!hit) return text;
  const i = text.indexOf(hit);
  return <>{text.slice(0, i)}<span className="nowrap">{hit}</span>{text.slice(i + hit.length)}</>;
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
