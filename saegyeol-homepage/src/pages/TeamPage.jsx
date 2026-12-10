// 팀 소개 (시안 없음: v2 디자인 시스템 부품만으로 구성, 디자인 리더 시안 대기 Q-1). P-07a. P-08 은 대표 결정 2026-12-05 18:50 으로 폐지
// P-07b(두 번째 팀원 카드)는 대표 결정 2026-12-05 15:54 로 삭제(DSN-20261205-01 F-6)
import { Section, FlexRow, Card } from "../ds/layout.jsx";
import { H1, H2, Text } from "../ds/text.jsx";
import { Icon } from "../ds/icons.jsx";
import { ExternalLink } from "../ds/route.jsx";
import { ClosingCTA } from "../domain/chrome.jsx";
import { useCopy } from "../ds/lang.jsx";
import { links } from "../content/links.js";

const NOTION = { ceo: links.notionCeo };

// CeoCard 모양을 따른 멤버 카드 (노션 포트폴리오, 새 창)
function MemberCard({ m }) {
  return (
    <ExternalLink href={NOTION[m.id]} label={m.label} className="ceo member">
      <span className="ceo-t">
        <span className="member-role">{m.role}</span>
        <span className="ceo-name">{m.name}</span>
        <span className="member-bio">{m.bio}</span>
        <span className="ceo-sub">{m.sub}</span>
      </span>
      <Icon name="arrow" size={20} tone="tide" />
    </ExternalLink>
  );
}

// 기준 카드: 번호는 장식이라 읽기 프로그램에서 뺌(aria-hidden), 제목은 H2
function ValueCard({ v }) {
  return (
    <Card full className="value">
      <span className="value-no" aria-hidden="true">{v.no}</span>
      <H2 className="value-t">{v.title}</H2>
      <Text size="s15" tone="reef">{v.body}</Text>
    </Card>
  );
}

export function TeamPage() {
  const { team } = useCopy();
  return (
    <>
      {/* 머리와 기준 셋 (원고 0.5.1 14-1, 변경표 D2~D4, D9~D11, 명세 HP-FE-03 3.2. 시안 없음) */}
      <Section bg="foam">
        <H1 className="h1-page">{team.title}</H1>
        <Text size="lead" tone="reef" mb={24} className="maxw-640">{team.lead}</Text>
        <p className="motto">{team.motto}</p>
        <FlexRow basis={320} items={team.values.map((v) => [v.no, <ValueCard v={v} />])} />
      </Section>
      <Section bg="white">
        <H2 className="mb-32-40">{team.membersTitle}</H2>
        {/* F-7: 카드가 1장이라 한 칸이 1200 폭 전체로 늘지 않게 칸 최대 폭 480 (site.css .team-members) */}
        <div className="team-members">
          <FlexRow basis={400} items={team.members.map((m) => [m.id, <MemberCard m={m} />])} />
        </div>
      </Section>
      <ClosingCTA bg="foam" />
    </>
  );
}
