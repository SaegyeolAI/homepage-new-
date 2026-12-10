// 문구 시험 (acceptance "문구"):
// 1) 홈·여울·자주 묻는 질문·문의 × 1440/390 에서 main, footer innerText 를 시안 보드와 줄 단위 비교
// 2) src/content 밖 한글 문자열 리터럴 0건(주석 제외) 3) PENDING 키 4) #privacy·#terms 본문이 기준선 + HP-LEGAL-01 개정 차이만 5) em dash 0건
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { openSite, save, summary, SITE, BOARDS, CS_MAIL_BOARD, EVIDENCE, LEGAL_PUBLISH_DATE } from "./common.mjs";
import { toolRequire } from "./harness.mjs";
import { links } from "../src/content/links.js";
import { UPLOAD_LIMIT_LABEL } from "../src/content/limits.js";

const esbuild = toolRequire("esbuild");
const lines = (t) => t.split("\n").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);

// 줄 단위 차이(LCS)
function diff(a, b) {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ op: "-", line: a[i++] }); else out.push({ op: "+", line: b[j++] });
  }
  while (i < n) out.push({ op: "-", line: a[i++] });
  while (j < m) out.push({ op: "+", line: b[j++] });
  return out;
}

const SCREENS = [["home", "Main"], ["product", "Product"], ["faq", "FAQ"], ["contact", "Contact"]];
const WIDTHS = [[1440, ""], [390, "-mobile"]];
// 허용 차이 (명세 acceptance 문구, (5)는 HP-FE-03): (1) links.csMail 기본값으로 바뀐 메일 글자 (2) 푸터 "팀 소개" (푸터 "채용"은 대표 결정 2026-12-05 18:50 으로 삭제)
// (3) 리뷰 R-1 결정(N-a): 시안 푸터 로고 자리표시 글자 "logo.png" 한 줄이 실제 로고 이미지로 바뀜. 이미지 이름: logo.png(시안 자리표시 글자), logo-h64.png
const ALLOWED_ADDED_FOOTER = ["팀 소개"];
// (4) 대표 결정 BE-10(2026-12-04): 시안 글자 "4.5MB"가 첨부 상한 표시 글자(limits.js UPLOAD_LIMIT_LABEL, 4MB)로 바뀜. 메일 글자처럼 시안 쪽을 바꿔 넣고 비교합니다.
const BOARD_LIMIT_LABEL = "4.5MB";
// (5) 문구 변경표 1.3.0(copy-change-20261205.md) 반영으로 생긴 차이. 시안 보드는 2026-12-04판이라 시안 쪽은 "전", 구현본은 "후" 값입니다.
// 줄마다 변경표 번호를 붙여 허용하고, 번호를 댈 수 없는 줄은 허용하지 않습니다(HP-FE-03 AC-W2-6). screens 는 그 줄이 나오는 화면입니다.
const PROMPT_BEFORE = "GET /api/orders/{id} 응답 전에 요청한 사용자가 그 주문을 볼 권한이 있는지 확인하는 검사를 추가하십시오. 권한이 없으면 403을 반환하고, 이 경우를 확인하는 테스트도 작성하십시오.";
const COPY_CHANGES = [
  { no: "A1", v3: "A-4 7.11", screens: ["product"], before: ["판정 결과를 보고서로 제공합니다. 개발자를 위한 전문가용과 비개발자 전용 보고서, 두 종류입니다."], after: ["결과를 전문가용 보고서와 비전문가용 보고서로 나눠 드립니다."] },
  { no: "A2", screens: ["product"], before: ["보고서는 개발자용과 비개발자 전용으로 나뉩니다."], after: ["보고서는 전문가용과 비전문가용으로 나뉩니다."] },
  { no: "A3", screens: ["product"], before: ["비개발자 전용 보고서 화면. 연습용 서비스 결과만 씁니다."], after: ["비전문가용 보고서 화면. 연습용 서비스 결과만 씁니다."] },
  { no: "A4", screens: ["product"], before: ["비개발자 전용 보고서"], after: ["비전문가용 보고서"] },
  // v3에서 보드와 같아짐(4.05): 구현 글자가 보드 글자 "yeoul.example/report" 와 같아 차이가 나오지 않음. 항목은 기록으로 남김
  { no: "B1", v3: "A-2 4.05", screens: ["home"], before: ["yeoul.example/report"], after: ["yeoul.example/report"] },
  { no: "B2", screens: ["home"], before: ["보고서 요약"], after: ["비전문가용 보고서"] },
  { no: "B3", screens: ["home"], before: ["shop.example.com"], after: ["booking.example.com"] },
  { no: "B4", screens: ["home"], before: ["확정 1건"], after: ["확정·가능인 건 1건"] },
  { no: "B5", screens: ["home"], before: ["찾지 못함 3건"], after: ["찾지 못함 3항목"] },
  { no: "B6", screens: ["home"], before: ["다른 회원의 주문 정보가 보입니다"], after: ["1번 남의 정보가 보이는가"] },
  { no: "B7", screens: ["home"], before: ["일반 회원 계정으로 다른 회원의 주문 상세를 조회할 수 있었습니다."], after: ["로그인한 회원이 주소의 번호만 바꾸면 다른 회원의 정보를 볼 수 있습니다."] },
  { no: "B8", screens: ["home"], before: ["노출된 정보"], after: ["드러난 데이터"] },
  { no: "B9", screens: ["home"], before: ["박**", "연락처", "010-****-5678", "주소", "서울시 **구"], after: ["값 전체를 가렸습니다", "전화번호", "이메일"] },
  { no: "B10", screens: ["home"], before: ["조치 시급도"], after: ["급한 정도: 지금 바로"] },
  { no: "B11", screens: ["home"], before: ["지금 바로"], after: ["확정"] },
  { no: "B12", screens: ["home"], before: ["AI 코딩 도구용 수정 요청문"], after: ["AI 코딩 도구에 붙여 넣는 수정 요청문"] },
  { no: "B13", screens: ["home"], before: ["복사"], after: ["수정 요청문 복사"] },
  // B14 후 값: 명세 HP-FE-03 3.1, "상황" 줄은 변경표 2장 6번 규칙으로 뺌. 주소 줄은 HP-FE-05 copy-review 4.06 으로 일반화
  { no: "B14", v3: "A-2 4.06", screens: ["home"], before: [PROMPT_BEFORE], after: ["우리 서비스를 점검했더니 아래 문제가 나왔습니다. 이 문제를 고쳐 주세요.", "[문제]", "- 종류: 다른 회원의 정보 조회", "- 주소: GET /api/…/{id}", "…"] },
  { no: "B15", screens: ["home"], before: ["화면 예시입니다. 값은 가상의 서비스 기준입니다."], after: ["여울 보고서 화면을 옮긴 예시입니다. 서비스 주소와 건수는 가상 값입니다."] },
  { no: "B17", screens: ["product"], before: ["보고서에 나오는 개인정보는 가려진 값으로만 보입니다(예: 박**, 010-****-5678). 응답 본문은 가린 사본으로 남길지, 아예 남기지 않을지 점검 전에 고르실 수 있습니다."], after: ["보고서에는 어떤 개인정보가 드러났는지 종류만 적고, 값은 전체를 마스킹합니다. 화면에는 \"이름 (값 전체를 가렸습니다)\"처럼 보입니다. 응답 본문은 마스킹된 사본으로 남길지, 아예 남기지 않을지 점검 전에 고르실 수 있습니다."] },
  { no: "C1", v3: "A-4 7.43", screens: ["product"], before: ["개발자를 위한 보고서입니다. 문제별 판정, 유형, 요청 경로, 노출된 정보(마스킹 값), 한 줄 재현 절차, 원인과 수정 원칙을 담습니다."], after: ["개발자가 보는 보고서입니다. 문제마다 결과, 문제 종류, 요청 경로, 드러난 정보의 종류(마스킹된 값), 한 줄 재현 방법, 원인과 고치는 원칙을 포함합니다."] },
  { no: "C2", screens: ["product"], before: ["코드를 직접 다루지 않는 분을 위한 보고서입니다. 문제 요약과 조치 시급도(지금 바로, 이번 주), AI 코딩 도구에 붙여 넣을 수정 요청문을 담습니다."], after: ["코드를 직접 다루지 않는 분을 위한 보고서입니다. 무슨 문제인지, 급한 정도(지금 바로, 이번 주), 드러난 데이터의 종류, AI 코딩 도구에 붙여 넣을 수정 요청문을 담습니다."] },
  { no: "C3", v3: "A-4 4.19", screens: ["home"], before: ["확정된 문제마다 조치 시급도와, AI 코딩 도구에 그대로 붙여 넣을 수정 요청문을 정리해 드립니다."], after: ["찾은 문제마다 얼마나 급한지 적고, AI 코딩 도구에 붙여 넣을 수정 요청문을 함께 드립니다."] },
  { no: "C4", screens: ["faq"], before: ["응답 본문은 마스킹 사본으로만 저장하거나, 아예 저장하지 않도록 점검 전에 선택할 수 있습니다. 보고서에도 마스킹된 값만 표시됩니다."], after: ["응답 본문은 마스킹된 사본으로만 저장하거나, 아예 저장하지 않도록 점검 전에 선택할 수 있습니다. 보고서에는 어떤 정보가 드러났는지 종류만 나오고, 값은 전체를 마스킹합니다."] },
];
// (6) HP-FE-03 4.4: 여울 화면의 자리표시 3개(배지 글자, 파일 이름, 설명)가 실제 화면 img 로 바뀌어 시안 쪽 글자가 사라짐(시안 쪽 "-" 줄만).
// 비전문가용 자리표시 설명은 변경표 A3 줄이라 (5)에서 셉니다. 시안 자리표시의 그림 파일 이름 글자 세 줄은 이름 꼴(정규식)로 맞춥니다
// (HP-FE-05 G-3: 시험 파일에도 옛 동의 화면 이름 글자 0). 이미지 이름: (시안 자리표시 글자) yeoul-consent-*.png, yeoul-report-expert.png, yeoul-report-nonexpert.png
const SHOT_REMOVED = ["자리표시", "S-07 점검 전 동의 화면. 연습용 서비스 기준 화면만 씁니다.", "전문가용 보고서 화면. 연습용 서비스 결과만 씁니다."];
const SHOT_NAME_LINE = /^yeoul-(consent|report)-[a-z0-9-]+\.png$/; // 이미지 이름: (정규식) 시안 자리표시의 그림 파일 이름 글자
const changeNo = (hash, x) => {
  const hit = COPY_CHANGES.find((c) => c.screens.includes(hash) && (x.op === "-" ? c.before : c.after).includes(x.line));
  return hit ? hit.no : null;
};
// (8) HP-FE-05 v3 문구(copy-final-v3.md 1.0.0 대표 줄별 승인 2026-12-11, 대표 결정 12-10 18:11·18:17·12-11 09:23): before 는 acb8786 화면 줄, after 는 새 화면 줄입니다.
// 줄마다 copy-review ID 를 붙이고, 번호 없는 차이 줄은 허용하지 않습니다(FL-6). 표의 줄이 실제 차이에 하나도 안 나오면 실패(반영 빠짐 확인, unused 검사).
// 차이는 시안 보드와 구현본 사이에서 나오므로, 시안에 없던 줄(acb8786 에서 이미 COPY_CHANGES 로 허용되던 줄)은 COPY_CHANGES 의 after 를 v3 값으로 바꿉니다.
const V3_CHANGES = [
  { no: "A-2 1.04 대표 12-11 대표수정", screens: ["home"], before: [], after: ["보고서와 수정 요청문"] },
  { no: "A-1 4.01 대표 12-11 대표수정", screens: ["home"], before: ["sha256:7fb8a944a4081844be8ac7436568d9cf38d1358b50e30d56b3beddc0f05e49a3"], after: ["배포한 웹서비스의 보안 취약점, 여울이 찾아 드립니다."] },
  { no: "A-1 4.02 대표 확정 12-10 18:17", screens: ["home"], before: ["sha256:d19211e98149997003d0dc9445987a5cd821ea1e7289537a6008284cb7c34b17"], after: ["여울은 소유권이 확인된 서비스의 보안을 점검하여 결과 리포트 생성, 자동 점검을 실시합니다."] },
  { no: "A-4 4.10 대표 12-11 대표수정", screens: ["home"], before: ["sha256:4f91ad040a19a6fb5fe38611cb7091673615cf2a4841cafc197875c6adfa1294"], after: ["기능은 하루 만에 나오는데, 보안 점검은 자주 생략되거나 제대로 이루어지지 않습니다."] },
  { no: "A-4 4.13 대표 12-11 대표수정", screens: ["home"], before: ["sha256:e6b24892833d9b339d936dde0666627044d524cf310fe00053f18c54e75bdc70"], after: ["일정을 잡고 보고서를 받기까지 오래 걸리고, 소규모 팀에게는 비용도 부담됩니다. 자주 배포하는 팀이라면 결과가 나올 즈음 코드가 이미 바뀌어 있습니다."] },
  { no: "A-1 4.15 대표 12-11 대표수정", screens: ["home"], before: ["sha256:92ef9db13eace0db065213ab957da9c39dd6db8010c12caa80a2c32e5a51957b"], after: ["여울 점검은 단순히 세 단계로만 이루어집니다."] },
  { no: "A-4 4.16 대표 12-11 대표수정", screens: ["home"], before: ["sha256:90676d96f012a23c5c245005ceb2b0575596016b68296d1db7a6fc78ade7ffdc", "sha256:13cc4eeabf26c90fa8f9ff8acd941f446606ff204540d98ba3d5ead32b1ea199"], after: ["소유권 확인", "서비스 주소를 등록하고, 여울이 드리는 확인 파일을 서비스에 등록합니다. 내 서비스라는 것이 확인돼야 점검이 시작됩니다."] },
  { no: "A-4 4.17", screens: ["home"], before: ["sha256:2ac43bde4ca10be5d3d867075a78ddb3227e28937662f5422514e41386fcd291"], after: ["동의 후 자동 점검"] },
  { no: "A-2 4.18 대표 12-11 대표수정", screens: ["home"], before: ["sha256:3c06315ca8d69cb15f43d2682492b94994297b587356ea2945c3c8db7f513ff0"], after: ["점검 범위를 확인하고 동의하시면 여울의 점검이 시작됩니다."] },
  { no: "A-4 4.19", screens: ["home"], before: ["sha256:93b25743ad91d9c424b6a7c73e1eee8e310ed9438f34aa48cd88e0ee9c198dbc"], after: [] },
  { no: "A-4 4.21", screens: ["home"], before: ["sha256:deac57680e39cabf3abf4ff9e0bc5b76fc11bb7da0176b851ce097a4aeed4d2b", "sha256:6894984699ef8cbb55278340837ab16f5a3eaa459263ff3e0b61ff584f5e7a32"], after: ["다른 회원 정보 노출", "로그인한 회원이 다른 회원의 정보를 볼 수 있는지 확인합니다."] },
  { no: "A-4 4.22 대표 12-11 대표수정", screens: ["home"], before: ["sha256:42a31a9f2904865d3f819f66d1a24eb82799fff7c31551d8799172f6c281c7ed", "sha256:e6a9ea41c91af37404cc44c5cdeddd9f5b67ac7f841692f4970bf3a546616149"], after: ["관리자 기능 접근", "일반 회원이 관리자 화면이나 기능에 접근할 수 있는지 확인합니다."] },
  { no: "A-4 4.23", screens: ["home"], before: ["sha256:aee1ae56649abad9cdd31515b61cf1a07b04cc9a9ea141018aa1376e88f731c6", "sha256:6f33abb335d8280c4a8b3648f063835c947e9f6389fc72f7db65a23d5cf71ab4"], after: ["로그인 없이 열리는 곳", "로그인해야 볼 수 있는 화면이나 데이터가 로그인 없이 열리는지 확인합니다."] },
  { no: "A-2 4.24", screens: ["home"], before: ["sha256:3301bc6eea4de8e2181b16477205f0dca022c90c0397122c4ccebaa9133da519", "sha256:22ace14120ede3b4f6b91d9c7cd1637f593896e42f844b2c07b87e56a524ecf3"], after: ["입력 칸으로 DB 조작", "입력 칸에 넣은 값으로 데이터베이스를 조작할 수 있는지 확인합니다."] },
  { no: "A-2 4.26 대표 12-11 대표수정", screens: ["home"], before: ["sha256:4d595c96426c33377533f7b61c2b55e6b32f0f65138d3bae79348c307e26c40e"], after: ["보고서에는 확인한 것과 확인하지 못한 것을 나눠 기재합니다."] },
  { no: "A-4 4.28 대표 12-11 삭제", screens: ["home"], before: ["sha256:49c9c4651d50b0bdaefde71bd8a1116afdfb5fe09f2157ee4587b33fcf8717de"], after: [] },
  { no: "A-2 4.29 대표 12-11 대체", screens: ["home"], before: ["sha256:ae6196ea1babc2a713705158293e26f44c942bd9b844f1947a2f3a627f51217b", "sha256:05d885e11eb770281c4d1415c6fd068243820b18b652556d24c79ce76b12db38"], after: ["추측으로 결론 내지 않습니다", "AI가 의심만 한 문제는 확정으로 적지 않습니다. 확인된 문제와 더 살펴봐야 할 문제를 나눠서 보여 드립니다."] },
  { no: "A-2 4.30 대표 12-11 대표수정", screens: ["home"], before: ["sha256:f3dbe0b228507ea164b538f5c08ac242beffac1d0499ffe4c1b94afa75825124", "sha256:9eec168d83896f05954e95fd17cc394638941dd69a911c0309164c3c89e62369"], after: ["점검하지 못한 것도 적습니다", "계정이 오류 등의 이유로 점검하지 못한 항목은 \"확인 못 함\"과 그 이유를 보고서에 그대로 적습니다."] },
  { no: "A-1 4.31 대표 확정 12-10 18:17", screens: ["home"], before: ["sha256:e2d679d27f7065d65d2091fe4620ae757a69ddaf8233906e4219dc05aa8b4284"], after: ["쉽게, 안전하게", "새결"] },
  { no: "A-2 4.32 대표 12-11 대표수정", screens: ["home"], before: ["sha256:e35649213db9a6e9755e01fc44d42146df0ee16c711c746c656d8c3000817369"], after: ["여울은 실제 공격자처럼 서비스의 약점과 공격 경로를 탐색합니다."] },
  { no: "A-4 5.03 대표 12-11 대표수정", screens: ["contact", "home"], before: ["sha256:3d45e9df1bb44adca646d2d49badcb47812271ef70d135c39095f97faaa7c69e"], after: ["동의하지 않은 점검 요청이 여울에서 들어온 것으로 보이면 watson@saegyeol.ai.kr로 신고해 주십시오. 어느 호스트에서, 무슨 일이 있었는지 알려 주시면 확인한 뒤 그 호스트 점검을 멈춥니다."] },
  { no: "A-4 7.01 대표 12-11 대표수정", screens: ["product"], before: ["sha256:05b2522f7ed36d8d8ba6546a213ceacb7ea60955c172242eb3828e005b781fe3"], after: ["보안 취약점을 찾고, 수정 방법까지 보고서로 제공합니다."] },
  { no: "A-4 7.02 대표 12-11 대표수정", screens: ["product"], before: ["sha256:4b6c0e7cb8cac8ba6896e90eeb9e12a4abd15cd0c02b2c217b8a7e641de1d3b1"], after: ["AI 코딩 도구로 서비스를 만드는 팀을 생각하며 만들었습니다. 보고서의 어디를 고칠지, 고친 뒤 어떻게 확인할지가 포함된 수정 요청문을 AI 코딩 도구에 붙여 넣으면 됩니다."] },
  { no: "A-4 7.05", screens: ["product"], before: ["sha256:5fc895799cedd46df3f246ad4d2f6cd7a6bab005bfe1bfccaaf84628b8694609"], after: ["연습용 서비스로 만든 예시 화면입니다."] },
  { no: "A-4 7.07 대표 12-11 대표수정", screens: ["product"], before: ["sha256:774aaac8826a5986c22ebec9f773d3f72238eab1622b16d7c7c28856d195903f"], after: ["점검할 웹서비스 주소를 등록합니다."] },
  { no: "A-4 7.08 대표 12-11 대체", screens: ["product"], before: ["sha256:50f8e1f272181574b9c98fd09cd3a230f5f71cbdf0bbc32ae673df3f2e47fe8f"], after: ["소유권 확인 파일 하나만 서비스에 올리면 됩니다. 소유권이 확인된 뒤 점검이 시작됩니다."] },
  { no: "A-4 7.09 대표 12-11 대표수정", screens: ["product"], before: ["sha256:ce9009abcda32aa8b3825a58273141e9590c26b90d6204c5baac72755bdc4fdf"], after: ["테스트 계정을 등록하고, 점검 항목과 요청 상한, 서비스에 생길 수 있는 영향을 항목마다 동의합니다."] },
  { no: "A-2 7.10 대표 12-11 대표수정", screens: ["product"], before: ["sha256:1ecbe6081fd55d7959689b49afbcb2d80ce8c86e39a5b67094108463f1e2f990"], after: ["여울이 테스트 계정으로 서비스를 탐색하며 네 가지 항목을 점검합니다. 항목마다 대기, 진행 중, 완료로 진행 상황을 볼 수 있습니다."] },
  { no: "A-2 7.12", screens: ["product"], before: ["sha256:269a11814303600facccd18dc1aa8bd8826afe14a1663c2ba8a22653dcbe7fea"], after: ["고친 뒤 보고서에서 \"고친 뒤 다시 확인\"을 누르고, 다음 화면에서 \"2차 검증 시작\"을 누르십시오. 그 문제가 고쳐졌는지 다시 확인합니다."] },
  { no: "A-4 7.14 대표 12-11 대체", screens: ["product"], before: ["sha256:559018101d5d73ceda2f00126e57a9cdd9c1dc327367f80f4c63501122d65bbb"], after: ["실제 회원 계정은 사용하지 않습니다. 점검용 테스트 계정을 권한별로 최대 3개까지 등록해 주십시오."] },
  { no: "A-2 7.15 대표 12-11 대표수정", screens: ["product"], before: ["sha256:62837cf6fc78a0a517276c545029a57be9dc2f4d1941c75e954f10cf8f95ceb6"], after: ["계정마다 해 두실 간단한 준비가 있습니다. 방법은 가입 후 점검 화면에서 안내해 드립니다."] },
  { no: "A-2 7.16 대표 12-11 대표수정", screens: ["product"], before: ["sha256:c1d73d53321aa2872bdafadf146168ffe221a2726372beb2d36dee00ddab24d0"], after: ["계정이 모자라면 점검하지 못하는 항목이 발생합니다. 해당 항목은 보고서에 \"확인 못 함\"과 그 이유를 작성합니다."] },
  { no: "A-4 7.17 대표 12-11 대체", screens: ["product"], before: ["sha256:eb2867b6e8e335178434f3c3f01470b02dd8f96cab461474da99d12f499b2996", "sha256:b47df6774d0359e82022b3094d1ef915be478eab850b595fe0ce1f11b159cad7", "sha256:9b2200ab2184fe6d7df09b819097d565e54c987dd210b4f067ab2e073fe29a31", "sha256:60d1252b7c1561d63cbf0097832c5e6f2a694ef6d65c257dbe4a585a4c2f5879", "sha256:f445035bc2aac54a2bf34513f380faf374fe5772f112fc5663016b784d19c192", "sha256:9fe6869c617709f18b388f6817638bbbfb4a0174599987fe0533252fc4820966"], after: ["테스트 계정", "일반 계정과 관리자 계정처럼 권한이 다른 계정을 최대 3개까지 등록합니다"] },
  { no: "A-4 7.18 대표 12-11 대표수정", screens: ["product"], before: ["sha256:d31e9529b1f8c68231ed7e9466f3532f5b37926f1072175fe603c48df3e69765"], after: ["여울이 점검하는 항목은 네 가지입니다."] },
  { no: "A-2 7.19", screens: ["product"], before: ["sha256:0502e066191e1579f261c1d816a91ccd340c23e0fe5159c054cbd983df2dd3dd"], after: ["번호 항목 확인하는 것"] },
  { no: "A-2 7.20", screens: ["product"], before: ["sha256:03498eb75faca70faae670fbf67c86e8b93b52a5444973e11a25a76edc85bf8d", "sha256:82ce8353482e74cac0a7cab7e903697f59f36f4c4f0d1386ee76a978e185ca5a"], after: ["다른 회원의 정보가 보이는가", "한 회원이 다른 회원의 정보를 볼 수 있는지 확인합니다."] },
  { no: "A-2 7.21", screens: ["product"], before: ["sha256:20e3a9275f6cf77b5b6f5e7e46f5e02b9820a38648246636b3a2d198805f6e8c", "sha256:f18a0f48b5d433bf02062736b740828da05c0ab829dc55bc2445d27ac56dd1d3"], after: ["일반 회원이 관리자 기능에 들어갈 수 있는가", "일반 회원이 관리자 화면이나 기능에 들어갈 수 있는지 봅니다. 관리자 기능은 실행하지 않습니다."] },
  { no: "A-2 7.22", screens: ["product"], before: ["sha256:018c684d97beaa6b656e8a688d29ca5de6c54eaa852792a8ca1bc8dcbe67c57b", "sha256:44b7617c47ffadf6b063e6c7d8137fd7a94e23d2516394d958f7f0fc781ca7db"], after: ["로그인 없이 열리는 곳이 있는가", "로그인해야 볼 수 있는 정보가 로그인 없이도 열리는지 확인합니다."] },
  { no: "A-2 7.23", screens: ["product"], before: ["sha256:df73e6750fe1924230de657e82465d3ee559c085eeb2fef72979766377e45b43", "sha256:a62ce3befe7d84ff0e5acf421f2445c212405c22ebbea460e20d4590c407c804"], after: ["입력 칸으로 데이터베이스를 조작할 수 있는가", "입력 칸에 넣은 값으로 데이터베이스를 조작할 수 있는지 확인합니다. 점검하는 동안 서비스의 에러 기록과 알림이 늘 수 있어, 점검 전 동의 화면에 미리 적어 둡니다."] },
  { no: "A-4 7.24 대표 12-11 대표수정", screens: ["product"], before: ["sha256:09076c18587a4a80323397dac1914cb2912dcd1500555d34eaca98be7558f598"], after: ["결과는 점검한 범위 안에서만 맞습니다. 문제를 탐지하지 못한 항목도 \"안전\"이라고 쓰지 않습니다."] },
  { no: "A-4 7.25", screens: ["product"], before: ["sha256:f6c6e002453a83e35edd3b2e05f0061539d7b4de07f2055bdc53391cf75efe21"], after: ["점검 범위는 점검 전에 정해 둡니다."] },
  { no: "A-4 7.26 대표 12-11 삭제", screens: ["product"], before: ["sha256:b4a088b70b3e60e7cf6e3254826e1c98febaa3f04a0b59db4b91fe7be1c0f793"], after: [] },
  { no: "A-4 7.27", screens: ["product"], before: ["sha256:aa3bcecc33e9bb25658a1c1ce12e5a0091d9b18699b530a918cecf08610ce8c2"], after: ["소유권이 확인된 서비스에만 요청을 보내고, 등록한 주소 밖으로는 요청하지 않습니다."] },
  { no: "A-4 7.28 대표 12-11 대표수정", screens: ["product"], before: ["sha256:d31b66e0051cded2a2ebb6f226a5f730003aaee9f472491c0cb8da95cc434e7a"], after: ["관리자 기능은 접근할 수 있는지만 보고, 무단으로 실행하지 않습니다."] },
  { no: "A-2 7.29 대표 12-11 삭제", screens: ["product"], before: ["sha256:4f8f110856a7a8df84635ae81becc7b2114d39e2bbcfa594a74a739863dfbce6"], after: [] },
  { no: "A-2 7.30 대표 12-11 삭제", screens: ["product"], before: ["sha256:4d4cdac89f1b19f13a7c9b79998e9c58ec9693d140e620d1c6cab2e27f24bdef"], after: [] },
  { no: "A-3 7.31 대표 결정 12-11 09:23", screens: ["product"], before: ["sha256:149a1db1c1cf852c863a299f195c8ee7fa545d3e8f59c581c23ae1068717e26d"], after: ["점검 중 서비스에 서버 에러가 3회 이상 발생 시 점검을 자동으로 멈춥니다."] },
  { no: "A-1 7.32 대표 12-11 삭제", screens: ["product"], before: ["sha256:6dc4430732c85757c0eb0efcdb51b0014052f8774fbb9aff9763b710e976efe7"], after: [] },
  { no: "A-2 7.33", screens: ["product"], before: ["sha256:9f41395f117bcc75ee4a036c1bc3ad325373a7ea506b6ebb4db376ceb866a2b6"], after: ["결과는 네 가지로 알려 드립니다."] },
  { no: "A-2 7.34 대표 12-11 대표수정", screens: ["product"], before: ["sha256:3c59e2613563b3fbe3dd7059b08f09b4851d12293446c1819f888d211303f259"], after: ["문제마다 아래 네 가지 중 하나로 표시합니다."] },
  { no: "A-4 7.35", screens: ["product"], before: ["sha256:fb77d92a3c6bcd697fbaee1d35b7aa0a28a5ec1bf9b00b5ddcbd198944dfd56f", "sha256:adfc8cc897bfb433c0d979a09b475f45d2024bb055ec6b8c25a496834063f5de"], after: ["결과", "뜻"] },
  { no: "A-2 7.36", screens: ["product"], before: ["sha256:8a4492d88b8d5968a3451799d808fe16f47fe77e48445533a28447f0d78a315c"], after: ["문제가 실제로 일어나는 것을 확인했습니다."] },
  { no: "A-4 7.37", screens: ["product"], before: ["sha256:853fab555ee0d8461dbadb1fff415b342dc5b6391cb7a6ef153f36dbdada10ea"], after: ["문제일 수 있는 흔적은 있지만, 확정할 만큼 증거가 충분하지 않습니다."] },
  { no: "A-2 7.38", screens: ["product"], before: ["sha256:57f24a3fc19868cc7daae888db2db66a0d8ae51150603f6364202863d6f2c27b"], after: ["이번 점검에서는 문제를 찾지 못했습니다."] },
  { no: "A-4 7.39 대표 12-11 대표수정", screens: ["product"], before: ["sha256:5fcce08b2abb0d7d6d0a821123b69206c73b8dbe31ac985cdf721e2dda624313"], after: ["계정이 모자라는 등의 이유로 점검하지 못한 항목입니다. 이유는 보고서에 함께 기재합니다."] },
  { no: "A-4 7.40", screens: ["product"], before: ["sha256:314865326e3eb4a69381ffd408f4058d29a796250006ee5733f01317f69fcdbf"], after: ["관리자 기능 접근 결과는 \"가능\", \"불가\", \"확인 못 함\"으로 나옵니다."] },
  { no: "A-2 7.42b 대표 12-11 대표수정", screens: ["product"], before: [], after: ["예시 화면의 일부 칸은 마스킹 처리했습니다."] },
  { no: "A-2 7.46 대표 12-11 대표수정", screens: ["product"], before: ["sha256:d92d1b5100ad9dc0d5f6daad46b865e030466d8e97eb4ae7cad91216872d6907", "sha256:a43f06e78f192cadfd60e39919aa1e79d36d8d768e6e5658036fa2e73ad61c70"], after: ["수정 요청문에 포함된 것", "고칠 위치와, 고친 뒤 제대로 됐는지 확인하는 방법이 들어 있습니다."] },
  { no: "A-4 7.47 대표 12-11 대표수정", screens: ["product"], before: ["sha256:12a1828e8129e67e14134e291f614ca902dea9d9452613ecd8eb95b354f4fdf3", "sha256:4bc7b8771737574526b7e5cd544389d4d9a8494e8e3de19d8da2f8b28d47d2a2"], after: ["수정 요청문에 넣지 않는 것", "서비스가 돌려준 응답 원문과 실제 회원의 개인정보는 넣지 않습니다."] },
  { no: "A-2 7.52 대표 12-11 대표수정", screens: ["product"], before: ["sha256:a282f53c11f40736de2d7e0d76147c5fc101a961b6c9b50f30a241e2ba1bb805"], after: ["보고서에서 \"고친 뒤 다시 확인\"을 누르면 그 문제만 다시 확인합니다."] },
  { no: "A-4 8.01", screens: ["faq"], before: ["sha256:28dfa17478108c129e5381366d5ab8d653d9b8b495638bc03a1e2fcec1fa5000"], after: ["점검 전에 자주 받는 질문입니다."] },
  { no: "A-3 8.05 대표 결정 12-11 09:23", screens: ["faq"], before: ["sha256:1f2dfa1e18adf07f5b4e3618af9c2f34ae2ff5a86b77e1e35d17a8c4d258e87e"], after: ["서버 에러가 3회 이상 발생 시 여울이 점검을 자동으로 멈춥니다. 여울의 문의 화면에서 점검을 멈춰 달라고 직접 요청하실 수도 있습니다."] },
];
// HP-FE-05b (보안 재확인 5-3 안 B): before(acb8786 화면 줄, 지운 옛 문장)는 공개 저장소에 원문을 다시 남기지 않도록 "sha256:<UTF-8 줄의 sha256 hex>" 로 적습니다.
// 비교는 실제 차이 줄을 같은 방식으로 해시해 맞춥니다(검사력 같음: 줄 글자가 한 자라도 다르면 해시가 다름).
const lineSha = (l) => "sha256:" + crypto.createHash("sha256").update(l, "utf8").digest("hex");
const v3Key = (x) => (x.op === "-" ? lineSha(x.line) : x.line);
const v3No = (hash, x) => {
  const hit = V3_CHANGES.find((c) => c.screens.includes(hash) && (x.op === "-" ? c.before : c.after).includes(v3Key(x)));
  return hit ? hit.no : null;
};
const v3Seen = new Set();

