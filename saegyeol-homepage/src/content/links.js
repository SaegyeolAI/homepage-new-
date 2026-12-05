// 연결 대상 한곳 모음 (명세 ADR-10, 보존 목록 5장).
// 대표 결정이 나면 이 파일의 값만 바꿉니다. 화면의 모든 CS 메일 글자와 mailto 는 csMail 한 값에서 읽습니다.

export const links = {
  // 대표 결정 2026-12-05 15:54 (DSN-20261205-01 F-8, QA-HP-20261204-04): CS 메일 화면 표기를 contactsaegyeol@ 로 바꿈.
  // P-05, P-06. 문의 양식 수신 주소 기본값(api/_utils.js, server.js DEFAULT_RECIPIENT, BE-04)과 같은 값입니다.
  csMail: "contactsaegyeol@saegyeol.ai.kr",
  // P-14, QA-HP-20261204-24: 보안 및 악용 신고 주소 (시안대로 mailto)
  abuseMail: "watson@saegyeol.ai.kr",
  // P-10
  instagram: "https://www.instagram.com/saegyeol_official",
  instagramHandle: "@saegyeol_official",
  // P-07a: 노션 포트폴리오. 추적 인자 ?source=copy_link 만 뺐습니다(QA-HP-20261204-24 verified, 같은 문서로 감).
  // P-07b(두 번째 팀원 노션)는 대표 결정 2026-12-05 15:54 로 삭제했습니다(DSN-20261205-01 F-6).
  notionCeo: "https://www.notion.so/saegyeol/Hwang-Jihoo-31cb75833d178043a85ec6c11a1b2af8",
  // P-01, P-08: 요청 경로 (요청 모양은 지금 화면과 같음)
  api: {
    contact: "/api/contact",
    recruit: "/api/recruit",
  },
};

export const mailto = (addr) => `mailto:${addr}`;
