// 홈 도메인 부품 (gen_boards.py report_mock(), ceo_card(), home_contact() 연락처 표).
import { Icon } from "../ds/icons.jsx";
import { Badge } from "../ds/layout.jsx";
import { BrowserDots } from "../ds/media.jsx";
import { ExternalLink } from "../ds/route.jsx";
import { MailLink, MailTemplate } from "../ds/text.jsx";
import { useCopy } from "../ds/lang.jsx";
import { links } from "../content/links.js";

// 히어로 시각 영역: 보고서 핵심 요약을 HTML 로 그린 예시(이미지 없음, 값은 가상)
// 목업 안 글자는 제품(한국어 전용) 화면이라 영어 화면에서도 한국어이고 lang="ko" 를 붙입니다(copy-review 4.07).
// 접근성 이름(aria-label 4.09)과 아래 설명(4.08)만 언어를 따릅니다. 그래서 lang 은 role="img" 바깥 틀이 아니라 안쪽 두 덩이에 붙입니다.
// .mock-wrap 은 784~1199·모바일에서 스냅 지점입니다(design-spec 3.5).
export function ReportMock() {
  const M = useCopy().home.hero.mock;
  return (
    <div className="mock-wrap">
      <div role="img" aria-label={M.label} className="mock">
        <div className="bw-bar" lang="ko">
          <BrowserDots />
          <div className="bw-url has-url mock-url">{M.url}</div>
        </div>
        <div className="mock-body" lang="ko">
          <div className="mock-top">
            <div>
              <p className="mock-head">{M.head}</p>
              <p className="mock-host">{M.host}</p>
            </div>
            <div className="mock-badges">
              <Badge kind="confirmed">{M.confirmed}</Badge>
              <Badge kind="notfound">{M.notFound}</Badge>
            </div>
          </div>
          <div className="mock-finding">
            <p className="mock-ft">{M.findingTitle}</p>
            {/* 판정 줄: 제품 S-10 순서(제목 → 판정 줄 → 설명). 배지 둘 모두 badge-confirmed 색(변경표 B10, B11, 디자인 명세 3.2) */}
            <div className="mock-urg">
              <Badge kind="confirmed"><Icon name="alert" size={16} tone={null} className="badge-ic" />{M.verdict}</Badge>
              <Badge kind="confirmed">{M.urgency}</Badge>
            </div>
            <p className="mock-fb">{M.findingBody}</p>
            <p className="mock-sub">{M.exposed}</p>
            <div className="mock-chips">
              {M.chips.map(([k, v]) => (
                <span key={k} className="chip">{k}<span className="chip-v">{v}</span></span>
              ))}
            </div>
          </div>
          <div className="mock-prompt on-dark">
            <div className="mock-prompt-head">
              <span className="mock-prompt-k">{M.promptHead}</span>
              <span className="mock-copy">{M.copy}</span>
            </div>
            <p className="mock-prompt-text">{M.prompt}</p>
          </div>
        </div>
      </div>
      <p className="mock-note">{M.note}</p>
    </div>
  );
}

// 대표 포트폴리오 카드 (P-07a, 노션 새 창)
export function CeoCard() {
  const C = useCopy().home.company.ceo;
  return (
    <ExternalLink href={links.notionCeo} label={C.label} className="ceo">
      <span className="ceo-t">
        <span className="ceo-name">{C.name}</span>
        <span className="ceo-sub">{C.sub}</span>
      </span>
      <Icon name="arrow" size={20} tone="tide" />
    </ExternalLink>
  );
}

// 연락처 표 (홈 3-5, 문의 6-2 공통). P-06: CS 주소 글자는 links.csMail, mailto 링크
export function ContactTable() {
  const { contactInfo } = useCopy();
  return (
    <dl className="ctable">
      <div className="ctable-row"><dt>{contactInfo.csLabel}</dt><dd><MailLink addr={links.csMail} size={14} /></dd></div>
      <div className="ctable-row"><dt>{contactInfo.abuseLabel}</dt><dd><MailLink addr={links.abuseMail} size={14} /></dd></div>
      <div className="ctable-row"><dt>{contactInfo.typesLabel}</dt><dd>{contactInfo.types}</dd></div>
    </dl>
  );
}

// 신고 안내 (watson@ 메일 링크). 문구는 {mail} 자리표시 한 키(copy-review 5.03, 명세 FL-3)
export function AbuseNote() {
  const { contactInfo } = useCopy();
  return (
    <p className="abuse-note">
      <MailTemplate text={contactInfo.abuseNote} addr={links.abuseMail} size={13} tone="reef" />
    </p>
  );
}
