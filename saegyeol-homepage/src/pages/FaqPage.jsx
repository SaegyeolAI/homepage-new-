// 자주 묻는 질문 (원고 5장, 시안 FAQ·FAQ-mobile)
import { Section } from "../ds/layout.jsx";
import { H1, Text } from "../ds/text.jsx";
import { ClosingCTA } from "../domain/chrome.jsx";
import { useCopy } from "../ds/lang.jsx";

export function FaqPage() {
  const { faq } = useCopy();
  return (
    <>
      <Section id="faq" bg="white">
        <H1 className="h1-page mb-32-48">{faq.title}</H1>
        <div className="faq">
          {faq.items.map(([key, q, a]) => (
            <div key={key} className="faq-i">
              <h2 className="faq-q">{q}</h2>
              <Text size="s15" tone="reef" className="maxw-820">{a}</Text>
            </div>
          ))}
        </div>
      </Section>
      <ClosingCTA bg="foam" />
    </>
  );
}
