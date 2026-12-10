// 여울 도메인 부품 (gen_boards.py prod_* 함수와 1:1).
import { Icon } from "../ds/icons.jsx";
import { Card, Badge, FlexRow, TwoCol } from "../ds/layout.jsx";
import { H2, H3, Text, Caption, Keep } from "../ds/text.jsx";
import { BrowserFrame, Screenshot } from "../ds/media.jsx";
import { REPORT_SHOTS } from "../content/shots.js";
import { Button } from "../ds/button.jsx";
import { useCopy } from "../ds/lang.jsx";

const StepNum = ({ n, size = 13 }) => <span className={`num num-${size}`}>{n}</span>;

// 4-2 점검 흐름 (#flow). 순서가 있는 단계라 ol/li
export function FlowList() {
  const { yeoul } = useCopy();
  return (
    <ol aria-label={yeoul.flow.label} className="flow">
      {yeoul.flow.items.map(([n, icon, title, body]) => (
        <li key={n} className="flow-i">
          <Card pad={24} full>
            <div className="flow-head">
              <StepNum n={n} />
              <span className="icon-tile"><Icon name={icon} size={20} tone="tide" /></span>
            </div>
            <H3>{title}</H3>
            <Text size="s15" tone="reef">{body}</Text>
          </Card>
        </li>
      ))}
    </ol>
  );
}

// 4-3 준비물: 테스트 계정 (copy-review 7.17 대체, 대표 12-11): 목록·번호 없이 소제목 + 한 문장 문단(조정자 지침 12-11)
export function PrepList() {
  const { yeoul } = useCopy();
  return (
    <Card pad={24}>
      <div className="prep-head">
        <span className="avatar"><Icon name="user" size={20} tone="tide" /></span>
        <H3 className="mb-0">{yeoul.prep.listLabel}</H3>
      </div>
      <Text size="s15" tone="reef">{yeoul.prep.accounts}</Text>
    </Card>
  );
}

// 4-4 점검 항목 (#checks): 784px 이상 표, 783px 이하 카드. CSS 로만 바꿉니다(ADR-6, JS 폭 측정 없음).
export function ChecksTable() {
  const C = useCopy().yeoul.checks;
  return (
    <>
      <div className="checks-cards">
        {C.items.map(([n, title, sub, how]) => (
          <Card key={n} pad={20}>
            <span className="checks-n">{n}</span>
            <h3 className="checks-ct">{title}</h3>
            {sub ? <p className="checks-sub">{`(${sub})`}</p> : <div className="sp-8" />}
            <Text size="s15">{how}</Text>
          </Card>
        ))}
      </div>
      <div className="checks-table">
        <table>
          <thead>
            <tr>
              <th scope="col" className="w-72">{C.head.no}</th>
              <th scope="col" className="w-32p">{C.head.item}</th>
              <th scope="col">{C.head.how}</th>
            </tr>
          </thead>
          <tbody>
            {C.items.map(([n, title, sub, how]) => (
              <tr key={n}>
                <td className="td-n">{n}</td>
                <td className="td-t"><span className="td-title">{title}</span>{sub ? <span className="td-sub">{`(${sub})`}</span> : null}</td>
                <td className="td-how"><Keep text={how} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Caption className="mt-16">{C.note}</Caption>
    </>
  );
}

// 4-5 점검 범위와 제한 (#limits)
export function LimitsBlock() {
  const L = useCopy().yeoul.limits;
  return (
    <TwoCol variant="limits"
      left={<H2 className="mb-0">{L.title}</H2>}
      right={(
        <>
          <ul className="limits">
            {L.items.map((x) => (
              <li key={x} className="limits-i">
                <span className="limits-ic"><Icon name="minus" size={20} tone="tide" /></span>
                <span className="limits-t">{x}</span>
              </li>
            ))}
          </ul>
          {/* 7.32 아이콘 버튼 안내 상자는 대표 삭제 승인(12-11)으로 요소째 뺌 */}
        </>
      )} />
  );
}

// 4-6 판정 원칙: 정의 목록(dl). 머리 줄은 보이는 장식이라 aria-hidden (QA-HP-20261204-16)
export function VerdictRules() {
  const V = useCopy().yeoul.verdict;
  return (
    <>
      <div className="maxw-760">
        <H2>{V.title}</H2>
        <Text tone="reef" mb={32}>{V.body}</Text>
      </div>
      <div className="verdict">
        <div aria-hidden="true" className="verdict-head"><span className="verdict-k">{V.head.verdict}</span><span>{V.head.meaning}</span></div>
        <dl aria-label={V.label} className="verdict-dl">
          {V.items.map(([kind, name, desc]) => (
            <div key={kind} className="verdict-row">
              <dt className="verdict-k"><Badge kind={kind}>{name}</Badge></dt>
              <dd>{desc}</dd>
            </div>
          ))}
        </dl>
      </div>
      <Caption className="mt-16">{V.note}</Caption>
    </>
  );
}

// 4-7 보고서
export function ReportSection() {
  const R = useCopy().yeoul.report;
  return (
    <>
      <H2 className="mb-32">{R.title}</H2>
      {/* 디자인 N-1 (REV-FE-20261205-03 F-6): 카드 안 순서 제목 → 본문 → 그림, 이 줄만 위 정렬(.report-cards) */}
      <div className="report-cards">
        <FlexRow basis={400} items={R.cards.map(([fname, desc, title, body]) => [fname, (
          <Card pad={20} full>
            <H3>{title}</H3>
            <Text size="s15" tone="reef">{body}</Text>
            <div className="sp-20" />
            {/* 이미지 이름: yeoul-report-expert.png(1440×880, 막대 2개), yeoul-report-nonexpert.png(막대 2개 + 아래 잘라 냄). 실제 화면, lazy, 크기는 shots.js (명세 HP-FE-03 4.4, HP-FE-05 FL-10) */}
            <BrowserFrame><Screenshot src={REPORT_SHOTS[fname].src} alt={desc} width={REPORT_SHOTS[fname].width} height={REPORT_SHOTS[fname].height} /></BrowserFrame>
          </Card>
        )])} />
      </div>
      {/* copy-review 7.42b: 그림 두 장 묶음 아래 가림 안내 한 번(shotNote 와 같은 모양, 디자인 재검증 non_blocking 1) */}
      <Caption className="mt-12">{R.maskNote}</Caption>
      <div className="prompt-box">
        {R.promptParts.map(([t, b]) => (
          <div key={t} className="prompt-part">
            <h3 className="prompt-h">{t}</h3>
            <Text size="s15">{b}</Text>
          </div>
        ))}
      </div>
      <div className="tint-box mt-16">
        <Text size="s15">{R.pii}</Text>
      </div>
    </>
  );
}

// 4-8 재점검
export function RecheckSection() {
  const V = useCopy().yeoul.verify;
  return (
    <TwoCol variant="verify"
      left={<><div className="mb-16"><Badge kind="free">{V.badge}</Badge></div><H2 className="mb-0">{V.title}</H2></>}
      right={<><Text size="s20" mb={16}>{V.p1}</Text><Text mb={16}>{V.p2}</Text><Text tone="reef">{V.p3}</Text></>} />
  );
}

// 4-9 도입 문의 (#pricing 안)
export function PricingCard() {
  const { yeoul } = useCopy();
  return (
    <div className="pricing">
      <div className="pricing-t"><H2 className="mb-0">{yeoul.pricing.title}</H2></div>
      <div className="pricing-b"><Button to="contact" kind="primary" fullMobile>{yeoul.pricing.cta}</Button></div>
    </div>
  );
}

export { StepNum };