// (7) HP-FE-04: 처리방침·약관 개정(HP-LEGAL-01 redline 0.1.2, 대표 결정 2026-12-06 15:32). before 는 기준선(467db06) 화면 줄, after 는 redline "바꾼 문구" 열 글자를
// 화면 줄로 옮긴 것입니다(표의 칸은 innerText 에서 공백 하나로 이어짐). L 번호는 HP-FE-04 4장 값입니다. 줄마다 번호를 붙여 허용하고, 번호 없는 줄은 허용하지 않습니다.
// 표의 줄이 실제 차이에 나오지 않아도 실패로 셉니다(반영 빠짐 확인).
const LEGAL_CHANGES = [
  { no: "R-P0·L-4", screen: "privacy", before: ["시행일: 2026년 5월 24일"], after: ["시행일: 2026년 12월 14일"] },
  { no: "R-P1a", screen: "privacy", before: ["채용 지원자 전형 진행 및 결과 안내"], after: [] },
  { no: "R-P1b", screen: "privacy", before: [], after: ["문의 양식의 짧은 시간 반복 제출 제한(부정 이용 방지)"] },
  { no: "R-P2a", screen: "privacy", before: ["문의 폼 이름, 이메일 주소, 문의 내용 홈페이지 내 직접 입력"], after: ["문의 폼 이름, 이메일 주소, 문의 내용(첨부파일 포함, 선택) 홈페이지 내 직접 입력 및 파일 업로드(선택)"] },
  { no: "R-P2b", screen: "privacy", before: [], after: ["문의 양식 제출 시 접속 IP 주소 자동 수집(반복 제출 제한 판정에만 사용)"] },
  { no: "R-P2c", screen: "privacy", before: ["채용 지원 폼 이름, 이메일 주소, 포트폴리오 파일 홈페이지 내 직접 입력 및 파일 업로드"], after: [] },
  { no: "R-P3a", screen: "privacy", before: ["문의 접수 및 CS 응대 목적: 수집일로부터 3년"], after: ["문의 접수 및 CS 응대 목적(이름, 이메일 주소, 문의 내용과 첨부파일): 수집일로부터 3년"] },
  { no: "R-P3b·L-1", screen: "privacy", before: [], after: ["반복 제출 제한 목적(접속 IP 주소): 수집 시점부터 최대 약 20분 보관한 뒤 자동 삭제"] },
  { no: "R-P3c", screen: "privacy", before: ["채용 지원 목적: 채용 전형 종료 후 3년"], after: [] },
  { no: "R-P4", screen: "privacy", before: [], after: ["문의 메일: 보유 기간이 끝나는 즉시 메일 수신함에서 삭제합니다.", "접속 IP 주소: 반복 제출 제한 저장소에서 보관 시간이 지나면 자동으로 삭제됩니다."] },
  { no: "R-P10", screen: "privacy", before: ["회사의 여울 서비스는 AI 기반 자동화된 분석을 활용합니다. 다만 본 홈페이지를 통해 수집되는 문의·채용 지원 정보에 대해서는 자동화된 결정을 적용하지 않으며, 담당자가 직접 검토하여 응대합니다."], after: ["회사는 본 홈페이지를 통해 수집되는 문의 정보에 자동화된 결정을 적용하지 않으며, 담당자가 직접 검토하여 응대합니다."] },
  { no: "R-P13a", screen: "privacy", before: ["본 개인정보처리방침은 시행일로부터 적용되며, 법령 및 방침에 따른 변경 내용의 추가, 삭제 및 정정이 있는 경우에는 변경사항 시행 7일 전부터 홈페이지 공지사항을 통하여 고지합니다."], after: ["본 개인정보처리방침은 시행일로부터 적용되며, 법령 및 방침에 따른 변경 내용의 추가, 삭제 및 정정이 있는 경우에는 변경사항 시행 7일 전부터 이 개인정보처리방침 페이지에 변경 내용과 시행일을 게시하여 알립니다."] },

  { no: "R-T0·L-4", screen: "terms", before: ["시행일: 2026년 5월 24일"], after: ["시행일: 2026년 12월 14일"] },
  { no: "R-T1a", screen: "terms", before: ["서비스: 회사가 사이트를 통해 제공하는 제품 소개, 문의 접수, 채용 지원 등 일체의 기능"], after: ["서비스: 회사가 사이트를 통해 제공하는 제품 소개, 문의 접수 등 일체의 기능"] },
  { no: "R-T1b", screen: "terms", before: ["지원자: 사이트 내 채용 지원 폼을 통해 지원서를 제출한 자"], after: [] },
  { no: "R-T2", screen: "terms", before: ["약관 변경 시 시행 7일 전 사이트 공지사항을 통해 고지하며, 변경 후 계속 이용 시 변경된 약관에 동의한 것으로 봅니다."], after: ["약관 변경 시 시행 7일 전부터 이 약관 페이지에 변경 내용과 시행일을 게시하여 알리며, 변경 후 계속 이용 시 변경된 약관에 동의한 것으로 봅니다."] },
  { no: "R-T3", screen: "terms", before: ["채용 지원 접수 및 전형 진행"], after: [] },
  { no: "L-3", screen: "terms", before: ["서비스는 연중무휴 24시간 제공을 원칙으로 하나, 시스템 점검·장애·천재지변 등의 사유로 일시 중단될 수 있으며, 이 경우 사전 또는 사후에 공지합니다."], after: ["서비스는 연중무휴 24시간 제공을 원칙으로 하나, 시스템 점검·장애·천재지변 등의 사유로 일시 중단될 수 있으며, 이 경우 사전 또는 사후에 이 약관 페이지에 게시하여 알립니다."] },
  { no: "R-T4", screen: "terms", before: ["문의 폼 또는 채용 지원 폼에 허위 정보를 입력하는 행위"], after: ["문의 폼에 허위 정보를 입력하는 행위"] },
  { no: "R-T6", screen: "terms", before: ["이용자가 사이트에 제출한 문의 내용 및 포트폴리오의 저작권은 해당 이용자에게 귀속됩니다. 다만 회사는 CS 응대 및 채용 전형 목적으로 이를 열람·활용할 수 있습니다."], after: ["이용자가 사이트에 제출한 문의 내용(첨부파일 포함)의 저작권은 해당 이용자에게 귀속됩니다. 다만 회사는 CS 응대 목적으로 이를 열람·활용할 수 있습니다."] },
  // 제13조 이전 판 요청 안내 (R-P13b 자리, 대표 결정 2026-12-06 16:01: 이전 판은 사이트에 싣지 않고 요청 시 CS 메일로 보냄). redline 에 없는 문장이라 법률 리더 승인 대상
  { no: "R-P13b 자리·16:01", screen: "privacy", before: [], after: [`이전 개인정보처리방침은 ${links.csMail}로 요청하시면 메일로 보내 드립니다.`] },
];
const legalNo = (screen, x) => {
  const hit = LEGAL_CHANGES.find((c) => c.screen === screen && (x.op === "-" ? c.before : c.after).includes(x.line));
  return hit ? hit.no : null;
};

