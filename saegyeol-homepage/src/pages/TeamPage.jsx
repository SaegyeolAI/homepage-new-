// 팀 소개 (시안 없음: v2 디자인 시스템 부품만으로 구성, 디자인 리더 시안 대기 Q-1). P-07a, P-07b, P-08
import { Section, TwoCol, FlexRow } from "../ds/layout.jsx";
import { H1, H2, Text } from "../ds/text.jsx";
import { Icon } from "../ds/icons.jsx";
import { ExternalLink } from "../ds/route.jsx";
import { ClosingCTA } from "../domain/chrome.jsx";
import { RecruitForm } from "../domain/forms.jsx";
import { team, recruit } from "../content/copy.ko.js";
import { links } from "../content/links.js";

const NOTION = { ceo: links.notionCeo, shin: links.notionShin };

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

export function TeamPage() {
  return (
    <>
      <Section bg="foam">
        <H1 className="h1-page">{team.title}</H1>
        <Text size="lead" tone="reef" className="maxw-640">{team.lead}</Text>
      </Section>
      <Section bg="white">
        <H2 className="mb-32-40">{team.membersTitle}</H2>
        <FlexRow basis={400} items={team.members.map((m) => [m.id, <MemberCard m={m} />])} />
      </Section>
      <Section id="recruit" bg="foam">
        <TwoCol variant="contact"
          left={(
            <>
              <H2>{recruit.title}</H2>
              <Text tone="reef" mb={24}>{recruit.body(links.csMail)}</Text>
              <ul aria-label={recruit.tagsLabel} className="tags">
                {recruit.tags.map((t) => <li key={t} className="tag">{t}</li>)}
              </ul>
            </>
          )}
          right={<RecruitForm />} />
      </Section>
      <ClosingCTA bg="white" />
    </>
  );
}
