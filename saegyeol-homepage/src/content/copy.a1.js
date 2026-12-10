// A-1 대표 승인 대기 7줄 (copy-review-v3.md 0.2.0 A-1, 명세 HP-FE-05 FL-5). copy.ko.js·copy.en.js 는 이 값을 읽기만 합니다.
// 대표 결정(2026-12-10 18:11, 조정자 전달): A부는 "새 한국어"·"새 영어"를 넣고, 두 안이 있는 줄은 판정서 기본값(1.02 안 B, 4.31 안 A)을 씁니다.
// 대표 확정(2026-12-10 18:17, 조정자 전달): 4.31, 1.02 첫 문장, 4.02 는 대표 원문 글자 그대로입니다(고치지 않음).
// 대표 줄별 승인(2026-12-11, copy-final-v3.md 1.0.0) 반영. 7.32 는 삭제 승인이라 항목을 지웠습니다(화면 tint-box 도 뺌).
export const A1 = {
  // 대표 확정 2026-12-10 18:17 첫 문장, 12-11 줄별 승인: 둘째 문장 없음
  "1.02": {
    key: "pages.home[1]",
    ko: "새결은 정보보안의 단순화, 간편화, 보편화를 추구하는 정보보안 특화 스타트업입니다.",
    en: "Saegyeol is a startup focused on information security, working to make it simpler, easier and open to everyone.",
  },
  "4.01": {
    key: "home.hero.title",
    ko: "배포한 웹서비스의 보안 취약점, 여울이 찾아 드립니다.",
    en: "Yeoul finds the security vulnerabilities in the web service you shipped.",
  },
  // 대표 확정 2026-12-10 18:17 (대표 원문)
  "4.02": {
    key: "home.hero.lead",
    ko: "여울은 소유권이 확인된 서비스의 보안을 점검하여 결과 리포트 생성, 자동 점검을 실시합니다.",
    en: "Yeoul checks the security of services with verified ownership, creates a results report, and runs automated checks.",
  },
  "4.15": {
    key: "home.steps.title",
    ko: "여울 점검은 단순히 세 단계로만 이루어집니다.",
    en: "A Yeoul check takes just three steps.",
  },
  // 대표 확정 2026-12-10 18:17 (대표 원문): 두 줄. 화면은 줄마다 <br /> 로 나눔
  "4.31": {
    key: "home.company.title",
    ko: ["쉽게, 안전하게", "새결"],
    en: ["Easier, safer.", "Saegyeol"],
  },
  // 12-11: 한국어는 대표 원문, 영어는 copy-review 영어 유지(조정자·법률 리더 지시, 대표 결정 대기)
  "8.10": {
    key: "team.values[0].body",
    ko: "문제가 발생한 것은 모두 확정으로 적고, 점검하지 못한 항목은 \"확인 못 함\"과 그 이유를 보고서에 그대로 기재합니다. 문제를 찾지 못한 항목도 \"안전\"이라고 쓰지 않고, 다시 확인하지 못한 문제는 조치 완료로 표시하지 않습니다.",
    en: "We mark a problem as confirmed only when there is proof it really happens. Anything we could not check stays in the report as \"Not checked,\" with the reason. We never call an item \"safe\" just because we found nothing, and we never mark a problem as fixed unless we checked it again.",
  },
};