const checks = [];
const site = await openSite();
const detail = {};
try {
  for (const [hash, board] of SCREENS) {
    for (const [w, suffix] of WIDTHS) {
      const bctx = await site.browser.newContext({ viewport: { width: w, height: 900 } });
      await bctx.route("**/*", (r) => (r.request().url().startsWith("file:") ? r.continue() : r.abort()));
      const bp = await bctx.newPage();
      await bp.goto(`file://${BOARDS}/${board}${suffix}.html`);
      await bp.waitForTimeout(200);
      const bt = await bp.evaluate(() => ({ main: document.querySelector("main").innerText, footer: document.querySelector("footer").innerText }));
      await bctx.close();
      const page = await site.page({ viewport: { width: w, height: 900 } });
      await site.goto(page, hash);
      const it = await page.evaluate(() => ({ main: document.querySelector("main").innerText, footer: document.querySelector("footer").innerText }));
      await site.harvest(page);
      for (const part of ["main", "footer"]) {
        const boardLines = lines(bt[part].split(CS_MAIL_BOARD).join(links.csMail).split(BOARD_LIMIT_LABEL).join(UPLOAD_LIMIT_LABEL));
        const limitSwapped = lines(bt[part]).filter((l) => l.includes(BOARD_LIMIT_LABEL)).length;
        const mailSwapped = lines(bt[part]).filter((l) => l.includes(CS_MAIL_BOARD)).length;
        const d = diff(boardLines, lines(it[part]));
        const allowed = [], other = [], review = [];
        for (const x of d) {
          if (part === "footer" && x.op === "+" && ALLOWED_ADDED_FOOTER.includes(x.line)) allowed.push({ ...x, why: "허용(2) 푸터 팀 소개" });
          else if (part === "footer" && x.op === "-" && x.line === "logo.png") allowed.push({ ...x, why: "허용(3) R-1: 시안 푸터 로고 자리표시 글자를 실제 로고 이미지(logo-h64.png)로 바꿈" }); // 이미지 이름: logo.png(시안 자리표시 글자), logo-h64.png
          else if (part === "main" && changeNo(hash, x)) allowed.push({ ...x, why: `허용(5) 문구 변경표 1.3.0 ${changeNo(hash, x)}` });
          else if (part === "main" && hash === "product" && x.op === "-" && (SHOT_REMOVED.includes(x.line) || SHOT_NAME_LINE.test(x.line))) allowed.push({ ...x, why: "허용(6) HP-FE-03 4.4 자리표시를 여울 실제 화면 img 로 바꿈" });
          else if (v3No(hash, x)) { v3Seen.add(`${v3No(hash, x)}|${x.op}|${v3Key(x)}`); allowed.push({ ...x, line: x.op === "-" ? v3Key(x) : x.line, why: `허용(8) HP-FE-05 v3 ${v3No(hash, x)}` }); }
          else other.push(x);
        }
        const key = `${hash}@${w}:${part}`;
        detail[key] = { boardLines: boardLines.length, implLines: lines(it[part]).length, allowedMailLines: mailSwapped, allowedLimitLabelLines: limitSwapped, allowed, review, other };
        checks.push({ id: `copy ${key}`, pass: other.length === 0, review: review.length > 0, detail: other.length ? other : review });
      }
    }
  }

  // V3 unused (FL-6): V3_CHANGES 표의 줄이 실제 차이에 한 번도 안 나오면 반영 빠짐
  {
    const unused = V3_CHANGES.flatMap((c) => [...c.before.map((l) => ({ no: c.no, op: "-", line: l })), ...c.after.map((l) => ({ no: c.no, op: "+", line: l }))])
      .filter((u) => !v3Seen.has(`${u.no}|${u.op}|${u.line}`));
    detail["v3:unused"] = unused;
    checks.push({ id: "v3 문구 차이표(V3_CHANGES) unused 0: 표의 줄이 모두 실제 차이에 나옴 (HP-FE-05 FL-6)", pass: V3_CHANGES.length > 0 && unused.length === 0, detail: unused });
  }

  // AC-C3 (HP-FE-05): 영어 화면 4개 × 1440/390 에서 [lang="ko"] 밖 main·footer 한글 0자.
  // 예외(명세 7장 K-3): [lang="ko"] 안(히어로 목업 안쪽 두 덩이, 법률 본문 감싸개, 영어 문장 속 제품 버튼 이름·회사 이름 낱말 span). 언어 버튼 "한국어"는 header 안이라 대상 밖이고 lang="ko" 도 붙어 있음
  {
    const rows = [];
    for (const [hash] of SCREENS) for (const [w] of WIDTHS) {
      const ctx = await site.context({ viewport: { width: w, height: 900 } });
      await ctx.addInitScript(() => { try { if (location.protocol === "http:") localStorage.setItem("saegyeol-lang-v1", "en"); } catch { /* about:blank */ } });
      const page = await ctx.newPage();
      await site.goto(page, hash);
      const r = await page.evaluate(() => {
        const out = [];
        for (const root of [document.querySelector("main"), document.querySelector("footer")]) {
          const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          while (tw.nextNode()) {
            const t = tw.currentNode;
            const ko = t.parentElement.closest("[lang]");
            if (ko && ko.getAttribute("lang") === "ko") continue;
            const m = t.textContent.match(/[\uAC00-\uD7A3\u3131-\u318E]/g);
            if (m) out.push(t.textContent.trim().slice(0, 40));
          }
        }
        return { lang: document.documentElement.lang, hits: out };
      });
      rows.push({ hash, w, ...r });
      await site.harvest(page);
    }
    detail["en:hangul"] = rows;
    checks.push({ id: "영어 화면 4개 × 1440·390: [lang=ko] 밖 main·footer 한글 0자, html lang=en (HP-FE-05 AC-C3)", pass: rows.length === 8 && rows.every((r) => r.lang === "en" && r.hits.length === 0), detail: rows.filter((r) => r.lang !== "en" || r.hits.length) });
  }

  // C-L5 (HP-FE-04 5장): 처리방침·약관 시행일이 같은 날이고 LEGAL_PUBLISH_DATE + 7일. 이전 판 보기 블록은 대표 결정 2026-12-06 16:01 로 없어 적용 기간 줄 비교는 뺌
  {
    const ymd = (s) => { const m = s.match(/(\d{4})년 (\d{1,2})월 (\d{1,2})일/); return m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : null; };
    const got = {};
    for (const r of ["privacy", "terms"]) {
      const page = await site.page({ viewport: { width: 1440, height: 900 } });
      await site.goto(page, r);
      got[r] = lines(await page.evaluate(() => document.querySelector("main").innerText)).filter((l) => l.startsWith("시행일:")).map(ymd);
    }
    const pub = new Date(`${LEGAL_PUBLISH_DATE}T00:00:00Z`);
    const expect = new Date(pub.getTime() + 7 * 86400000).toISOString().slice(0, 10);
    detail["legal:effective"] = { LEGAL_PUBLISH_DATE, expect, got };
    checks.push({ id: "legal 시행일: 처리방침·약관 같은 날, = LEGAL_PUBLISH_DATE + 7일 (이전 판 블록은 대표 결정 2026-12-06 16:01 로 없음)",
      pass: !Number.isNaN(pub.getTime()) && got.privacy.length === 1 && got.terms.length === 1 && got.privacy[0] === expect && got.terms[0] === expect, detail: { LEGAL_PUBLISH_DATE, expect, got } });
  }

  // #privacy, #terms main 텍스트 = 기준선 + HP-LEGAL-01 개정(LEGAL_CHANGES 표의 줄만). 처음 화면 그대로 읽습니다
  const baseline = JSON.parse(fs.readFileSync(path.join(EVIDENCE, "baseline.json"), "utf8"));
  for (const r of ["privacy", "terms"]) {
    const page = await site.page({ viewport: { width: 1440, height: 900 } });
    await site.goto(page, r);
    const t = await page.evaluate(() => document.querySelector("main").innerText);
    const d = diff(lines(baseline.routes[r].mainText), lines(t));
    const allowed = [], other = [];
    for (const x of d) { const no = legalNo(r, x); if (no) allowed.push({ ...x, no }); else other.push(x); }
    const unused = LEGAL_CHANGES.filter((c) => c.screen === r).flatMap((c) => [...c.before.map((l) => ({ no: c.no, op: "-", line: l })), ...c.after.map((l) => ({ no: c.no, op: "+", line: l }))])
      .filter((u) => !d.some((x) => x.op === u.op && x.line === u.line));
    detail[`legal:${r}`] = { allowed, other, unused };
    checks.push({ id: `legal text ${r} == 기준선 + HP-LEGAL-01 개정 (R 번호 붙은 차이만, HP-FE-04)`, pass: other.length === 0 && unused.length === 0, detail: { other, unused, allowed: allowed.map((x) => `${x.no} ${x.op} ${x.line.slice(0, 40)}`) } });
  }
} finally {
  const log = await site.close();
  detail.log = log;
}

