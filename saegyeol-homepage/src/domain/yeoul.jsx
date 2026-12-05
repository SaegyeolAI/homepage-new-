// 여울 도메인 부품 (gen_boards.py prod_* 함수와 1:1).
import { Icon } from "../ds/icons.jsx";
import { Card, Badge, FlexRow, TwoCol } from "../ds/layout.jsx";
import { H2, H3, Text, Caption, Keep } from "../ds/text.jsx";
import { BrowserFrame, Screenshot } from "../ds/media.jsx";
import { Button } from "../ds/button.jsx";
import { yeoul } from "../content/copy.ko.js";

const StepNum = ({ n, size = 13 }) => <span className={`num num-${size}`}>{n}</span>;

// 4-2 점검 흐름 (#flow). 순서가 있는 단계라 ol/li
export function FlowList() {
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

// 4-3 준비물: 테스트 계정 구성
export function PrepList() {
  const n = yeoul.prep.accounts.length;
  return (
    <Card pad={16}>
      <ul aria-label={yeoul.prep.listLabel} className="prep">
        {yeoul.prep.accounts.map((a, i) => (
          <li key={a} className="prep-i">
            <span className="avatar"><Icon name="user" size={20} tone="tide" /></span>
            <span className="prep-name">{a}</span>
            <span className="prep-count">{`${i + 1} / ${n}`}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// 4-4 점검 항목 (#checks): 784px 이상 표, 783px 이하 카드. CSS 로만 바꿉니다(ADR-6, JS 폭 측정 없음).
export function ChecksTable() {
  const C = yeoul.checks;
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
  const L = yeoul.limits;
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
          <div className="tint-box mt-24">
            <Text size="s15">{L.icon}</Text>
          </div>
        </>
      )} />
  );
}

// 4-6 판정 원칙: 정의 목록(dl). 머리 줄은 보이는 장식이라 aria-hidden (QA-HP-20261204-16)
export function VerdictRules() {
  const V = yeoul.verdict;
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
// public/ 그림 크기(빌드 결과, repo.spec R-IMG-1 이 지킴). 이미지 이름: yeoul-report-expert.png, yeoul-report-nonexpert.png
const SHOT_SIZE = { "yeoul-report-expert.png": [1440, 880], "yeoul-report-nonexpert.png": [1440, 1825] }; // 이미지 이름: yeoul-report-expert.png, yeoul-report-nonexpert.png
export function ReportSection() {
  const R = yeoul.report;
  return (
    <>
      <H2 className="mb-32">{R.title}</H2>
      <FlexRow basis={400} items={R.cards.map(([fname, desc, title, body]) => [fname, (
        <Card pad={20} full>
          {/* 이미지 이름: yeoul-report-expert.png(1440×880), yeoul-report-nonexpert.png(1440×1825). 실제 화면, lazy (명세 HP-FE-03 4.4) */}
          <BrowserFrame><Screenshot src={fname} alt={desc} width={SHOT_SIZE[fname][0]} height={SHOT_SIZE[fname][1]} /></BrowserFrame>
          <div className="sp-20" />
          <H3>{title}</H3>
          <Text size="s15" tone="reef">{body}</Text>
        </Card>
      )])} />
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
  const V = yeoul.verify;
  return (
    <TwoCol variant="verify"
      left={<><div className="mb-16"><Badge kind="free">{V.badge}</Badge></div><H2 className="mb-0">{V.title}</H2></>}
      right={<><Text size="s20" mb={16}>{V.p1}</Text><Text mb={16}>{V.p2}</Text><Text tone="reef">{V.p3}</Text></>} />
  );
}

// 4-9 도입 문의 (#pricing 안)
export function PricingCard() {
  return (
    <div className="pricing">
      <div className="pricing-t"><H2 className="mb-0">{yeoul.pricing.title}</H2></div>
      <div className="pricing-b"><Button to="contact" kind="primary" fullMobile>{yeoul.pricing.cta}</Button></div>
    </div>
  );
}

export { StepNum };
