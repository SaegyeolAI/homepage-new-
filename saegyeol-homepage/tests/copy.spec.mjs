// 문구 시험 (acceptance "문구"):
// 1) 홈·여울·자주 묻는 질문·문의 × 1440/390 에서 main, footer innerText 를 시안 보드와 줄 단위 비교
// 2) src/content 밖 한글 문자열 리터럴 0건(주석 제외) 3) PENDING 키 4) #privacy·#terms 본문이 기준선 + HP-LEGAL-01 개정 차이만 5) em dash 0건
import fs from "node:fs";
import path from "node:path";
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
  { no: "A1", screens: ["product"], before: ["판정 결과를 보고서로 제공합니다. 개발자를 위한 전문가용과 비개발자 전용 보고서, 두 종류입니다."], after: ["판정 결과를 전문가용과 비전문가용, 두 가지 보고서로 제공합니다."] },
  { no: "A2", screens: ["product"], before: ["보고서는 개발자용과 비개발자 전용으로 나뉩니다."], after: ["보고서는 전문가용과 비전문가용으로 나뉩니다."] },
  { no: "A3", screens: ["product"], before: ["비개발자 전용 보고서 화면. 연습용 서비스 결과만 씁니다."], after: ["비전문가용 보고서 화면. 연습용 서비스 결과만 씁니다."] },
  { no: "A4", screens: ["product"], before: ["비개발자 전용 보고서"], after: ["비전문가용 보고서"] },
  { no: "B1", screens: ["home"], before: ["yeoul.example/report"], after: ["yeoul.example/scans/24/report/plain"] },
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
  // B14 후 값: 명세 HP-FE-03 3.1(주소 줄은 캡처 값), "상황" 줄은 변경표 2장 6번 규칙으로 뺌
  { no: "B14", screens: ["home"], before: [PROMPT_BEFORE], after: ["우리 서비스를 점검했더니 아래 문제가 나왔습니다. 이 문제를 고쳐 주세요.", "[문제]", "- 종류: 다른 회원의 정보 조회", "- 주소: GET /api/v2/consultations/{id}", "…"] },
  { no: "B15", screens: ["home"], before: ["화면 예시입니다. 값은 가상의 서비스 기준입니다."], after: ["여울 보고서 화면을 옮긴 예시입니다. 서비스 주소와 건수는 가상 값입니다."] },
  { no: "B17", screens: ["product"], before: ["보고서에 나오는 개인정보는 가려진 값으로만 보입니다(예: 박**, 010-****-5678). 응답 본문은 가린 사본으로 남길지, 아예 남기지 않을지 점검 전에 고르실 수 있습니다."], after: ["보고서에는 어떤 개인정보가 드러났는지 종류만 적고, 값은 전체를 마스킹합니다. 화면에는 \"이름 (값 전체를 가렸습니다)\"처럼 보입니다. 응답 본문은 마스킹된 사본으로 남길지, 아예 남기지 않을지 점검 전에 고르실 수 있습니다."] },
  { no: "C1", screens: ["product"], before: ["개발자를 위한 보고서입니다. 문제별 판정, 유형, 요청 경로, 노출된 정보(마스킹 값), 한 줄 재현 절차, 원인과 수정 원칙을 담습니다."], after: ["개발자를 위한 보고서입니다. 문제별 판정, 결함 유형, 요청 경로, 노출 정보의 종류(값 전체 마스킹), 한 줄 재현 절차, 원인과 수정 원칙을 담습니다."] },
  { no: "C2", screens: ["product"], before: ["코드를 직접 다루지 않는 분을 위한 보고서입니다. 문제 요약과 조치 시급도(지금 바로, 이번 주), AI 코딩 도구에 붙여 넣을 수정 요청문을 담습니다."], after: ["코드를 직접 다루지 않는 분을 위한 보고서입니다. 무슨 문제인지, 급한 정도(지금 바로, 이번 주), 드러난 데이터의 종류, AI 코딩 도구에 붙여 넣을 수정 요청문을 담습니다."] },
  { no: "C3", screens: ["home"], before: ["확정된 문제마다 조치 시급도와, AI 코딩 도구에 그대로 붙여 넣을 수정 요청문을 정리해 드립니다."], after: ["확정된 문제마다 급한 정도와 AI 코딩 도구에 그대로 붙여 넣을 수정 요청문을 정리해 드립니다."] },
  { no: "C4", screens: ["faq"], before: ["응답 본문은 마스킹 사본으로만 저장하거나, 아예 저장하지 않도록 점검 전에 선택할 수 있습니다. 보고서에도 마스킹된 값만 표시됩니다."], after: ["응답 본문은 마스킹된 사본으로만 저장하거나, 아예 저장하지 않도록 점검 전에 선택할 수 있습니다. 보고서에는 어떤 정보가 드러났는지 종류만 나오고, 값은 전체를 마스킹합니다."] },
];
// (6) HP-FE-03 4.4: 여울 화면의 자리표시 3개(배지 글자, 파일 이름, 설명)가 실제 화면 img 로 바뀌어 시안 쪽 글자가 사라짐(시안 쪽 "-" 줄만).
// 비전문가용 자리표시 설명은 변경표 A3 줄이라 (5)에서 셉니다. 이미지 이름: yeoul-consent-s07.png, yeoul-report-expert.png, yeoul-report-nonexpert.png
const SHOT_REMOVED = ["자리표시", "yeoul-consent-s07.png", "yeoul-report-expert.png", "yeoul-report-nonexpert.png", // 이미지 이름: yeoul-consent-s07.png, yeoul-report-expert.png, yeoul-report-nonexpert.png
  "S-07 점검 전 동의 화면. 연습용 서비스 기준 화면만 씁니다.", "전문가용 보고서 화면. 연습용 서비스 결과만 씁니다."];
const changeNo = (hash, x) => {
  const hit = COPY_CHANGES.find((c) => c.screens.includes(hash) && (x.op === "-" ? c.before : c.after).includes(x.line));
  return hit ? hit.no : null;
};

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
          else if (part === "main" && hash === "product" && x.op === "-" && SHOT_REMOVED.includes(x.line)) allowed.push({ ...x, why: "허용(6) HP-FE-03 4.4 자리표시를 여울 실제 화면 img 로 바꿈" });
          else other.push(x);
        }
        const key = `${hash}@${w}:${part}`;
        detail[key] = { boardLines: boardLines.length, implLines: lines(it[part]).length, allowedMailLines: mailSwapped, allowedLimitLabelLines: limitSwapped, allowed, review, other };
        checks.push({ id: `copy ${key}`, pass: other.length === 0, review: review.length > 0, detail: other.length ? other : review });
      }
    }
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

  // #privacy, #terms main 텍스트 = 기준선 + HP-LEGAL-01 개정(LEGAL_CHANGES 표의 줄만). 처음 화면 그대로(접힌 블록은 닫힌 채) 읽습니다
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