// src/ 아래 .jsx·.js 중 src/content 밖 한글 문자열 리터럴 0건(주석 제외): esbuild 로 주석을 지운 뒤 찾음
const hangul = /[ᄀ-ᇿ㄰-㆏가-힯]/;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const srcFiles = walk(path.join(SITE, "src")).filter((f) => /\.(jsx?|mjs)$/.test(f));
const offenders = [];
for (const f of srcFiles) {
  if (f.includes(`${path.sep}src${path.sep}content${path.sep}`)) continue;
  const code = esbuild.transformSync(fs.readFileSync(f, "utf8"), { loader: "jsx", jsx: "transform", legalComments: "none", minifyWhitespace: true }).code.split(";").join(";\n");
  code.split("\n").forEach((l, i) => { if (hangul.test(l)) offenders.push(`${path.relative(SITE, f)}: ${l.trim().slice(0, 80)}`); });
}
checks.push({ id: "src/content 밖 한글 리터럴 0", pass: offenders.length === 0, detail: offenders });

// PENDING 키
const copySrc = fs.readFileSync(path.join(SITE, "src/content/copy.ko.js"), "utf8");
const pendingKeys = ["links.csMail", "home.steps.title", "home.hero.cta.primary", "home.company.title", "home.hero.mock.head", "SITE_FLAGS.yeoulPricingCard", "footer.business.address", "team.title, team.lead, team.motto, team.values", "recruit.*", "team.membersTitle, team.members[0]", "footer.links.team", "SITE_FLAGS.themeToggle"];
// 확정된 키는 DECIDED 로 옮겼습니다(REV-FE-20261205-02). PENDING 과 DECIDED 합집합에서 키와 근거를 찾습니다
const { PENDING, DECIDED } = await import(path.join(SITE, "src/content/copy.ko.js")).catch(() => ({ PENDING: null, DECIDED: null }));
const pend = [...(PENDING || []), ...(DECIDED || [])];
const missing = pendingKeys.filter((k) => !pend.some((p) => p.key === k && p.basis));
checks.push({ id: "PENDING·DECIDED 표 키·근거", pass: missing.length === 0 && copySrc.includes("PENDING"), detail: missing });

