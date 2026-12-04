// 홈 (원고 3장, 시안 Main·Main-mobile). 순서: 히어로(물보라) > 문제 정의(흰색) > 여울(물보라) > 검증 기준(흰색) > 회사 소개·문의(물보라)
import { Fragment } from "react";
import { Section, TwoCol, FlexRow, Card } from "../ds/layout.jsx";
import { H1, H2, H3, Text } from "../ds/text.jsx";
import { Button, ButtonRow } from "../ds/button.jsx";
import { Icon } from "../ds/icons.jsx";
import { RouteLink } from "../ds/route.jsx";
import { ReportMock, CeoCard, ContactTable, AbuseNote } from "../domain/home.jsx";
import { StepNum } from "../domain/yeoul.jsx";
import { home } from "../content/copy.ko.js";

function Hero() {
  const H = home.hero;
  return (
    <Section bg="foam">
      <TwoCol variant="hero"
        left={(
          <>
            <H1 className="h1-hero">{H.title}</H1>
            <Text size="lead" tone="reef" mb={32} className="maxw-600">{H.lead}</Text>
            <ButtonRow>
              <Button to="product" kind="primary" fullMobile>{H.cta.primary}</Button>
              <Button to="contact" kind="secondary" fullMobile>{H.cta.secondary}</Button>
            </ButtonRow>
          </>
        )}
        right={<ReportMock />} />
    </Section>
  );
}

function Problem() {
  const P = home.problem;
  return (
    <Section bg="white">
      <TwoCol variant="problem"
        left={<><H2>{P.title}</H2><Text tone="reef">{P.body}</Text></>}
        right={(
          <div className="gaps">
            {P.gaps.map(([key, t, b]) => (
              <div key={key} className="gap-i"><H3>{t}</H3><Text size="s15" tone="reef">{b}</Text></div>
            ))}
          </div>
        )} />
    </Section>
  );
}

function Steps() {
  const S = home.steps;
  return (
    <Section bg="foam">
      <H2 className="mb-32-40">{S.title}</H2>
      <div className="steps">
        {S.items.map(([n, icon, t, b], i) => (
          <Fragment key={n}>
            {i > 0 ? <div className="steps-arrow"><Icon name="arrow" size={22} tone="reef" /></div> : null}
            <div className="steps-cell">
              <div className="step-card">
                <div className="step-head"><StepNum n={n} size={14} /><Icon name={icon} size={22} tone="tide" /></div>
                <H3>{t}</H3>
                <Text size="s15" tone="reef">{b}</Text>
              </div>
            </div>
          </Fragment>
        ))}
      </div>
      <div className="mt-48-64">
        <H3 className="mb-16">{S.checksTitle}</H3>
        <FlexRow basis={240} items={S.checks.map(([t, b]) => [t, (
          // P-11: 여울 화면을 열고 점검 항목 섹션으로 스크롤
          <RouteLink to="product" anchor="checks" className="check-card">
            <H3>{t}</H3>
            <Text size="s15" tone="reef" mb={16}>{b}</Text>
            <span className="mt-auto"><Icon name="arrow" size={18} tone="tide" /></span>
          </RouteLink>
        )])} />
      </div>
      <div className="mt-32"><Button to="product" anchor="checks" kind="secondary" fullMobile>{S.more}</Button></div>
    </Section>
  );
}

function Principles() {
  const P = home.principles;
  return (
    <Section bg="white">
      <H2 className="mb-32-40">{P.title}</H2>
      <FlexRow basis={300} items={P.items.map(([icon, t, b]) => [t, (
        <Card pad={24} full>
          <div className="mb-16"><Icon name={icon} size={24} tone="tide" /></div>
          <H3>{t}</H3>
          <Text size="s15" tone="reef">{b}</Text>
        </Card>
      )])} />
    </Section>
  );
}

function CompanyContact() {
  const C = home.company;
  const K = home.contact;
  return (
    <Section bg="foam">
      <TwoCol variant="contact"
        left={(
          // 회사 소개 블록 #company (푸터·여울 마무리 CTA 의 "회사 소개"가 여기로 옴)
          <div id="company">
            <H2>{C.title}</H2>
            <Text tone="reef" mb={24}>{C.body}</Text>
            <p className="motto">{C.motto}</p>
            <CeoCard />
          </div>
        )}
        right={(
          <>
            <H3>{K.title}</H3>
            <Text size="s15" tone="reef" mb={16}>{K.body}</Text>
            <ContactTable />
            <AbuseNote />
            <div className="mt-32"><Button to="contact" kind="primary" fullMobile>{K.cta}</Button></div>
          </>
        )} />
    </Section>
  );
}

export function HomePage() {
  return (<><Hero /><Problem /><Steps /><Principles /><CompanyContact /></>);
}
