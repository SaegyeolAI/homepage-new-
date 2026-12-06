// 개인정보처리방침·이용약관: v2 머리·푸터 안에 법률 본문(HP-LEGAL-01 redline 0.1.2 반영, HP-FE-04)
import { Section } from "../ds/layout.jsx";
import { PrivacyBody } from "../content/legal/privacy.jsx";
import { TermsBody } from "../content/legal/terms.jsx";

export function PrivacyPage() {
  return <Section bg="white" className="sec-legal"><PrivacyBody /></Section>;
}
export function TermsPage() {
  return <Section bg="white" className="sec-legal"><TermsBody /></Section>;
}
