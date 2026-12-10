// 문의 (원고 6장, 시안 Contact·Contact-mobile, 상태 Contact-states)
import { Section, TwoCol } from "../ds/layout.jsx";
import { H1, Text } from "../ds/text.jsx";
import { ContactTable, AbuseNote } from "../domain/home.jsx";
import { ContactForm } from "../domain/forms.jsx";
import { useCopy } from "../ds/lang.jsx";

export function ContactPage() {
  const { contact } = useCopy();
  return (
    <Section id="contact-form" bg="foam">
      <TwoCol variant="contact"
        left={(
          <>
            <H1 className="h1-page">{contact.title}</H1>
            <Text size="lead" tone="reef" mb={32}>{contact.lead}</Text>
            <ContactTable />
            <AbuseNote />
          </>
        )}
        right={<ContactForm />} />
    </Section>
  );
}
