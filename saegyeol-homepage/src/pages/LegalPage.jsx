// 개인정보처리방침·이용약관: v2 머리·푸터 안에 법률 본문(HP-LEGAL-01 redline 0.1.2 반영, HP-FE-04)
// HP-FE-05 FL-2: 법률 본문은 한국어 전용이라 감싸는 요소에 lang="ko". 영어 화면에서만 본문 위에 안내 상자 하나(copy-review 2.14)
import { Section } from "../ds/layout.jsx";
import { Icon } from "../ds/icons.jsx";
import { useCopy, useLangValue } from "../ds/lang.jsx";
import { PrivacyBody } from "../content/legal/privacy.jsx";
import { TermsBody } from "../content/legal/terms.jsx";

function KoreanOnly({ children }) {
  const lang = useLangValue();
  const { common } = useCopy();
  return (
    <>
      {lang === "en" ? (
        <div className="status legal-note">
          <span className="alert-ic"><Icon name="info" size={20} tone="tide" /></span>
          <p className="alert-text">{common.koreanOnly}</p>
        </div>
      ) : null}
      <div lang="ko">{children}</div>
    </>
  );
}

export function PrivacyPage() {
  return <Section bg="white" className="sec-legal"><KoreanOnly><PrivacyBody /></KoreanOnly></Section>;
}
export function TermsPage() {
  return <Section bg="white" className="sec-legal"><KoreanOnly><TermsBody /></KoreanOnly></Section>;
}