// HP-FE-05 FL-2: ko·en 키 목록·타입·배열 길이·함수 인자 수 같음. 언어와 무관한 PENDING·DECIDED·SITE_FLAGS, 제품 화면 글자(copy-review 4.07, 4.05),
// 한국어 화면에 없는 2.14 common.koreanOnly 는 뺍니다.
const KO = await import(path.join(SITE, "src/content/copy.ko.js"));
const EN = await import(path.join(SITE, "src/content/copy.en.js"));
const { A1 } = await import(path.join(SITE, "src/content/copy.a1.js"));
const SKIP_KEYS = new Set(["PENDING", "DECIDED", "SITE_FLAGS", "home.hero.mock.url", "home.hero.mock.head", "home.hero.mock.host", "home.hero.mock.confirmed", "home.hero.mock.notFound",
  "home.hero.mock.findingTitle", "home.hero.mock.findingBody", "home.hero.mock.exposed", "home.hero.mock.chips", "home.hero.mock.verdict", "home.hero.mock.urgency",
  "home.hero.mock.promptHead", "home.hero.mock.copy", "home.hero.mock.prompt", "common.koreanOnly"]);
const shape = (v, p, out) => {
  if (SKIP_KEYS.has(p)) return out;
  if (typeof v === "function") out[p] = `function/${v.length}`;
  else if (Array.isArray(v)) { out[p] = `array/${v.length}`; v.forEach((x, i) => shape(x, `${p}[${i}]`, out)); }
  else if (v && typeof v === "object") { out[p] = "object"; for (const k of Object.keys(v)) shape(v[k], p ? `${p}.${k}` : k, out); }
  else out[p] = v === null ? "null" : typeof v;
  return out;
};
{
  const ks = {}, es = {};
  for (const k of Object.keys(KO)) shape(KO[k], k, ks);
  for (const k of Object.keys(EN)) shape(EN[k], k, es);
  const diffKeys = [...new Set([...Object.keys(ks), ...Object.keys(es)])].filter((k) => ks[k] !== es[k]).map((k) => ({ key: k, ko: ks[k], en: es[k] }));
  checks.push({ id: "copy.ko.js·copy.en.js 키 목록·타입·배열 길이·함수 인자 수 같음(언어 무관 표·제품 화면 글자 4.07·2.14 제외, HP-FE-05 FL-2)", pass: Object.keys(ks).length > 100 && diffKeys.length === 0, detail: { keys: Object.keys(ks).length, diffKeys } });
}
{
  const count = (t) => (typeof t === "string" ? t.split("{mail}").length - 1 : -1);
  const got = { ko: count(KO.contactInfo.abuseNote), en: count(EN.contactInfo.abuseNote), oldKeys: ["abuseNoteBefore", "abuseNoteParticle", "abuseNoteAfter"].filter((k) => k in KO.contactInfo || k in EN.contactInfo) };
  checks.push({ id: "contactInfo.abuseNote ko·en 각각 {mail} 정확히 1회, 옛 세 키 없음 (HP-FE-05 FL-3)", pass: got.ko === 1 && got.en === 1 && got.oldKeys.length === 0, detail: got });
}
{
  // FL-5 (대표 결정 2026-12-10 18:11 로 바뀜): A1 키 7개, 각 key 경로의 ko 값 = A1[id].ko, en 값 = A1[id].en.
  // 18:11 결정 전 기준("A1 ko = acb8786 글자")은 취소되어, 4.31 대표 확정 두 줄(18:17)과 나머지 새 한국어가 값입니다. acb8786 대비 차이는 V3_CHANGES 가 화면에서 봅니다.
  const at = (obj, keyPath) => keyPath.replace(/\[(\d+)\]/g, ".$1").split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
  const rows = Object.entries(A1).map(([id, a]) => ({ id, key: a.key, ko: JSON.stringify(at(KO, a.key)) === JSON.stringify(a.ko), en: JSON.stringify(at(EN, a.key)) === JSON.stringify(a.en) }));
  const ids = Object.keys(A1).sort().join(",");
  checks.push({ id: "A1 6줄(1.02·4.01·4.02·4.15·4.31·8.10, 7.32 는 대표 삭제 승인 12-11): copy.ko.js·copy.en.js 가 copy.a1.js 한 곳에서 읽음 (HP-FE-05 FL-5, 대표 결정 12-10 18:11·18:17, 12-11 줄별 승인)", pass: ids === "1.02,4.01,4.02,4.15,4.31,8.10" && rows.every((r) => r.ko && r.en), detail: rows });
}

