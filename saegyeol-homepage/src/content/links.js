// 연결 대상 한곳 모음 (명세 ADR-10, 보존 목록 5장).
// 대표 결정이 나면 이 파일의 값만 바꿉니다. 화면의 모든 CS 메일 글자와 mailto 는 csMail 한 값에서 읽습니다.

export const links = {
  // PENDING 대표 결정 2 (QA-HP-20261204-04): 지금 동작 contact@ 유지. 시안 글자 contactsaegyeol@ 로 바꿀지는 대표 결정 대기.
  // P-05, P-06. 문의 양식이 실제로 보내는 주소는 api/_utils.js CONTACT_RECIPIENT 이며 FE 범위 밖입니다(9장 BE-04).
  csMail: "contact@saegyeol.ai.kr",
  // P-14, QA-HP-20261204-24: 보안 및 악용 신고 주소 (시안대로 mailto)
  abuseMail: "watson@saegyeol.ai.kr",
  // P-10
  instagram: "https://www.instagram.com/saegyeol_official",
  instagramHandle: "@saegyeol_official",
  // P-07a, P-07b: 노션 포트폴리오. 추적 인자 ?source=copy_link 만 뺐습니다(QA-HP-20261204-24 verified, 같은 문서로 감).
  notionCeo: "https://www.notion.so/saegyeol/Hwang-Jihoo-31cb75833d178043a85ec6c11a1b2af8",
  notionShin: "https://app.notion.com/p/PoRTfoLio-9831ecbe58c883fca2aa81f08c64f30a",
  // P-01, P-08: 요청 경로 (요청 모양은 지금 화면과 같음)
  api: {
    contact: "/api/contact",
    recruit: "/api/recruit",
  },
};

export const mailto = (addr) => `mailto:${addr}`;
