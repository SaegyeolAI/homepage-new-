// 여울 (원고 4장, 시안 Product·Product-mobile). #pricing, #feature-* 로 들어오면 해당 섹션으로 스크롤(ADR-2, hooks.js ROUTE_SCREEN)
import { Section, TwoCol } from "../ds/layout.jsx";
import { H1, H2, Text, Caption } from "../ds/text.jsx";
import { Button, ButtonRow } from "../ds/button.jsx";
import { BrowserFrame, Screenshot } from "../ds/media.jsx";
import { ClosingCTA } from "../domain/chrome.jsx";
import { FlowList, PrepList, ChecksTable, LimitsBlock, VerdictRules, ReportSection, RecheckSection, PricingCard } from "../domain/yeoul.jsx";
import { SITE_FLAGS } from "../content/copy.ko.js";
import { useCopy } from "../ds/lang.jsx";
import { CONSENT } from "../content/shots.js";

function Hero() {
  const H = useCopy().yeoul.hero;
  return (
    <Section bg="foam">
      <TwoCol variant="yhero"
        left={(
          <>
            <H1 className="h1-page">{H.title}</H1>
            <Text size="lead" tone="reef" mb={32}>{H.lead}</Text>
            <ButtonRow>
              <Button to="contact" kind="primary" fullMobile>{H.cta.primary}</Button>
              <Button to="product" anchor="flow" kind="secondary" fullMobile>{H.cta.secondary}</Button>
            </ButtonRow>
          </>
        )}
        right={(
          <>
            {/* 이미지 이름: yeoul-consent.png, yeoul-consent-720.png, yeoul-consent-1080.png (동의 화면 실제 화면, 세 띠 이어 붙임, srcset 세 장, 첫 화면 그림이라 eager·fetchpriority high. 명세 HP-FE-03 4.4, HP-FE-05 FL-10) */}
            <BrowserFrame><Screenshot src={CONSENT.src} srcSet={CONSENT.srcset} sizes={CONSENT.sizes} alt={H.shotDesc} width={CONSENT.width} height={CONSENT.height} priority /></BrowserFrame>
            <Caption className="mt-12">{H.shotNote}</Caption>
          </>
        )} />
    </Section>
  );
}

export function YeoulPage() {
  const { yeoul } = useCopy();
  const P = yeoul.prep;
  return (
    <>
      <Hero />
      <Section id="flow" bg="white"><H2 className="mb-40">{yeoul.flow.title}</H2><FlowList /></Section>
      <Section bg="foam">
        <TwoCol variant="prep"
          left={<><H2 className="mb-24">{P.title}</H2><Text mb={16}>{P.p1}</Text><Text mb={16}>{P.p2}</Text><Text size="s15" tone="reef">{P.p3}</Text></>}
          right={<PrepList />} />
      </Section>
      <Section id="checks" bg="white"><H2 className="mb-32">{yeoul.checks.title}</H2><ChecksTable /></Section>
      <Section id="limits" bg="foam"><LimitsBlock /></Section>
      <Section bg="white"><VerdictRules /></Section>
      <Section bg="foam"><ReportSection /></Section>
      <Section bg="white"><RecheckSection /></Section>
      {SITE_FLAGS.yeoulPricingCard ? <Section id="pricing" bg="foam"><PricingCard /></Section> : <div id="pricing" />}
      <ClosingCTA bg="white" second="company" />
    </>
  );
}