// em dash 0건 (법률 본문 제외): src 와 빌드 결과 화면 글자
const dashHits = [];
for (const f of srcFiles) {
  if (f.includes(`${path.sep}legal${path.sep}`)) continue;
  if (fs.readFileSync(f, "utf8").includes("—")) dashHits.push(path.relative(SITE, f));
}
checks.push({ id: "em dash 0 (src, 법률 제외)", pass: dashHits.length === 0, detail: dashHits });

// C-L4 (HP-FE-04): 개정본 파일 글자에 자리표시·공지사항·옛 조항 낱말 0. 이전 판 원문 파일은 대상 밖
const LEGAL_BANNED = ["[대표 확인", "[YYYY-MM-DD", "공지사항", "공지합니다", "채용", "지원자", "지원서", "포트폴리오"];
const bannedHits = [];
for (const f of ["privacy.jsx", "terms.jsx"]) {
  fs.readFileSync(path.join(SITE, "src/content/legal", f), "utf8").split("\n").forEach((l, i) => { for (const w of LEGAL_BANNED) if (l.includes(w)) bannedHits.push(`${f}:${i + 1}: ${w}`); });
}
checks.push({ id: "legal 개정본 자리표시·공지사항·옛 조항 낱말 0 (HP-FE-04)", pass: bannedHits.length === 0, detail: bannedHits });

const res = summary("copy", checks);
save("copy.json", { ...res, detail });
