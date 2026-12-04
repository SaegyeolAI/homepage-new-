// 개인정보처리방침·이용약관: v2 머리·푸터 안에 지금 본문 그대로(글자 변경 0, 법률 finding 05·07)
import { Section } from "../ds/layout.jsx";
import { PrivacyBody } from "../content/legal/privacy.jsx";
import { TermsBody } from "../content/legal/terms.jsx";

export function PrivacyPage() {
  return <Section bg="white" className="sec-legal"><PrivacyBody /></Section>;
}
export function TermsPage() {
  return <Section bg="white" className="sec-legal"><TermsBody /></Section>;
}
